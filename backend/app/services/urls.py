import re
import string
import uuid

import bcrypt

BASE62_ALPHABET = string.ascii_letters + string.digits  # A-Z, a-z, 0-9

def bcrypt_hash(input_str: str) -> bytes:
    """Hashes an input string using bcrypt."""
    return bcrypt.hashpw(input_str.encode(), bcrypt.gensalt())

def base62_encode(input_str: str) -> str:
    """Encodes bcrypt hashed bytes into a Base62 string and limits to 8 characters."""
    hashed_bytes = bcrypt_hash(input_str)
    num = int.from_bytes(hashed_bytes, "big")  # Convert bytes to integer
    base = len(BASE62_ALPHABET)
    
    base62_str = []
    while num and len(base62_str) < 8:  # Limit to 8 characters
        num, rem = divmod(num, base)
        base62_str.append(BASE62_ALPHABET[rem])

    return "".join(reversed(base62_str))

def check_valid_url(
    url: str
) -> bool:
    url_regex = re.compile(
        r'^(https?|ftp):\/\/'  # http://, https://, or ftp://
        r'(([A-Za-z0-9-]+\.)+[A-Za-z]{2,6}|'  # Domain name
        r'localhost|'  # Localhost
        r'\d{1,3}(\.\d{1,3}){3})'  # OR IPv4 address
        r'(:\d+)?'  # Optional port
        r'(\/[^\s]*)?$'  # Path
    )
    return bool(url_regex.match(url))

def generate_unique_id() -> int:
    return uuid.uuid4().int