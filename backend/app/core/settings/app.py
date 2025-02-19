import logging
import os
from typing import Any, ClassVar, Dict, Tuple

from dotenv import load_dotenv
from app.core.settings.base import BaseAppSettings
import sys
from loguru import logger

from app.core.settings.logging import InterceptHandler

load_dotenv()

class AppSettings(BaseAppSettings):
    debug: bool = False
    title: str = "Url Shortner Application"

    logging_level: int = logging.INFO
    loggers: Tuple[str, str] = ("uvicorn.asgi", "uvicorn.access")

    database_url: ClassVar[str] = os.getenv('DATABASE_URL')
    database_name: ClassVar[str] = os.getenv('DATABASE_NAME')
    max_connection_count: int = 10
    min_connection_count: int = 10

    api_prefix: str = "/api"

    class Config:
        validate_assignment: True

    @property
    def fastapi_kwargs(self) -> Dict[str, Any]:
        return {
            "debug": self.debug,
            "title": self.title,
        }

    def configure_logging(self) -> None:
        logging.getLogger().handlers = [InterceptHandler()]
        for logger_name in self.loggers:
            logging_logger = logging.getLogger(logger_name)
            logging_logger.handlers = [InterceptHandler(level=self.logging_level)]

        logger.configure(handlers=[{"sink": sys.stderr, "level": self.logging_level}])
