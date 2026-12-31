from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterCustomerRequest(BaseModel):
    email: EmailStr
    phone: str
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=100)


class RegisterVendorRequest(BaseModel):
    email: EmailStr
    phone: str
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=100)
    business_name: str = Field(min_length=1, max_length=255)
    business_type: str = Field(max_length=100)
    description: str = Field(max_length=2000)


class VerifyOtpRequest(BaseModel):
    user_id: str
    otp: str


class OtpRequest(BaseModel):
    email: EmailStr
    purpose: Literal["verify_email", "login", "reset_password"]


class OtpVerifyRequest(OtpRequest):
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    grant: str
    password: str = Field(min_length=8, max_length=128)


class UpdateProfileRequest(BaseModel):
    name: str | None = None
    phone: str | None = None


class TokenResponse(BaseModel):
    message: str
    access_token: str | None = None
    refresh_token: str | None = None


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


class LogoutRequest(BaseModel):
    refresh_token: str | None = None


class UserResponse(BaseModel):
    id: str
    email: str | None
    phone: str | None
    name: str | None
    role: str
    status: str
    created_at: str = ""

    model_config = {"from_attributes": True}


class MeResponse(UserResponse):
    """The signed-in person, plus what their role may do (the admin web app hides what they can't)."""
    role_label: str = ""
    permissions: list[str] = []


class AdminCreateUserRequest(BaseModel):
    """Admin invites a staff member: no password here. They set their own via the emailed link."""
    email: EmailStr
    phone: str | None = None
    name: str = Field(min_length=1, max_length=100)
    role: Literal["super_admin", "customer_service", "sales", "logistics", "finance", "marketing", "agent", "rider"]

    @field_validator("name", "phone", mode="before")
    @classmethod
    def trim(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v

    @field_validator("phone")
    @classmethod
    def blank_phone_is_none(cls, v: str | None) -> str | None:
        return v or None


class InvitePreviewResponse(BaseModel):
    name: str | None
    email: str | None
    role: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class SetPasswordRequest(BaseModel):
    token: str
    password: str = Field(min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class DeleteAccountRequest(BaseModel):
    """Confirm with the current password, or with the 6-digit code emailed by
    POST /auth/me/delete-account/code (for people who sign in with a code and never set one)."""

    password: str | None = Field(default=None, min_length=1, max_length=128)
    code: str | None = Field(default=None, pattern=r"^\d{6}$")

    @model_validator(mode="after")
    def _one_proof(self) -> "DeleteAccountRequest":
        if not self.password and not self.code:
            raise ValueError("Enter your password or the code we emailed you.")
        return self


class UpdateUserStatusRequest(BaseModel):
    status: Literal["active", "suspended", "banned"]


class PaginatedUsersResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int


class PushTokenRequest(BaseModel):
    token: str
