"""DynamoDB access and the single-table key design.

Every entity lives in one table with a generic primary key (PK, SK) and two
sparse, KEYS_ONLY global secondary indexes. Access patterns:

  Entity          PK                         SK                     GSI1 (PK / SK)              GSI2 (PK / SK)
  --------------  -------------------------  ---------------------  --------------------------  --------------------
  Link            LINK#<code>                META                   OWNER#<user_id> / <ts>#code  LINK / <ts>#<code>
  Daily stats     LINK#<code>                DAY#<yyyy-mm-dd>       -                           -
  Click event     LINK#<code>                CLICK#<ts>#<rand>      -                           -
  Unique marker   LINK#<code>                UV#<day>#<hash>        -                           -
  User            USER#<id>                  PROFILE                -                           USER / <ts>#<id>
  OAuth account   ACCOUNT#<provider>#<id>    ACCOUNT                -                           -
  Global stats    STATS#GLOBAL               DAY#<day> | TOTALS     -                           -
  Rate limit      RATE#<subject>             <window>               -                           -

  * "a user's links, newest first"   -> Query GSI1 PK=OWNER#<id>
  * "all links / all users (admin)"  -> Query GSI2 PK=LINK | USER
  * "stats for a link over N days"   -> Query PK=LINK#<code>, SK BETWEEN DAY#a AND DAY#b
  * "latest clicks of a link"        -> Query PK=LINK#<code>, SK begins_with CLICK#, descending

The GSIs are KEYS_ONLY on purpose: a click updates `click_count` on the link
item, and since that attribute is not projected, the update does not cost
GSI write capacity. Listing pages pay a cheap BatchGetItem instead.
"""

import base64
import json
from decimal import Decimal
from functools import lru_cache
from typing import Any, Optional

import boto3

from app.core.config import get_settings

GSI1 = "GSI1"
GSI2 = "GSI2"


@lru_cache
def get_table():
    """One boto3 Table per process. Created at first use and reused across warm Lambda invocations."""
    s = get_settings()
    resource = boto3.resource(
        "dynamodb", region_name=s.aws_region, endpoint_url=s.dynamodb_endpoint_url
    )
    return resource.Table(s.table_name)


# --- Key builders -----------------------------------------------------------


def link_pk(code: str) -> str:
    return f"LINK#{code}"


def user_pk(user_id: str) -> str:
    return f"USER#{user_id}"


def account_pk(provider: str, provider_account_id: str) -> str:
    return f"ACCOUNT#{provider}#{provider_account_id}"


GLOBAL_PK = "STATS#GLOBAL"


# --- Helpers ----------------------------------------------------------------


def clean(item: Optional[dict]) -> Optional[dict]:
    """Convert DynamoDB Decimals to int/float and drop key attributes."""
    if item is None:
        return None
    out: dict[str, Any] = {}
    for k, v in item.items():
        if k in ("PK", "SK", "GSI1PK", "GSI1SK", "GSI2PK", "GSI2SK"):
            continue
        out[k] = from_dynamo(v)
    return out


def from_dynamo(v: Any) -> Any:
    if isinstance(v, Decimal):
        return int(v) if v == v.to_integral_value() else float(v)
    if isinstance(v, dict):
        return {k: from_dynamo(x) for k, x in v.items()}
    if isinstance(v, list):
        return [from_dynamo(x) for x in v]
    return v


def encode_cursor(last_key: Optional[dict]) -> Optional[str]:
    if not last_key:
        return None
    raw = json.dumps({k: from_dynamo(v) for k, v in last_key.items()}, separators=(",", ":"))
    return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")


def decode_cursor(cursor: Optional[str]) -> Optional[dict]:
    if not cursor:
        return None
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode()))
        if not isinstance(data, dict) or not all(isinstance(v, str) for v in data.values()):
            return None
        return data
    except (ValueError, json.JSONDecodeError):
        return None


def batch_get(keys: list[dict]) -> list[dict]:
    """BatchGetItem in chunks of 100, retrying unprocessed keys. Order is not preserved."""
    table = get_table()
    client = table.meta.client
    results: list[dict] = []
    for i in range(0, len(keys), 100):
        request = {table.name: {"Keys": keys[i : i + 100]}}
        for _ in range(5):
            resp = client.batch_get_item(RequestItems=request)
            results.extend(resp.get("Responses", {}).get(table.name, []))
            request = resp.get("UnprocessedKeys") or {}
            if not request:
                break
    return results
