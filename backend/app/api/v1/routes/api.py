from fastapi import APIRouter

from app.api.v1.routes import urls

router = APIRouter()

router.include_router(urls.router, tags=["v1/shourtUrl"], prefix="/shourtUrl")