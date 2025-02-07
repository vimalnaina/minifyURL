from typing import Union

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_app_settings
from app.api.routes.api import router as api_router

def get_application() -> FastAPI:
    settings = get_app_settings()
    
    application = FastAPI(**settings.fastapi_kwargs)

    application.add_middleware(
        CORSMiddleware,
        allow_origins = ["*"],
        allow_credentials = ["*"],
        allow_methods = ["*"],
        allow_headers = ["*"],
    )

    application.include_router(api_router)

    return application

app = get_application()