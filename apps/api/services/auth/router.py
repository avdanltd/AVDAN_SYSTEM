import uuid

import redis.asyncio as aioredis
from fastapi import APIRouter, Body, Cookie, Depends, Header, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.dependencies import CurrentUser, get_current_user
from core.exceptions import AuthException, ValidationException
from core.limiter import limiter
from core.permissions import ROLE_LABELS, permissions_for
from core.redis import get_redis
from services.auth.schemas import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    ForgotPasswordRequest,
    InvitePreviewResponse,
    LoginRequest,
    LogoutRequest,
    MeResponse,
    OtpRequest,
    OtpVerifyRequest,
    PushTokenRequest,
    RefreshRequest,
    RegisterCustomerRequest,
    RegisterVendorRequest,
    ResetPasswordRequest,
    SetPasswordRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserResponse,
    VerifyOtpRequest,
)
from services.auth.service import AuthService

router = APIRouter()

_COOKIE_OPTS: dict = {
    "httponly": True,
    "samesite": "lax",
    "path": "/",
}


def _user_response(user: object) -> UserResponse:
    from services.auth.models import User

    u: User = user  # type: ignore[assignment]
    return UserResponse(
        id=str(u.id),
        email=u.email,
        phone=u.phone,
        name=u.name,
        role=u.role,
        status=u.status,
    )


