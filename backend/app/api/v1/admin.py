from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import Principal, require_admin
from app.repositories.analytics import AnalyticsRepository, utcnow
from app.repositories.links import LinkRepository
from app.repositories.users import UserRepository
from app.schemas.models import LinkList, Overview, UserAdminUpdate, UserList, UserOut

# Link moderation (disable/delete) goes through /v1/links/{code}, which already
# lets admins act on any link.
router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])


@router.get("/overview", response_model=Overview)
def overview(days: int = Query(30, ge=1, le=90)):
    return AnalyticsRepository().global_overview(days, utcnow().date())


@router.get("/users", response_model=UserList)
def list_users(cursor: Optional[str] = None, limit: int = Query(25, ge=1, le=100)):
    items, next_cursor = UserRepository().list(limit, cursor)
    return {"items": items, "next_cursor": next_cursor}


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(user_id: str, body: UserAdminUpdate, p: Principal = Depends(require_admin)):
    if user_id == p.user_id and (body.role == "user" or body.status == "banned"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot demote or ban yourself")
    user = UserRepository().update(user_id, role=body.role, status=body.status)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return user


@router.get("/links", response_model=LinkList)
def list_links(
    cursor: Optional[str] = None,
    limit: int = Query(25, ge=1, le=100),
    code: Optional[str] = Query(None, max_length=32, description="Look up a single link by code"),
):
    repo = LinkRepository()
    if code:
        link = repo.get(code.strip(), consistent=True)
        return {"items": [link] if link else [], "next_cursor": None}
    items, next_cursor = repo.list_all(limit, cursor)
    return {"items": items, "next_cursor": next_cursor}
