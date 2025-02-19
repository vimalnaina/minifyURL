from fastapi import APIRouter
from app.api.v1.routes import api as api_v1

router = APIRouter()

router.include_router(api_v1.router, prefix="/v1")