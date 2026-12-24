"""Sign-in endpoints. Only the Next.js server calls these (service token).

OAuth (Google):  /auth/sync upserts the user on every sign-in.
Email/password:  register → verify-email → login, plus a forgot/reset password flow.

The backend does not send email. It returns a one-time token, and the Next.js
server puts it in a link and sends it with MailCraft. The email provider's API
key therefore lives only on Vercel, and changing an email template needs no
Lambda redeploy.
"""

import uuid
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.core.security import Principal, require_service, require_user
from app.repositories.analytics import AnalyticsRepository, utcnow
from app.repositories.credentials import CredentialRepository
from app.repositories.users import UserRepository
from app.schemas.models import (
    EmailIn,
    LoginIn,
    MailTokenOut,
    RegisterIn,
    ResetConfirmIn,
    TokenIn,
    UserOut,
    UserSync,
)
from app.services.analytics import rate_subject_for_ip
from app.services.passwords import burn_time, hash_password, normalize_email, password_problem, verify_password

router = APIRouter(tags=["auth"])
service = [Depends(require_service)]

VERIFY_TTL = timedelta(hours=24)
RESET_TTL = timedelta(hours=1)


def _bucket(now, minutes: int) -> str:
    """Fixed rate-limit window, e.g. 15-minute buckets."""
    return f"{now:%Y-%m-%dT%H}:{now.minute // minutes:02d}"


def _limit(settings: Settings, kind: str, key: str, limit: int, minutes: int) -> bool:
    now = utcnow()
    subject = f"{kind}:{rate_subject_for_ip(settings.jwt_secret, key)}"
    expires = int((now + timedelta(minutes=minutes * 2)).timestamp())
    return AnalyticsRepository().hit_rate_limit(subject, _bucket(now, minutes), limit, expires)


def _too_many() -> HTTPException:
    return HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Please wait a few minutes and try again.")


def _bump_new_user(settings: Settings) -> None:
    analytics = AnalyticsRepository()
    analytics.bump_global("users_created", utcnow(), settings.stats_retention_days)
    analytics.bump_totals("users")


# ---------------------------------------------------------------- OAuth
@router.post("/auth/sync", response_model=UserOut, dependencies=service)
def sync_user(body: UserSync, settings: Settings = Depends(get_settings)):
    """Called by NextAuth on every OAuth sign-in. NextAuth refuses the sign-in if status is 'banned'."""
    user, created = UserRepository().upsert_from_oauth(
        provider=body.provider,
        provider_account_id=body.provider_account_id,
        email=body.email,
        email_verified=body.email_verified,
        name=body.name,
        image=body.image,
        now=utcnow().isoformat(),
        admin_emails=settings.admin_email_set,
    )
    if created:
        _bump_new_user(settings)
    return user


# ---------------------------------------------------------------- email/password
@router.post("/auth/register", response_model=MailTokenOut, status_code=201, dependencies=service)
def register(body: RegisterIn, settings: Settings = Depends(get_settings)):
    email = normalize_email(body.email)
    if not email:
        raise HTTPException(422, "Enter a valid email address")
    if problem := password_problem(body.password):
        raise HTTPException(422, problem)
    if not _limit(settings, "register", email, 5, 60):
        raise _too_many()

    users, creds = UserRepository(), CredentialRepository()
    now = utcnow()
    name = (body.name or "").strip() or email.split("@")[0]
    existing_id = creds.user_id_for_email(email)

    if existing_id:
        cred = creds.get(email)
        if not (cred and not cred["verified"] and cred["user_id"] == existing_id):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "An account with this email already exists. Sign in, or use “Forgot password” to set a password.",
            )
        # Registered before but never verified: nobody has proven ownership,
        # so accept the new password and send a fresh link.
        user_id = existing_id
    else:
        user_id = uuid.uuid4().hex
        # Claim the email first. If two sign-ups race, only one wins and no orphan user is left behind.
        if not creds.claim_email(email, user_id):
            raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists.")
        users.create(user_id=user_id, email=email, name=name, image=None, provider="credentials", now=now.isoformat())
        _bump_new_user(settings)

    creds.set_password(email=email, user_id=user_id, password_hash=hash_password(body.password), verified=False, now=now.isoformat())
    token = creds.create_token(kind="verify", user_id=user_id, email=email, ttl=VERIFY_TTL, now=now)
    return {"token": token, "email": email, "name": name}


