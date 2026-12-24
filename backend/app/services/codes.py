"""Short-code generation.

Options a URL shortener can choose from:

1. Hash the long URL and truncate (md5/sha -> base62[:7]). Deterministic, but
   truncation collides and you still need a collision check.
2. Global counter -> base62 (1 -> "b", 2 -> "c", ...). No collisions, but needs
   a coordinated counter (a hot key or a ticket server) and makes codes
   guessable, so anyone can enumerate every link.
3. Random code + conditional insert (this one). 62^7 ≈ 3.5 trillion codes. With
   N links the chance one insert collides is N / 62^7, so even at 10M links it
   is about 1 in 350,000. We retry on the rare collision. A write with
   `attribute_not_exists(PK)` makes the uniqueness check atomic.

The previous version bcrypt-hashed the Mongo ObjectId. bcrypt is built to be
slow (~250 ms of CPU, paid for in Lambda), its output is salted and random, so
it gave no determinism, and with no unique index nothing caught collisions.
"""

import re
import secrets
import string

ALPHABET = string.ascii_letters + string.digits  # base62

# Custom aliases: letters, digits, '-' and '_'.
ALIAS_RE = re.compile(r"^[A-Za-z0-9_-]{3,32}$")

# Paths the frontend uses. A link with one of these codes would be shadowed by
# (or would shadow) a real page.
RESERVED = {
    "admin", "api", "app", "auth", "dashboard", "login", "logout", "signin", "signout",
    "signup", "register", "settings", "unavailable", "static", "_next", "favicon.ico",
    "robots.txt", "sitemap.xml", "health", "about", "help", "terms", "privacy",
    "verify-email", "forgot-password", "reset-password", "icon.svg", "apple-icon",
}


def generate_code(length: int = 7) -> str:
    return "".join(secrets.choice(ALPHABET) for _ in range(length))


def is_valid_alias(alias: str) -> bool:
    return bool(ALIAS_RE.match(alias)) and alias.lower() not in RESERVED


def is_valid_code(code: str) -> bool:
    """Format check before touching the database: cheap rejection of junk paths."""
    return bool(ALIAS_RE.match(code))
