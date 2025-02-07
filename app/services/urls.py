import re
import string

BASE62_ALPHABET = string.digits + string.ascii_lowercase + string.ascii_uppercase

def base62_encode(num: int) -> str:
    """Encodes an integer to a Base62 string."""
    if num == 0:
        return BASE62_ALPHABET[0]
    
    base62_str = []
    base = len(BASE62_ALPHABET)
    
    while num:
        num, rem = divmod(num, base)
        base62_str.append(BASE62_ALPHABET[rem])
    
    return ''.join(reversed(base62_str))

def base62_decode(base62_str: str) -> int:
    """Decodes a Base62 string back to an integer."""
    base = len(BASE62_ALPHABET)
    num = 0
    
    for char in base62_str:
        num = num * base + BASE62_ALPHABET.index(char)
    
    return num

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