from enum import Enum
from pathlib import Path

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Environment(str, Enum):
    DEVELOPMENT = "dev"
    STAGING = "staging"
    PRODUCTION = "prod"


class Settings(BaseSettings):
    environment: Environment = Environment.DEVELOPMENT
    is_testing: bool = False

    audit_reads: bool = False

    session_key: str = Field(..., description="Secret key for session encoding")
    url_root: str | None

    db_host: str = "localhost"
    db_port: int = 5432
    db_user: str = "postgres"
    db_password: str = Field(..., description="Database user password")
    db_name: str = "postgres"
    db_pool_size: int = 16

    s3_endpoint: str | None = None
    s3_bucket_name: str = "manager-storage"
    s3_public_root: str | None = None

    @model_validator(mode="after")
    def _default_s3_public_root(self):
        if self.s3_public_root is None and self.s3_endpoint:
            self.s3_public_root = f"{self.s3_endpoint}/{self.s3_bucket_name}"
        return self

    s3_access_id: str | None = None
    s3_access_key: str | None = None

    allow_registrations: bool = True
    registration_reminder_interval: int = Field(
        3, description="How often to send pending registration email reminders in days."
    )

    google_client_id: str | None = None
    google_client_secret: str | None = None
    linkedin_client_id: str | None = None
    linkedin_client_secret: str | None = None

    captcha_api_key: str | None = None
    captcha_site_key: str | None = None
    captcha_project_id: str | None = None
    posthog_api_key: str | None = None

    email_domain: str = "localhost"
    # Public support contact shown in email footers.
    contact_url: str = "https://byums-mentoring.byu.edu/contact/"
    email_port: int = 587
    email_host: str = "smtp.sendgrid.net"
    email_user: str = "apikey"
    email_password: str | None = None

    gemini_api_key: str | None = None
    openai_api_key: str | None = None
    openai_endpoint: str | None = None
    ai_model: str = "gemini-3.1-flash-lite"
    embedding_model: str = "gemini-embedding-2-preview"

    dev_auth_token: str | None = None
    dev_uid: str | None = None

    @model_validator(mode="after")
    def _require_production_settings(self):
        """Fail fast when production is missing critical configuration."""
        if self.environment != Environment.PRODUCTION:
            return self

        missing = [
            name
            for name in ("captcha_api_key", "captcha_project_id")
            if not getattr(self, name)
        ]
        if missing:
            raise ValueError(
                f"Missing required production settings: {', '.join(missing)}."
            )

        return self

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
