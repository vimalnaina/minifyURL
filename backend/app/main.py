import logging

from fastapi import APIRouter, FastAPI
from mangum import Mangum

from app.api.v1 import admin, auth, links, redirect
from app.core.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=settings.log_level, format="%(levelname)s %(name)s %(message)s")

    app = FastAPI(
        title=settings.title,
        debug=settings.is_dev,
        # Interactive docs only in dev: in prod the API is private to the Next.js server.
        docs_url="/docs" if settings.is_dev else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.is_dev else None,
    )
    # No CORS middleware on purpose: browsers never call this API (see core/security.py).

    v1 = APIRouter(prefix="/v1")
    v1.include_router(redirect.router)
    v1.include_router(links.router)
    v1.include_router(auth.router)
    v1.include_router(admin.router)
    app.include_router(v1)

    @app.get("/health", tags=["meta"])
    def health():
        return {"status": "ok"}

    return app


app = create_app()

# AWS Lambda entrypoint. lifespan="off": there is nothing to set up at startup.
# The DynamoDB client is created lazily and reused across warm invocations.
handler = Mangum(app, lifespan="off")
