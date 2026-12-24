from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.core.config import Settings, get_settings
from app.core.security import require_service
from app.repositories.analytics import AnalyticsRepository, utcnow
from app.repositories.links import LinkRepository
from app.schemas.models import ClickIn, ResolveOut
from app.services.analytics import dimension, is_bot, visitor_hash
from app.services.codes import is_valid_code
from app.services.urls import referrer_domain

router = APIRouter(tags=["redirect"], dependencies=[Depends(require_service)])


@router.get("/resolve/{code}", response_model=ResolveOut)
def resolve(code: str):
    """Redirect hot path: one GetItem, nothing else. Clicks are recorded separately (see /clicks)."""
    if not is_valid_code(code):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link not found")
    link = LinkRepository().resolve(code)
    if link is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link not found")
    if link.get("disabled"):
        raise HTTPException(status.HTTP_410_GONE, "Link disabled")
    return {"code": link["code"], "long_url": link["long_url"]}


@router.post("/clicks", status_code=status.HTTP_202_ACCEPTED)
def record_click(body: ClickIn, settings: Settings = Depends(get_settings)):
    """Called by the Next.js redirect handler after it has already sent the redirect.

    Recording the click therefore adds no latency for the visitor.
    """
    if not is_valid_code(body.code):
        raise HTTPException(422, "Invalid code")
    now = utcnow()
    recorded = AnalyticsRepository().record_click(
        code=body.code,
        now=now,
        visitor=visitor_hash(settings.jwt_secret, now.strftime("%Y-%m-%d"), body.ip, body.user_agent),
        is_bot=is_bot(body.user_agent),
        country=dimension((body.country or "").upper(), "unknown", 8),
        city=dimension(body.city, "unknown"),
        referrer=dimension(referrer_domain(body.referrer), "direct", 64),
        device=dimension(body.device, "desktop", 16).lower(),
        browser=dimension(body.browser),
        os=dimension(body.os),
        click_retention_days=settings.click_retention_days,
        stats_retention_days=settings.stats_retention_days,
    )
    return Response(status_code=status.HTTP_202_ACCEPTED if recorded else status.HTTP_404_NOT_FOUND)
