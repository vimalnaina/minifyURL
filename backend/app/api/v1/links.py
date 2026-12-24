from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.core.config import Settings, get_settings
from app.core.security import Principal, require_creator, require_user
from app.repositories.analytics import AnalyticsRepository, end_of_window, utcnow, window_key
from app.repositories.links import ANONYMOUS, CodeTaken, LinkRepository
from app.schemas.models import LinkCreate, LinkList, LinkOut, LinkStats, LinkUpdate
from app.services.analytics import rate_subject_for_ip
from app.services.codes import generate_code, is_valid_alias
from app.services.urls import InvalidUrl, normalize_url

router = APIRouter(prefix="/links", tags=["links"])

MAX_CODE_ATTEMPTS = 5


@router.post("", response_model=LinkOut, status_code=status.HTTP_201_CREATED)
def create_link(
    body: LinkCreate,
    p: Principal = Depends(require_creator),
    settings: Settings = Depends(get_settings),
):
    try:
        long_url = normalize_url(body.long_url, settings.short_domain)
    except InvalidUrl as exc:
        raise HTTPException(422, str(exc)) from exc

    analytics = AnalyticsRepository()
    now = utcnow()
    if p.kind == "user":
        subject, limit = f"user:{p.user_id}", settings.user_daily_limit
    else:
        # Rate limits used to be a localStorage counter in the browser, which
        # anyone could clear. Now they are enforced here, per client IP.
        ip = p.client_ip or "unknown"
        subject, limit = f"ip:{rate_subject_for_ip(settings.jwt_secret, ip)}", settings.anon_daily_limit
    if not analytics.hit_rate_limit(subject, window_key(now), limit, end_of_window(now)):
        msg = "Daily link limit reached."
        if p.kind == "anon":
            msg += " Sign in to create more links."
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, msg)

    repo = LinkRepository()
    owner = p.user_id or ANONYMOUS
    title = body.title.strip() if (body.title and p.kind == "user") else None
    created_at = now.isoformat()

    if body.custom_alias:
        if p.kind != "user":
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Sign in to use custom aliases")
        if not is_valid_alias(body.custom_alias):
            raise HTTPException(
                422,
                "Alias must be 3-32 characters (letters, digits, - or _) and not a reserved word",
            )
        try:
            link = repo.create(code=body.custom_alias, long_url=long_url, owner_id=owner, created_at=created_at, title=title)
        except CodeTaken as exc:
            raise HTTPException(status.HTTP_409_CONFLICT, "That alias is already taken") from exc
    else:
        link = None
        for _ in range(MAX_CODE_ATTEMPTS):
            try:
                link = repo.create(
                    code=generate_code(settings.code_length),
                    long_url=long_url,
                    owner_id=owner,
                    created_at=created_at,
                    title=title,
                )
                break
            except CodeTaken:
                continue
        if link is None:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Could not allocate a code, try again")

    analytics.bump_global("links_created", now, settings.stats_retention_days)
    analytics.bump_totals("links")
    return link


@router.get("", response_model=LinkList)
def list_my_links(
    cursor: Optional[str] = None,
    limit: int = Query(25, ge=1, le=100),
    p: Principal = Depends(require_user),
):
    items, next_cursor = LinkRepository().list_by_owner(p.user_id, limit, cursor)  # type: ignore[arg-type]
    return {"items": items, "next_cursor": next_cursor}


def _get_owned(code: str, p: Principal) -> dict:
    link = LinkRepository().get(code, consistent=True)
    # Answer 404, not 403, for other people's links, so the response does not reveal which codes exist.
    if link is None or (link["owner_id"] != p.user_id and not p.is_admin):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link not found")
    return link


@router.get("/{code}", response_model=LinkOut)
def get_link(code: str, p: Principal = Depends(require_user)):
    return _get_owned(code, p)


@router.patch("/{code}", response_model=LinkOut)
def update_link(code: str, body: LinkUpdate, p: Principal = Depends(require_user)):
    _get_owned(code, p)
    updated = LinkRepository().update(code, disabled=body.disabled, title=body.title)
    if updated is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Link not found")
    return updated


@router.delete("/{code}", status_code=status.HTTP_204_NO_CONTENT)
def delete_link(code: str, p: Principal = Depends(require_user)):
    _get_owned(code, p)
    if LinkRepository().delete(code):
        AnalyticsRepository().bump_totals("links", -1)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{code}/stats", response_model=LinkStats)
def link_stats(
    code: str,
    days: int = Query(30, ge=1, le=90),
    p: Principal = Depends(require_user),
):
    link = _get_owned(code, p)
    analytics = AnalyticsRepository()
    stats = analytics.link_stats(code, days, utcnow().date())
    return {"link": link, **stats, "recent_clicks": analytics.recent_clicks(code)}
