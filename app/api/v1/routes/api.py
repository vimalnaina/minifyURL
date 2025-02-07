from fastapi import APIRouter

from app.api.v1.routes import users

router = APIRouter()

router.include_router(users.router, tags=["v1/users"], prefix="/user")