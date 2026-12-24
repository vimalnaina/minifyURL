"""Password hashing with scrypt from the standard library (no native dependency to build for Lambda).

For passwords, a slow, memory-hard hash is the goal: it makes offline
guessing expensive if the table ever leaks. (The opposite of the old code,
which used bcrypt for short codes, where speed was what mattered.)

Parameters follow the OWASP Password Storage Cheat Sheet (N=2^15, r=8, p=3,
about 32 MiB per hash). They are stored with each hash, so they can be raised
later without breaking existing passwords.
"""

import base64
import hashlib
import hmac
import os
import re

N, R, P, DKLEN = 2**15, 8, 3, 32
MAXMEM = 64 * 1024 * 1024

MIN_LENGTH = 8
MAX_LENGTH = 128  # bounds the work an attacker can force per request

EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode()


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=N, r=R, p=P, maxmem=MAXMEM, dklen=DKLEN)
    return f"scrypt${N}${R}${P}${_b64(salt)}${_b64(dk)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt_b64, hash_b64 = stored.split("$")
        if algo != "scrypt":
            return False
        expected = base64.b64decode(hash_b64)
        dk = hashlib.scrypt(
            password.encode(),
            salt=base64.b64decode(salt_b64),
            n=int(n),
            r=int(r),
            p=int(p),
            maxmem=MAXMEM,
            dklen=len(expected),
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(dk, expected)  # constant-time comparison


# Verifying against this when an email is unknown takes as long as a real
# check, so response timing does not reveal which emails are registered.
_DUMMY_HASH = hash_password("timing-equalizer")


def burn_time(password: str) -> None:
    verify_password(password, _DUMMY_HASH)


def password_problem(password: str) -> str | None:
    if len(password) < MIN_LENGTH:
        return f"Password must be at least {MIN_LENGTH} characters"
    if len(password) > MAX_LENGTH:
        return f"Password must be at most {MAX_LENGTH} characters"
    if not password.strip():
        return "Password cannot be only spaces"
    return None


def normalize_email(email: str) -> str | None:
    e = (email or "").strip().lower()
    return e if EMAIL_RE.match(e) and len(e) <= 254 else None
