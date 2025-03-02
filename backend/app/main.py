from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_app_settings
from app.api.routes.api import router as api_router
from app.core.events import create_start_app_handler, create_stop_app_handler
from mangum import Mangum  # Required for Lambda deployment

def get_application() -> FastAPI:
    settings = get_app_settings()

    settings.configure_logging()

    application = FastAPI(root_path="/", **settings.fastapi_kwargs)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=["https://minify-khinpebqo-vimal-nainas-projects.vercel.app", "http://localhost:8000"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.add_event_handler(
        "startup",
        create_start_app_handler(application, settings),
    )

    application.add_event_handler(
        "shutdown",
        create_stop_app_handler(application),
    )

    application.include_router(api_router)

    return application


app = get_application()

# AWS Lambda handler
handler = Mangum(app)