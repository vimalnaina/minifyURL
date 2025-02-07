import logging
from typing import Any, Dict

from pydantic import PostgresDsn
from app.core.settings.base import BaseAppSettings


class AppSettings(BaseAppSettings):
    debug: bool = False
    title: str = "Url Shortner Application"
    logging_level: int = logging.INFO

    database_url: PostgresDsn
    max_connection_count: int = 10
    min_connection_count: int = 10

    # api_prefix: str = "/api"

    class Config:
        validate_assignment: True

    @property
    def fastapi_kwargs(self) -> Dict[str, Any]:
        return {
            "debug": self.debug,
            "title": self.title,
        }
