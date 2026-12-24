import hashlib
import hmac
import re
from typing import Optional

# Link-preview crawlers (Slack, WhatsApp, X, ...) open a link as soon as it is
# pasted into a chat. Counting them as clicks inflates numbers, so they are
# counted separately as "bots".
_BOT_RE = re.compile(
    r"bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora link|whatsapp|"
    r"telegram|skypeuripreview|vkshare|pinterest|bitlybot|curl|wget|python-requests|"
    r"httpclient|okhttp|headless|lighthouse|monitor",
    re.IGNORECASE,
)


def is_bot(user_agent: Optional[str]) -> bool:
    if not user_agent:
        return True  # real browsers always send a User-Agent
    return bool(_BOT_RE.search(user_agent))


def visitor_hash(secret: str, day: str, ip: Optional[str], user_agent: Optional[str]) -> str:
    """Pseudonymous id used to count unique visitors per link per day.

    The raw IP is never stored. Because the day is part of the HMAC input, the
    same person gets a different hash tomorrow, so nobody can follow a visitor
    across days.
    """
    msg = f"{day}|{ip or ''}|{user_agent or ''}".encode()
    return hmac.new(secret.encode(), b"visitor:" + msg, hashlib.sha256).hexdigest()[:20]


def rate_subject_for_ip(secret: str, ip: str) -> str:
    return hmac.new(secret.encode(), b"rate:" + ip.encode(), hashlib.sha256).hexdigest()[:24]


def dimension(value: Optional[str], default: str = "unknown", max_len: int = 48) -> str:
    """Make a value safe to use in a counter attribute name such as `c#US`."""
    v = (value or "").strip()
    if not v:
        return default
    v = re.sub(r"[^\w .:/+-]", "", v)[:max_len].strip()
    return v or default
