from functools import lru_cache
from typing import Literal, Optional

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All runtime configuration, read from environment variables (or backend/.env locally).

    Every field maps to an UPPER_CASE env var, e.g. `table_name` -> TABLE_NAME.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: Literal["dev", "prod"] = "prod"
    title: str = "MinifyURL API"
    log_level: str = "INFO"

    # --- Storage -----------------------------------------------------------
    table_name: str = "minifyurl"
    aws_region: str = "us-east-1"  # Lambda sets AWS_REGION automatically
    dynamodb_endpoint_url: Optional[str] = None  # e.g. http://localhost:8000 for DynamoDB Local

    # --- Auth --------------------------------------------------------------
    # Shared secret with the Next.js server (BACKEND_JWT_SECRET there). The Next.js
    # server is the only client of this API: it mints short-lived HS256 tokens.
    jwt_secret: str = Field(min_length=32)
    jwt_issuer: str = "minifyurl-web"
    jwt_audience: str = "minifyurl-api"
    # Comma-separated emails that are promoted to admin on sign-in.
    admin_emails: str = ""

    # --- Product rules -----------------------------------------------------
    # The public short-link host (e.g. "minifyurl.vercel.app"). Used to refuse
    # shortening our own links, which would create redirect loops.
    short_domain: str = ""
    code_length: int = Field(default=7, ge=5, le=12)
    anon_daily_limit: int = 10  # links per IP per day for signed-out users
    user_daily_limit: int = 200  # links per user per day
    click_retention_days: int = 90  # raw click events; daily aggregates are kept longer
    stats_retention_days: int = 400

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def is_dev(self) -> bool:
        return self.app_env == "dev"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
