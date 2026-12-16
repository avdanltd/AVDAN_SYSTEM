from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Database
    database_url: str

    # Redis
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"

    # Security
    secret_key: str
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # Payment
    paystack_secret_key: str = ""
    paystack_public_key: str = ""
    # Once an account uses restricted keys (rk_) only, Paystack signs webhooks with a separate
    # "webhook signing" key from Settings > API Keys & Webhooks. Put it here. Blank = verify with
    # PAYSTACK_SECRET_KEY only (legacy accounts that still have an sk_ key).
    paystack_webhook_secret: str = ""
    payment_callback_url: str = "http://localhost:3000/checkout/success"
    # Where Paystack sends a MOBILE customer after checkout. A custom scheme hands control back
    # to the app via deep link; the web URL above cannot, because the app is not a browser tab.
    payment_callback_url_mobile: str = "avdancustomer://checkout/callback"

    # Push notifications go through Expo's push service (workers/tasks/notifications.py), which
    # relays to FCM/APNs using the credentials uploaded to EAS — no Firebase key lives here.
    # Optional: only needed if "Enhanced push security" is turned on for the Expo account.
    expo_access_token: str = ""

    # Error tracking — Sentry. Empty/None = tracking fully disabled (default); no account exists
    # yet, so this must stay inert until a real DSN is set. See main.py's create_app().
    sentry_dsn: str | None = None

    # Email notifications — Resend settings
    resend_api_key: str = ""
    # email_from: str = "AVDAN <noreply@avdanstore.com>"
    email_from: str = "AVDAN <noreply@johnedeh.com>"
    # Where people reach AVDAN. Customers write to hello@; vendors, riders, hub agents and
    # investors write to info@. Shown in email footers and used as the Reply-To.
    support_email_customer: str = "hello@avdanstore.com"
    support_email_business: str = "info@avdanstore.com"


    # Object storage — Cloudflare R2 (S3-compatible)
    # Leave r2_bucket empty to disable uploads; the storage service raises a clear
    # 503 rather than failing deep inside boto3 with a credentials error.
    # Base URL of our OSRM routing server (e.g. http://osrm:5000). Empty = routing off, and the apps
    # draw straight lines. The public demo server is refused: it is not for production use.
    routing_osrm_url: str = ""
    # Secret for GET /metrics in production (sent as X-Metrics-Token). Empty = metrics stay off.
    metrics_token: str = ""
    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket: str = ""
    # Public CDN origin that fronts the bucket. Stored image URLs are built from this, so
    # changing it changes where existing URLs point — treat it as permanent once live.
    r2_public_base_url: str = "https://cdn.avdanstore.com"
    # Outside ENVIRONMENT=production, writes are refused unless the bucket name marks it as a
    # development bucket (-dev, -test, -staging, -local) or this is set. Reads are unaffected.
    r2_allow_nonproduction_writes: bool = False
    # Reject anything larger than this before it reaches R2.
    max_upload_bytes: int = 8 * 1024 * 1024

    @property
    def r2_endpoint_url(self) -> str:
        return f"https://{self.r2_account_id}.r2.cloudflarestorage.com"

    @property
    def storage_enabled(self) -> bool:
        return bool(self.r2_account_id and self.r2_access_key_id
                    and self.r2_secret_access_key and self.r2_bucket)

    # Where each staff role signs in. The invitation email links to that app's set-password page.
    admin_app_url: str = "https://admin.avdanstore.com"
    hub_app_url: str = "https://hub.avdanstore.com"
    rider_app_url: str = "https://rider.avdanstore.com"
    # Customer and vendor sites, for password-reset links.
    customer_app_url: str = "https://avdanstore.com"
    vendor_app_url: str = "https://vendor.avdanstore.com"
    # How long a "forgot password" link stays valid.
    reset_ttl_minutes: int = 60
    # How long an invitation link stays valid before the admin has to resend it.
    invite_ttl_hours: int = 72

    # App
    environment: str = "development"
    frontend_urls: list[str] = ["http://localhost:3000"]

    # Platform business settings (commission rate, delivery fee structure, escrow release
    # window, cancellation window) live in the admin-editable `PlatformConfig` DB row
    # (services/analytics/models.py's DEFAULT_PLATFORM_CONFIG), not here — an env var and an
    # admin-facing Settings screen editing the "same" value is exactly the kind of split-brain
    # config that makes an admin's change silently do nothing. Deliberately no env fallback for
    # these; PlatformConfig always has a default row.

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    def model_post_init(self, __context: object) -> None:
        if len(self.secret_key) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        # The example value is longer than 32 characters, so length alone would let a copied
        # .env.example through; anyone who has seen the repo could then forge login tokens.
        if self.is_production and "change-me" in self.secret_key.lower():
            raise ValueError("SECRET_KEY is still the placeholder from .env.example; set a real secret")


settings = Settings()  # type: ignore[call-arg]
