from enum import Enum
from pydantic_settings import BaseSettings
# from dotenv import load_dotenv

# load_dotenv()

class AppEnvTypes(Enum):
    prod: str = "prod"
    dev: str = "dev"

class BaseAppSettings(BaseSettings):
    app_env: AppEnvTypes = AppEnvTypes.prod

    class Config:
        env_file = "prod.env"
        extra = "allow"
