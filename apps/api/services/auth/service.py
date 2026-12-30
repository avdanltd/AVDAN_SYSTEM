"""Auth service — business logic only, no HTTP concerns."""
from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import UTC, datetime

import redis.asyncio as aioredis
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from core.exceptions import (
    AccountInactiveException,
    AuthException,
    ConflictException,
    ValidationException,
)
from core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from core.session_guard import check_token, sign_out_everywhere
from services.auth.models import User, VendorProfile
from services.auth.schemas import (
    AdminCreateUserRequest,
    LoginRequest,
    RegisterCustomerRequest,
    RegisterVendorRequest,
    UpdateProfileRequest,
)

_OTP_TTL = 600  # 10 minutes
_OTP_MAX_WRONG = 5
_OTP_MAX_SENDS_PER_HOUR = 6
_GRANT_TTL = 600

# What each emailed code is for, and which accounts may use it. One request function and one
# verify function serve all of them, so a new use of codes is a new row here, not new endpoints.
OTP_PURPOSES: dict[str, str] = {
    "verify_email": "pending",  # finish sign-up
    "login": "active",  # sign in without a password
    "reset_password": "active",  # prove ownership before choosing a new password
    "delete_account": "active",  # confirm deleting your own account (signed in; see /auth/me/delete-account)
}


