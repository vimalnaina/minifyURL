from typing import Literal, Optional

from pydantic import BaseModel, Field


# ---------------------------------------------------------------- links
class LinkCreate(BaseModel):
    long_url: str = Field(max_length=2048)
    custom_alias: Optional[str] = Field(default=None, max_length=32)
    title: Optional[str] = Field(default=None, max_length=120)


class LinkUpdate(BaseModel):
    disabled: Optional[bool] = None
    title: Optional[str] = Field(default=None, max_length=120)


class LinkOut(BaseModel):
    code: str
    long_url: str
    title: Optional[str] = None
    owner_id: str
    disabled: bool = False
    created_at: str
    click_count: int = 0
    last_clicked_at: Optional[str] = None


class LinkList(BaseModel):
    items: list[LinkOut]
    next_cursor: Optional[str] = None


class ResolveOut(BaseModel):
    code: str
    long_url: str


# ---------------------------------------------------------------- analytics
class ClickIn(BaseModel):
    """Sent by the Next.js redirect handler after the redirect response has gone out."""

    code: str = Field(max_length=32)
    ip: Optional[str] = Field(default=None, max_length=64)
    user_agent: Optional[str] = Field(default=None, max_length=512)
    referrer: Optional[str] = Field(default=None, max_length=2048)
    country: Optional[str] = Field(default=None, max_length=8)
    city: Optional[str] = Field(default=None, max_length=96)
    device: Optional[str] = Field(default=None, max_length=32)
    browser: Optional[str] = Field(default=None, max_length=48)
    os: Optional[str] = Field(default=None, max_length=48)


class CountItem(BaseModel):
    label: str
    count: int


class SeriesPoint(BaseModel):
    date: str
    clicks: int
    uniques: int


class ClickEvent(BaseModel):
    ts: str
    country: str
    city: str
    referrer: str
    device: str
    browser: str
    os: str


class LinkStats(BaseModel):
    link: LinkOut
    days: int
    totals: dict[str, int]
    timeseries: list[SeriesPoint]
    countries: list[CountItem]
    referrers: list[CountItem]
    devices: list[CountItem]
    browsers: list[CountItem]
    os: list[CountItem]
    recent_clicks: list[ClickEvent]


# ---------------------------------------------------------------- users
class UserSync(BaseModel):
    provider: str = Field(max_length=32)
    provider_account_id: str = Field(max_length=128)
    email: Optional[str] = Field(default=None, max_length=320)
    # Whether the OAuth provider verified the email. Only verified emails link to existing accounts.
    email_verified: bool = False
    name: Optional[str] = Field(default=None, max_length=120)
    image: Optional[str] = Field(default=None, max_length=1024)


class UserOut(BaseModel):
    id: str
    email: Optional[str] = None
    name: Optional[str] = None
    image: Optional[str] = None
    role: Literal["user", "admin"] = "user"
    status: Literal["active", "banned"] = "active"
    created_at: str
    last_login_at: Optional[str] = None


class RegisterIn(BaseModel):
    email: str = Field(max_length=320)
    password: str = Field(max_length=256)
    name: Optional[str] = Field(default=None, max_length=120)


class LoginIn(BaseModel):
    email: str = Field(max_length=320)
    password: str = Field(max_length=256)
    ip: Optional[str] = Field(default=None, max_length=64)


class EmailIn(BaseModel):
    email: str = Field(max_length=320)


class TokenIn(BaseModel):
    token: str = Field(max_length=128)


class ResetConfirmIn(BaseModel):
    token: str = Field(max_length=128)
    password: str = Field(max_length=256)


class MailTokenOut(BaseModel):
    """A one-time token for the Next.js server to put in an email link. `token` is
    null when there is nothing to send. The response looks the same either way, so
    callers cannot use it to discover which emails are registered."""

    token: Optional[str] = None
    email: Optional[str] = None
    name: Optional[str] = None


class UserList(BaseModel):
    items: list[UserOut]
    next_cursor: Optional[str] = None


class UserAdminUpdate(BaseModel):
    role: Optional[Literal["user", "admin"]] = None
    status: Optional[Literal["active", "banned"]] = None


# ---------------------------------------------------------------- admin
class OverviewPoint(BaseModel):
    date: str
    clicks: int
    links_created: int
    users_created: int


class Overview(BaseModel):
    days: int
    totals: dict[str, int]
    window: dict[str, int]
    timeseries: list[OverviewPoint]