@router.post("/register/customer", response_model=dict, status_code=201)
async def register_customer(
    data: RegisterCustomerRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    from core.config import settings
    svc = AuthService(db, redis)
    user, otp = await svc.register_customer(data)
    res = {"user_id": str(user.id), "message": "OTP sent"}
    if not settings.is_production:
        res["otp_dev"] = otp
    return res


@router.post("/register/vendor", response_model=dict, status_code=201)
async def register_vendor(
    data: RegisterVendorRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    from core.config import settings
    svc = AuthService(db, redis)
    user, otp = await svc.register_vendor(data)
    res = {"user_id": str(user.id), "message": "OTP sent"}
    if not settings.is_production:
        res["otp_dev"] = otp
    return res


@router.post("/resend-otp", response_model=dict)
async def resend_otp(
    data: VerifyOtpRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    from core.config import settings
    svc = AuthService(db, redis)
    otp = await svc.resend_otp(data.user_id)
    res = {"message": "OTP resent"}
    if not settings.is_production:
        res["otp_dev"] = otp
    return res


@router.post("/verify-otp", response_model=dict)
async def verify_otp(
    data: VerifyOtpRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    svc = AuthService(db, redis)
    await svc.verify_otp(data.user_id, data.otp)
    return {"message": "Account verified"}


@router.post("/otp/request", response_model=dict)
@limiter.limit("5/minute")
async def request_otp(
    request: Request,
    data: OtpRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    """Email a 6-digit code for a purpose (verify_email, login, reset_password). Always the same
    answer, whether or not the address has an account that can use it."""
    from core.config import settings

    code = await AuthService(db, redis).request_otp(data.email, data.purpose)
    res = {"message": "If an account can use a code, one is on its way."}
    if code and not settings.is_production:
        res["otp_dev"] = code
    return res


@router.post("/otp/verify", response_model=dict)
@limiter.limit("10/minute")
async def verify_otp_code(
    request: Request,
    data: OtpVerifyRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
    x_client_platform: str | None = Header(default=None),
) -> dict:
    """Check a code and act on its purpose: finish sign-up, sign the person in, or (for a
    password reset) hand back a grant to present with the new password."""
    from core.config import settings

    svc = AuthService(db, redis)
    user, grant = await svc.verify_otp_code(data.email, data.purpose, data.code)
    if data.purpose == "verify_email":
        return {"message": "Account verified"}
    if data.purpose == "reset_password":
        return {"message": "Code verified", "grant": grant}

    access_token, refresh_token, _jti = svc.issue_tokens(user)
    secure = settings.is_production
    response.set_cookie("avdan_token", access_token, secure=secure, **_COOKIE_OPTS)
    response.set_cookie("avdan_refresh_token", refresh_token, secure=secure, **_COOKIE_OPTS)
    is_mobile = (x_client_platform or "").lower() == "mobile"
    body: dict = {"message": "Login successful"}
    if is_mobile:
        body["access_token"] = access_token
        body["refresh_token"] = refresh_token
    return body


@router.post("/password/reset", response_model=dict)
@limiter.limit("10/minute")
async def reset_password_after_code(
    request: Request,
    data: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    """The second step of a code-based reset: the email, the grant from verifying the code, and
    the new password."""
    await AuthService(db, redis).reset_password_with_grant(data.email, data.grant, data.password)
    return {"message": "Password updated. You can now sign in."}


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
    x_client_platform: str | None = Header(default=None),
) -> TokenResponse:
    from core.config import settings

    svc = AuthService(db, redis)
    access_token, refresh_token, _jti = await svc.login(data)

    secure = settings.is_production
    response.set_cookie("avdan_token", access_token, secure=secure, **_COOKIE_OPTS)
    response.set_cookie("avdan_refresh_token", refresh_token, secure=secure, **_COOKIE_OPTS)

    is_mobile = (x_client_platform or "").lower() == "mobile"
    return TokenResponse(
        message="Login successful",
        access_token=access_token if is_mobile else None,
        refresh_token=refresh_token if is_mobile else None,
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    response: Response,
    avdan_refresh_token: str | None = Cookie(default=None),
    data: RefreshRequest | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
    x_client_platform: str | None = Header(default=None),
) -> TokenResponse:
    token = avdan_refresh_token or (data.refresh_token if data else None)
    if not token:
        raise AuthException("Refresh token missing")

    from core.config import settings

    svc = AuthService(db, redis)
    access_token, new_refresh_token = await svc.refresh_tokens(token)

    secure = settings.is_production
    response.set_cookie("avdan_token", access_token, secure=secure, **_COOKIE_OPTS)
    response.set_cookie("avdan_refresh_token", new_refresh_token, secure=secure, **_COOKIE_OPTS)

    is_mobile = (x_client_platform or "").lower() == "mobile"
    return TokenResponse(
        message="Token refreshed",
        access_token=access_token if is_mobile else None,
        refresh_token=new_refresh_token if is_mobile else None,
    )


@router.post("/logout")
async def logout(
    response: Response,
    avdan_refresh_token: str | None = Cookie(default=None),
    data: LogoutRequest | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    token = avdan_refresh_token or (data.refresh_token if data else None)
    svc = AuthService(db, redis)
    await svc.logout(token)
    response.delete_cookie("avdan_token", path="/")
    response.delete_cookie("avdan_refresh_token", path="/")
    return {"message": "Logged out"}


@router.get("/invite/{token}", response_model=InvitePreviewResponse)
async def preview_invite(
    token: str,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> InvitePreviewResponse:
    """Who an invitation link is for, so the set-password page can greet them (or say the link
    has expired) before asking for anything."""
    user = await AuthService(db, redis).preview_invite(token)
    return InvitePreviewResponse(name=user.name, email=user.email, role=user.role)


@router.post("/set-password", response_model=dict)
async def set_password(
    data: SetPasswordRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    await AuthService(db, redis).accept_invite(data.token, data.password)
    return {"message": "Password set. You can now sign in."}


@router.post("/forgot-password", response_model=dict)
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    data: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    """Always the same answer, whether or not the address has an account."""
    await AuthService(db, redis).request_password_reset(data.email)
    return {"message": "If an account exists for that email, a reset link is on its way."}


@router.get("/reset/{token}", response_model=InvitePreviewResponse)
async def preview_reset(
    token: str,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> InvitePreviewResponse:
    user = await AuthService(db, redis).preview_password_reset(token)
    return InvitePreviewResponse(name=user.name, email=user.email, role=user.role)


@router.post("/reset-password", response_model=dict)
async def reset_password(
    data: SetPasswordRequest,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    await AuthService(db, redis).complete_password_reset(data.token, data.password)
    return {"message": "Password updated. You can now sign in."}


@router.post("/change-password", response_model=dict)
async def change_password(
    data: ChangePasswordRequest,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    await AuthService(db, redis).change_password(
        current_user.user_id, data.current_password, data.new_password
    )
    return {"message": "Password changed"}


@router.get("/me", response_model=MeResponse)
async def get_me(
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> MeResponse:
    svc = AuthService(db, redis)
    user = await svc.get_user_by_id(current_user.user_id)
    return MeResponse(
        **_user_response(user).model_dump(),
        role_label=ROLE_LABELS.get(user.role, user.role),
        permissions=sorted(permissions_for(user.role)),
    )


@router.patch("/me", response_model=UserResponse)
async def update_me(
    data: UpdateProfileRequest,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> UserResponse:
    svc = AuthService(db, redis)
    user = await svc.update_profile(current_user.user_id, data)
    return _user_response(user)


@router.post("/me/delete-account/code", response_model=dict)
@limiter.limit("5/hour")
async def request_delete_account_code(
    request: Request,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    """Email the signed-in person a code that confirms deleting their account, for people who sign
    in with a code and may not remember a password."""
    from core.config import settings
    from services.auth.models import User

    user = await db.get(User, uuid.UUID(current_user.user_id))
    code = None
    if user and user.status == "active" and user.role in {"customer", "vendor", "rider"}:
        code = await AuthService(db, redis).send_code(user, "delete_account")
    res = {"message": "We emailed you a 6-digit code."}
    if code and not settings.is_production:
        res["otp_dev"] = code
    return res


@router.post("/me/delete-account", response_model=dict)
@limiter.limit("5/hour")
async def delete_my_account(
    request: Request,
    data: DeleteAccountRequest,
    response: Response,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    """Delete (anonymise) the signed-in person's own account after re-entering their password.
    Refused while orders are in progress or a wallet still holds money. See services/auth/deletion.py."""
    from services.auth.deletion import delete_account

    svc = AuthService(db, redis)
    if data.password:
        await delete_account(db, current_user.user_id, data.password)
    else:
        # The emailed code stands in for the password. It is checked against this signed-in
        # account only, and a right code is used up whether or not the deletion then goes ahead.
        from services.auth.models import User

        user = await db.get(User, uuid.UUID(current_user.user_id))
        if not user:
            raise ValidationException("This account no longer exists.")
        await svc.check_code(user, "delete_account", data.code or "")
        await delete_account(db, current_user.user_id, None, code_verified=True)
    # The person's current 15-minute access token must stop working now, not when it expires.
    from core.session_guard import block_user

    await block_user(redis, current_user.user_id)
    response.delete_cookie("avdan_token", path="/")
    response.delete_cookie("avdan_refresh_token", path="/")
    return {"message": "Your account has been deleted."}


@router.patch("/me/push-token", response_model=dict)
async def update_push_token(
    data: PushTokenRequest,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),  # type: ignore[type-arg]
) -> dict:
    from sqlalchemy import select, update

    from services.auth.models import User

    # A push token identifies a device, not a person: if someone else last signed in on this
    # device, detach it from them first so their notifications stop landing on this phone.
    await db.execute(
        update(User)
        .where(User.fcm_token == data.token, User.id != current_user.user_id)  # type: ignore[arg-type]
        .values(fcm_token=None)
    )
    result = await db.execute(
        select(User).where(User.id == current_user.user_id)  # type: ignore[arg-type]
    )
    user = result.scalar_one_or_none()
    if user:
        user.fcm_token = data.token
    return {"message": "Push token updated"}


@router.delete("/me/push-token", response_model=dict)
async def clear_push_token(
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Called by the mobile apps on sign-out so the device stops receiving this user's pushes."""
    from sqlalchemy import update

    from services.auth.models import User
    await db.execute(
        update(User).where(User.id == current_user.user_id).values(fcm_token=None)  # type: ignore[arg-type]
    )
    return {"message": "Push token cleared"}
