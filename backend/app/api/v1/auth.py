from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import Principal, require_service, require_user
from app.repositories.analytics import AnalyticsRepository, utcnow
from app.repositories.users import UserRepository
from app.schemas.models import UserOut, UserSync

router = APIRouter(tags=["auth"])


@router.post("/auth/sync", response_model=UserOut, dependencies=[Depends(require_service)])
def sync_user(body: UserSync, settings: Settings = Depends(get_settings)):
    """Called by NextAuth on every sign-in. Upserts the user and returns their role and status.

    NextAuth refuses the sign-in when status is 'banned'.
    """
    now = utcnow()
    user, created = UserRepository().upsert_from_oauth(
        provider=body.provider,
        provider_account_id=body.provider_account_id,
        email=body.email,
        name=body.name,
        image=body.image,
        now=now.isoformat(),
        admin_emails=settings.admin_email_set,
    )
    if created:
        analytics = AnalyticsRepository()
        analytics.bump_global("users_created", now, settings.stats_retention_days)
        analytics.bump_totals("users")
    return user


@router.get("/me", response_model=UserOut)
def me(p: Principal = Depends(require_user)):
    """Used by NextAuth to refresh role and status in the session cookie."""
    return p.user