class AuthService:
    def __init__(self, db: AsyncSession, redis: aioredis.Redis) -> None:  # type: ignore[type-arg]
        self.db = db
        self.redis = redis

    async def register_customer(self, data: RegisterCustomerRequest) -> tuple[User, str]:
        await self._assert_unique(email=data.email, phone=data.phone)
        user = User(
            role="customer",
            email=data.email,
            phone=data.phone,
            password_hash=hash_password(data.password),
            name=data.name,
            status="pending",
        )
        self.db.add(user)
        await self._flush_new_user()
        otp = await self._generate_otp(str(user.id))

        if user.email:
            from workers.tasks.notifications import send_otp_email_task
            send_otp_email_task.delay(user.email, user.name, otp, user.role)

        self._announce_new_user(user)
        return user, otp

    async def register_vendor(self, data: RegisterVendorRequest) -> tuple[User, str]:
        await self._assert_unique(email=data.email, phone=data.phone)
        user = User(
            role="vendor",
            email=data.email,
            phone=data.phone,
            password_hash=hash_password(data.password),
            name=data.name,
            status="pending",
        )
        self.db.add(user)
        await self._flush_new_user()

        profile = VendorProfile(
            user_id=user.id,
            business_name=data.business_name,
            business_type=data.business_type,
            description=data.description,
        )
        self.db.add(profile)

        otp = await self._generate_otp(str(user.id))

        if user.email:
            from workers.tasks.notifications import send_otp_email_task
            send_otp_email_task.delay(user.email, user.name, otp, user.role)

        self._announce_new_user(user)
        return user, otp

    def _announce_new_user(self, user: User) -> None:
        """Audit trail entry (actor = the new user) and an in-app alert for every admin/support."""
        from services.analytics.audit import record_audit
        from workers.tasks.notifications import notify_admins_new_user

        record_audit(
            self.db, user.id, "user.register", "user", user.id, None,
            {"role": user.role, "email": user.email, "status": user.status},
        )
        # A few seconds' head start so the new row is committed before the worker looks it up.
        notify_admins_new_user.apply_async(args=[str(user.id)], countdown=5)

    async def verify_otp(self, user_id: str, otp: str) -> User:
        # Five wrong tries and the code is burnt: 6 digits is only a million possibilities, and
        # the per-IP limit alone lets an attacker spread guesses across addresses.
        attempts_key = f"otp_attempts:{user_id}"
        stored = await self.redis.get(f"otp:{user_id}")
        if stored and int(await self.redis.incr(attempts_key)) > 5:
            await self.redis.delete(f"otp:{user_id}")
            raise ValidationException("Too many wrong codes. Please request a new one.")
        if not stored or not hmac.compare_digest(str(stored), str(otp)):
            raise ValidationException("Invalid or expired OTP")
        await self.redis.delete(attempts_key)

        result = await self.db.execute(select(User).where(User.id == user_id))  # type: ignore[arg-type]
        user = result.scalar_one_or_none()
        if not user:
            raise ValidationException("User not found")

        # Only an account still waiting for verification can be activated this way. Without this, a
        # suspended or banned person could "verify" themselves back to active.
        if user.status != "pending":
            raise ValidationException("Invalid or expired OTP")
        user.status = "active"
        await self.redis.delete(f"otp:{user_id}")
        return user

    async def resend_otp(self, user_id: str) -> str:
        user = await self.get_user_by_id(user_id)
        if user.status != "pending":
            raise ValidationException("This account does not need verification.")
        otp = await self._generate_otp(str(user.id))

        if user.email:
            from workers.tasks.notifications import send_otp_email_task
            send_otp_email_task.delay(user.email, user.name, otp, user.role)

        return otp

    @staticmethod
    def _otp_key(purpose: str, user_id: str) -> str:
        # Sign-up codes keep their original key so codes issued before this change still verify.
        return f"otp:{user_id}" if purpose == "verify_email" else f"otp:{purpose}:{user_id}"

    @staticmethod
    def _otp_attempts_key(purpose: str, user_id: str) -> str:
        return f"otp_attempts:{user_id}" if purpose == "verify_email" else f"otp_attempts:{purpose}:{user_id}"

    async def _user_for_purpose(self, email: str, purpose: str) -> User | None:
        if purpose not in OTP_PURPOSES:
            raise ValidationException("Unknown code type.")
        user = (
            await self.db.execute(select(User).where(User.email == email.strip()))
        ).scalar_one_or_none()
        if not user or not user.email or user.status != OTP_PURPOSES[purpose]:
            return None
        return user

    async def request_otp(self, email: str, purpose: str) -> str | None:
        """Email a 6-digit code for `purpose`. Says nothing either way about whether the address
        has an account that can use it (returns None and sends nothing), so this can't be used to
        find out who has one. Each account gets a handful of codes an hour: resending is allowed,
        mail-bombing someone is not."""
        user = await self._user_for_purpose(email, purpose)
        if not user:
            return None
        return await self.send_code(user, purpose)

    async def send_code(self, user: User, purpose: str) -> str | None:
        """Email `user` a code for `purpose`, within the hourly send limit (None when over it)."""
        if not user.email:
            return None
        sends_key = f"otp_sends:{purpose}:{user.id}"
        if int(await self.redis.incr(sends_key)) == 1:
            await self.redis.expire(sends_key, 3600)
        if int(await self.redis.get(sends_key) or 0) > _OTP_MAX_SENDS_PER_HOUR:
            return None
        code = str(secrets.randbelow(900000) + 100000)  # 6-digit, cryptographically secure
        await self.redis.setex(self._otp_key(purpose, str(user.id)), _OTP_TTL, code)
        await self.redis.delete(self._otp_attempts_key(purpose, str(user.id)))
        from workers.tasks.notifications import send_otp_email_task
        send_otp_email_task.delay(user.email, user.name or "", code, user.role, purpose)
        return code

    async def check_code(self, user: User, purpose: str, code: str) -> None:
        """Raise unless `code` is the live code for this user and purpose; a right code is used up."""
        invalid = ValidationException("That code is invalid or has expired. Request a new one.")
        uid = str(user.id)
        key, attempts_key = self._otp_key(purpose, uid), self._otp_attempts_key(purpose, uid)
        stored = await self.redis.get(key)
        # Five wrong tries burn the code: 6 digits is only a million possibilities, and the
        # per-IP limit alone lets someone spread guesses across addresses.
        if stored and int(await self.redis.incr(attempts_key)) > _OTP_MAX_WRONG:
            await self.redis.delete(key)
            raise ValidationException("Too many wrong codes. Please request a new one.")
        stored_text = stored if isinstance(stored, str) else (stored.decode() if stored else "")
        if not stored_text or not hmac.compare_digest(stored_text, str(code)):
            raise invalid
        await self.redis.delete(key)
        await self.redis.delete(attempts_key)

    async def verify_otp_code(self, email: str, purpose: str, code: str) -> tuple[User, str | None]:
        """Check the code a person typed and do what `purpose` means. Returns the user and, for
        reset_password only, a short-lived grant that the next screen presents with the new
        password (so choosing the password is a separate step from proving the code)."""
        user = await self._user_for_purpose(email, purpose)
        if not user:
            raise ValidationException("That code is invalid or has expired. Request a new one.")
        await self.check_code(user, purpose, code)

        if purpose == "verify_email":
            user.status = "active"
            return user, None
        if purpose == "reset_password":
            grant = secrets.token_urlsafe(32)
            await self.redis.setex(f"pwreset_grant:{grant}", _GRANT_TTL, str(user.id))
            return user, grant
        return user, None  # login: the caller issues the session

    def issue_tokens(self, user: User) -> tuple[str, str, str]:
        """(access_token, refresh_token, jti) for an account that has just proved who it is."""
        access_token = create_access_token(str(user.id), user.role)
        refresh_token, jti = create_refresh_token(str(user.id))
        return access_token, refresh_token, jti

    async def reset_password_with_grant(self, email: str, grant: str, password: str) -> User:
        invalid = ValidationException("This reset has expired. Start again to get a new code.")
        uid = await self.redis.get(f"pwreset_grant:{grant}")
        if not uid:
            raise invalid
        uid = uid if isinstance(uid, str) else uid.decode()
        user = await self.get_user_by_id(uid)
        if user.status != "active" or (user.email or "").lower() != email.strip().lower():
            raise invalid
        user.password_hash = hash_password(password)
        await self.redis.delete(f"pwreset_grant:{grant}")
        await sign_out_everywhere(self.redis, uid)
        return user

    async def login(self, data: LoginRequest) -> tuple[str, str, str]:
        """Returns (access_token, refresh_token, jti)."""
        fail_key = f"login_fail:{data.email.strip().lower()}"
        if int(await self.redis.get(fail_key) or 0) >= 10:
            raise AuthException("Too many sign-in attempts. Please wait 15 minutes, or reset your password.")
        result = await self.db.execute(select(User).where(User.email == data.email))
        user = result.scalar_one_or_none()

        if not user or not verify_password(data.password, user.password_hash):
            if int(await self.redis.incr(fail_key)) == 1:
                await self.redis.expire(fail_key, 15 * 60)
            raise AuthException("Invalid credentials")
        await self.redis.delete(fail_key)

        if user.status != "active":
            raise AccountInactiveException(user.status)

        return self.issue_tokens(user)

    async def refresh_tokens(self, refresh_token_str: str) -> tuple[str, str]:
        """Validates the refresh token, blacklists it, and issues a new pair."""
        payload = decode_token(refresh_token_str)
        if not payload or payload.get("type") != "refresh":
            raise AuthException("Invalid refresh token")

        jti = payload.get("jti")
        user_id = payload.get("sub")

        if not jti or not user_id:
            raise AuthException("Malformed refresh token")

        if await self.redis.exists(f"revoked:{jti}"):
            raise AuthException("Refresh token has been revoked")

        await check_token(self.redis, payload)
        user = await self.get_user_by_id(user_id)
        if user.status != "active":
            raise AuthException("Account is not active")

        access_token = create_access_token(str(user.id), user.role)
        new_refresh_token, new_jti = create_refresh_token(str(user.id))

        # Blacklist old JTI for its remaining lifetime
        exp = payload.get("exp")
        remaining_ttl = max(60, int(exp - datetime.now(UTC).timestamp())) if exp else 86400 * 7
        await self.redis.setex(f"revoked:{jti}", remaining_ttl, "1")

        return access_token, new_refresh_token

    async def logout(self, refresh_token_str: str | None) -> None:
        """Blacklists the refresh token JTI so it cannot be reused."""
        if not refresh_token_str:
            return

        payload = decode_token(refresh_token_str)
        if not payload:
            return

        jti = payload.get("jti")
        if not jti:
            return

        exp = payload.get("exp")
        remaining_ttl = max(60, int(exp - datetime.now(UTC).timestamp())) if exp else 86400 * 7
        await self.redis.setex(f"revoked:{jti}", remaining_ttl, "1")

    async def update_profile(self, user_id: str, data: UpdateProfileRequest) -> User:
        user = await self.get_user_by_id(user_id)

        if data.name is not None:
            user.name = data.name

        if data.phone is not None and data.phone != user.phone:
            result = await self.db.execute(select(User).where(User.phone == data.phone))
            if result.scalar_one_or_none():
                raise ConflictException("Phone number already in use")
            user.phone = data.phone

        return user

    async def get_user_by_id(self, user_id: str) -> User:
        result = await self.db.execute(select(User).where(User.id == user_id))  # type: ignore[arg-type]
        user = result.scalar_one_or_none()
        if not user:
            raise AuthException("User not found")
        return user

    async def create_privileged_user(self, data: AdminCreateUserRequest) -> User:
        """Create a staff account in the `invited` state and email them a link to set their own
        password. Nobody but the account owner ever knows the password."""
        await self._assert_unique(email=data.email, phone=data.phone)
        user = User(
            role=data.role,
            email=data.email,
            phone=data.phone,
            # Unusable placeholder: the column is NOT NULL, and nobody knows this value.
            password_hash=hash_password(secrets.token_urlsafe(32)),
            name=data.name,
            status="invited",
        )
        self.db.add(user)
        await self._flush_new_user()
        if user.role == "rider":
            # Exists from day one so the admin can see and assign them before their first sign-in.
            from services.dispatch.models import Rider
            self.db.add(Rider(user_id=user.id))
            await self.db.flush()
        await self._send_invite(user)
        return user

    # ── Invitations ───────────────────────────────────────────────────────────

    @staticmethod
    def _invite_key(token: str) -> str:
        return "invite:" + hashlib.sha256(token.encode()).hexdigest()

    async def _issue_invite_token(self, user: User) -> str:
        """A fresh single-use token; any earlier one for this user stops working."""
        ttl = settings.invite_ttl_hours * 3600
        previous = await self.redis.get(f"invite_user:{user.id}")
        if previous:
            await self.redis.delete(previous if isinstance(previous, str) else previous.decode())
        token = secrets.token_urlsafe(32)
        key = self._invite_key(token)
        await self.redis.setex(key, ttl, str(user.id))
        await self.redis.setex(f"invite_user:{user.id}", ttl, key)
        return token

    @staticmethod
    def _invite_link(user: User, token: str) -> str:
        base = {
            "agent": settings.hub_app_url,
            "rider": settings.rider_app_url,
        }.get(user.role, settings.admin_app_url)
        return f"{base.rstrip('/')}/set-password?token={token}"

    async def _send_invite(self, user: User) -> None:
        token = await self._issue_invite_token(user)
        if user.email:
            from workers.tasks.notifications import send_invite_email_task
            send_invite_email_task.delay(
                user.email, user.name or "", user.role, self._invite_link(user, token),
                settings.invite_ttl_hours,
            )

    async def _get_invited_user(self, user_id: str) -> User:
        user = await self.get_user_by_id(user_id)
        if user.status != "invited":
            raise ValidationException("This account has already been set up")
        return user

    async def resend_invite(self, user_id: str) -> User:
        user = await self._get_invited_user(user_id)
        await self._send_invite(user)
        return user

    async def revoke_invite(self, user_id: str) -> None:
        """Cancel an invitation nobody has claimed yet. The account never held any data, so it is
        removed outright and the email address is free to invite again."""
        user = await self._get_invited_user(user_id)
        previous = await self.redis.get(f"invite_user:{user.id}")
        if previous:
            await self.redis.delete(previous if isinstance(previous, str) else previous.decode())
        await self.redis.delete(f"invite_user:{user.id}")
        await self.db.delete(user)
        await self.db.flush()

    async def _user_for_invite_token(self, token: str) -> User:
        user_id = await self.redis.get(self._invite_key(token))
        if not user_id:
            raise ValidationException("This link is invalid or has expired. Ask your admin to send a new one.")
        user_id = user_id if isinstance(user_id, str) else user_id.decode()
        user = await self.get_user_by_id(user_id)
        if user.status != "invited":
            raise ValidationException("This account has already been set up. Please sign in.")
        return user

    async def preview_invite(self, token: str) -> User:
        return await self._user_for_invite_token(token)

    async def accept_invite(self, token: str, password: str) -> User:
        user = await self._user_for_invite_token(token)
        user.password_hash = hash_password(password)
        user.status = "active"
        await self.redis.delete(self._invite_key(token))
        await self.redis.delete(f"invite_user:{user.id}")
        from services.analytics.audit import record_audit
        from workers.tasks.notifications import notify_admins_new_user

        record_audit(self.db, user.id, "user.invite_accept", "user", user.id, {"status": "invited"}, {"status": "active"})
        notify_admins_new_user.apply_async(args=[str(user.id)], countdown=5)
        return user

    # ── Forgot / reset password ───────────────────────────────────────────────

    @staticmethod
    def _reset_key(token: str) -> str:
        return "pwreset:" + hashlib.sha256(token.encode()).hexdigest()

    @staticmethod
    def _app_url(role: str) -> str:
        return {
            "customer": settings.customer_app_url,
            "vendor": settings.vendor_app_url,
            "agent": settings.hub_app_url,
            "rider": settings.rider_app_url,
        }.get(role, settings.admin_app_url)

    async def request_password_reset(self, email: str) -> None:
        """Email a reset link if an active account has this address. Says nothing either way, so
        the endpoint can't be used to find out who has an account. Accounts that can't sign in
        yet (invited, unverified, suspended, banned) get nothing: those are sorted out by an
        admin or by finishing sign-up, not by resetting a password."""
        user = (await self.db.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if not user or user.status != "active" or not user.email:
            return
        ttl = settings.reset_ttl_minutes * 60
        previous = await self.redis.get(f"pwreset_user:{user.id}")
        if previous:
            await self.redis.delete(previous if isinstance(previous, str) else previous.decode())
        token = secrets.token_urlsafe(32)
        key = self._reset_key(token)
        await self.redis.setex(key, ttl, str(user.id))
        await self.redis.setex(f"pwreset_user:{user.id}", ttl, key)
        from workers.tasks.notifications import send_password_reset_email_task
        link = f"{self._app_url(user.role).rstrip('/')}/reset-password?token={token}"
        send_password_reset_email_task.delay(
            user.email, user.name or "", link, settings.reset_ttl_minutes, user.role
        )

    async def _user_for_reset_token(self, token: str) -> User:
        user_id = await self.redis.get(self._reset_key(token))
        if not user_id:
            raise ValidationException("This reset link is invalid or has expired. Request a new one.")
        user_id = user_id if isinstance(user_id, str) else user_id.decode()
        user = await self.get_user_by_id(user_id)
        if user.status != "active":
            raise ValidationException("This reset link is invalid or has expired. Request a new one.")
        return user

    async def preview_password_reset(self, token: str) -> User:
        return await self._user_for_reset_token(token)

    async def complete_password_reset(self, token: str, password: str) -> User:
        user = await self._user_for_reset_token(token)
        user.password_hash = hash_password(password)
        await self.redis.delete(self._reset_key(token))
        await self.redis.delete(f"pwreset_user:{user.id}")
        # Whoever held an old session (a stolen refresh token, say) is signed out: that is the
        # point of resetting a password after a suspected break-in.
        await sign_out_everywhere(self.redis, str(user.id))
        return user

    async def change_password(self, user_id: str, current_password: str, new_password: str) -> None:
        user = await self.get_user_by_id(user_id)
        if not verify_password(current_password, user.password_hash):
            raise ValidationException("Current password is incorrect")
        user.password_hash = hash_password(new_password)

    async def _flush_new_user(self) -> None:
        """_assert_unique cannot see a sign-up still in flight (a double-pressed button): the
        unique index catches that one, and it must read as "taken", not as a server error."""
        try:
            await self.db.flush()
        except IntegrityError as exc:
            raise ConflictException("Email or phone already registered") from exc

    async def _assert_unique(self, email: str | None, phone: str | None) -> None:
        if email:
            result = await self.db.execute(select(User).where(User.email == email))
            if result.scalar_one_or_none():
                raise ConflictException("Email already registered")
        if phone:
            result = await self.db.execute(select(User).where(User.phone == phone))
            if result.scalar_one_or_none():
                raise ConflictException("Phone already registered")

    async def _generate_otp(self, user_id: str) -> str:
        otp = str(secrets.randbelow(900000) + 100000)  # 6-digit, cryptographically secure
        await self.redis.setex(f"otp:{user_id}", _OTP_TTL, otp)
        await self.redis.delete(f"otp_attempts:{user_id}")  # a fresh code gets a fresh set of tries
        return otp
