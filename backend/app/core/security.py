"""Who is calling?

The browser never talks to this API directly. The Next.js server (on Vercel)
is the only client, a "backend for frontend". For each call it mints a
short-lived HS256 JWT signed with a secret only the two servers share:

  typ=service  server-to-server work: resolve a link, record a click, sync a user on login
  typ=user     acting for a signed-in user (sub = user id)
  typ=anon     acting for a signed-out visitor (ip = client IP, used for rate limiting)

This keeps NextAuth's session cookie on the frontend, and lets the backend
trust the `ip` claim, because a browser cannot forge the signature. The user's
role and ban status are read from the database on every request, never from
the token, so a demotion or a ban takes effect immediately.
"""

from dataclasses import dataclass
from typing import Literal, Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.repositories.users import UserRepository

_bearer = HTTPBearer(auto_error=False)

Kind = Literal["service", "user", "anon"]


@dataclass(frozen=True)
class Principal:
    kind: Kind
    user: Optional[dict] = None
    client_ip: Optional[str] = None

    @property
    def user_id(self) -> Optional[str]:
        return self.user["id"] if self.user else None

    @property
    def is_admin(self) -> bool:
        return bool(self.user and self.user.get("role") == "admin")


def _unauthorized(detail: str = "Not authenticated") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def decode_token(token: str, settings: Settings) -> dict:
    try:
        return jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=["HS256"],  # pin the algorithm; never trust the token header
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
            leeway=30,
            options={"require": ["exp", "iat", "sub", "typ"]},
        )
    except jwt.PyJWTError as exc:
        raise _unauthorized("Invalid token") from exc


def get_principal(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    settings: Settings = Depends(get_settings),
) -> Principal:
    if creds is None:
        raise _unauthorized()
    claims = decode_token(creds.credentials, settings)
    kind = claims.get("typ")
    if kind == "service":
        return Principal(kind="service")
    if kind == "anon":
        return Principal(kind="anon", client_ip=claims.get("ip"))
    if kind == "user":
        user = UserRepository().get(str(claims["sub"]))
        if user is None:
            raise _unauthorized("Unknown user")
        if user.get("status") == "banned":
            # Machine-readable code so the frontend can end the session instead of showing an error.
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Account suspended", headers={"X-Error-Code": "account_suspended"}
            )
        return Principal(kind="user", user=user, client_ip=claims.get("ip"))
    raise _unauthorized("Invalid token type")


def require_service(p: Principal = Depends(get_principal)) -> Principal:
    if p.kind != "service":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Service token required")
    return p


def require_user(p: Principal = Depends(get_principal)) -> Principal:
    if p.kind != "user":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required")
    return p


def require_admin(p: Principal = Depends(require_user)) -> Principal:
    if not p.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin only")
    return p


def require_creator(p: Principal = Depends(get_principal)) -> Principal:
    """Anyone who may create links: signed-in users and anonymous visitors."""
    if p.kind not in ("user", "anon"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "User or anonymous token required")
    return p
