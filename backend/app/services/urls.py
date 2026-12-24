import ipaddress
from typing import Optional
from urllib.parse import urlsplit, urlunsplit

MAX_URL_LENGTH = 2048


class InvalidUrl(ValueError):
    pass


def normalize_url(raw: str, short_domain: str = "") -> str:
    """Validate and lightly normalize a destination URL.

    Replaces the old regex, which rejected valid URLs (TLDs longer than 6
    characters, IDN domains) and allowed ftp:// links.
    """
    url = raw.strip()
    if not url:
        raise InvalidUrl("URL is required")
    if len(url) > MAX_URL_LENGTH:
        raise InvalidUrl(f"URL must be at most {MAX_URL_LENGTH} characters")
    if any(c in url for c in "\r\n\t "):
        raise InvalidUrl("URL must not contain whitespace")

    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower().rstrip(".")
        port = parts.port
    except ValueError as exc:  # bad IPv6 brackets, non-numeric or out-of-range port
        raise InvalidUrl("URL is malformed") from exc

    scheme = parts.scheme.lower()
    if scheme not in ("http", "https"):
        raise InvalidUrl("Only http:// and https:// URLs can be shortened")

    if not host:
        raise InvalidUrl("URL must include a host")
    if parts.username or parts.password:
        # https://paypal.com@evil.example is a classic phishing trick.
        raise InvalidUrl("URLs with embedded credentials are not allowed")

    if _is_private_host(host):
        raise InvalidUrl("Links to local or private network addresses are not allowed")
    if "." not in host:
        raise InvalidUrl("URL host must be a public domain")

    if short_domain:
        own = short_domain.lower().removeprefix("https://").removeprefix("http://").split("/")[0]
        if own and (host == own or host.endswith("." + own)):
            raise InvalidUrl("This URL is already a short link")

    netloc = f"[{host}]" if ":" in host else host  # re-bracket IPv6 literals
    if port and not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
        netloc = f"{netloc}:{port}"

    return urlunsplit((scheme, netloc, parts.path or "/", parts.query, parts.fragment))


def _is_private_host(host: str) -> bool:
    if host == "localhost" or host.endswith(".localhost") or host.endswith(".local"):
        return True
    try:
        ip = ipaddress.ip_address(host.strip("[]"))
    except ValueError:
        return False
    return not ip.is_global


def referrer_domain(referrer: Optional[str]) -> str:
    """Reduce a Referer header to its host, e.g. https://t.co/abc -> t.co. Empty -> 'direct'."""
    if not referrer:
        return "direct"
    try:
        host = (urlsplit(referrer).hostname or "").lower()
    except ValueError:
        return "unknown"
    host = host.removeprefix("www.")
    return host[:64] or "direct"