@router.post("/auth/verify-email", response_model=MailTokenOut, dependencies=service)
def verify_email(body: TokenIn):
    creds = CredentialRepository()
    tok = creds.consume_token(kind="verify", raw=body.token, now=utcnow())
    if not tok or not creds.mark_verified(tok["email"]):
        raise HTTPException(400, "This link is invalid or has expired. Request a new one from the sign-in page.")
    return {"email": tok["email"]}


@router.post("/auth/resend-verification", response_model=MailTokenOut, dependencies=service)
def resend_verification(body: EmailIn, settings: Settings = Depends(get_settings)):
    email = normalize_email(body.email)
    if not email or not _limit(settings, "resend", email, 3, 60):
        return {}  # same response as "nothing to send": no enumeration, no error
    creds = CredentialRepository()
    cred = creds.get(email)
    if not cred or cred["verified"]:
        return {}
    user = UserRepository().get(cred["user_id"]) or {}
    token = creds.create_token(kind="verify", user_id=cred["user_id"], email=email, ttl=VERIFY_TTL, now=utcnow())
    return {"token": token, "email": email, "name": user.get("name")}


@router.post("/auth/login", response_model=UserOut, dependencies=service)
def login(body: LoginIn, settings: Settings = Depends(get_settings)):
    email = normalize_email(body.email)
    # Limit attempts per email (stops guessing one account's password) and per
    # IP (stops trying one password across many accounts).
    if not email or not _limit(settings, "login-email", email, 10, 15):
        raise _too_many() if email else HTTPException(401, "Invalid email or password")
    if body.ip and not _limit(settings, "login-ip", body.ip, 50, 15):
        raise _too_many()

    creds, users = CredentialRepository(), UserRepository()
    cred = creds.get(email)
    if not cred:
        burn_time(body.password)
        raise HTTPException(401, "Invalid email or password")
    if not verify_password(body.password, cred["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    if not cred["verified"]:
        raise HTTPException(403, "Please verify your email first. Check your inbox for the link.", headers={"X-Error-Code": "email_unverified"})

    user = users.get(cred["user_id"])
    if not user:
        raise HTTPException(401, "Invalid email or password")
    if user.get("status") == "banned":
        raise HTTPException(403, "Account suspended", headers={"X-Error-Code": "account_suspended"})
    return users.touch_login(user, now=utcnow().isoformat(), admin_emails=settings.admin_email_set)


@router.post("/auth/password-reset/request", response_model=MailTokenOut, dependencies=service)
def request_password_reset(body: EmailIn, settings: Settings = Depends(get_settings)):
    """Works for every account with this email, including Google-only ones.

    For those, resetting adds a password alongside Google sign-in.
    """
    email = normalize_email(body.email)
    if not email or not _limit(settings, "reset", email, 3, 60):
        return {}
    user_id = CredentialRepository().user_id_for_email(email)
    if not user_id:
        return {}
    user = UserRepository().get(user_id) or {}
    if user.get("status") == "banned":
        return {}
    token = CredentialRepository().create_token(kind="reset", user_id=user_id, email=email, ttl=RESET_TTL, now=utcnow())
    return {"token": token, "email": email, "name": user.get("name")}


@router.post("/auth/password-reset/confirm", response_model=MailTokenOut, dependencies=service)
def confirm_password_reset(body: ResetConfirmIn):
    if problem := password_problem(body.password):
        raise HTTPException(422, problem)
    creds = CredentialRepository()
    now = utcnow()
    tok = creds.consume_token(kind="reset", raw=body.token, now=now)
    if not tok:
        raise HTTPException(400, "This reset link is invalid or has expired. Request a new one.")
    # Clicking the emailed link proves the user owns the address, so the email counts as verified too.
    creds.set_password(
        email=tok["email"], user_id=tok["user_id"], password_hash=hash_password(body.password), verified=True, now=now.isoformat()
    )
    return {"email": tok["email"]}


# ---------------------------------------------------------------- session refresh
@router.get("/me", response_model=UserOut)
def me(p: Principal = Depends(require_user)):
    """Used by NextAuth to refresh role and status in the session cookie."""
    return p.user
