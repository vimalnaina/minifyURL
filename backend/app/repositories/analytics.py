"""Click recording and aggregation.

Write path (one click):
  1. UV marker    put-if-absent LINK#c / UV#day#hash      -> was this visitor new today?
  2. Link META    ADD click_count, SET last_clicked_at     (only if the link still exists)
  3. Daily stats  ADD clicks, uniques, c#<country>, r#<referrer>, d#<device>, b#<browser>, o#<os>
  4. Raw event    PUT LINK#c / CLICK#ts#rand  (TTL: click_retention_days)
  5. Global day   ADD clicks on STATS#GLOBAL / DAY#day     (admin dashboard)

Read path: dashboards read a few pre-aggregated daily items (one per day)
instead of scanning raw events. A link with 1M clicks still costs only about
30 small reads for a 30-day chart. This is the classic trade of more work at
write time for cheap reads.

Counters are flat attributes ("c#US") rather than nested maps. `ADD` on a
top-level attribute that does not exist yet creates it; a nested map path
does not, which would need a read-modify-write first.
"""

import secrets
from datetime import date, datetime, timedelta, timezone

from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from app.db.dynamo import GLOBAL_PK, clean, from_dynamo, get_table, link_pk

DIMENSIONS = {"c#": "countries", "r#": "referrers", "d#": "devices", "b#": "browsers", "o#": "os"}


def _epoch(dt: datetime) -> int:
    return int(dt.timestamp())


def _day(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d")


def _days_back(today: date, days: int) -> list[str]:
    return [(today - timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]


class AnalyticsRepository:
    def __init__(self, table=None):
        self.table = table or get_table()

    # ------------------------------------------------------------------ write

    def record_click(
        self,
        *,
        code: str,
        now: datetime,
        visitor: str,
        is_bot: bool,
        country: str,
        city: str,
        referrer: str,
        device: str,
        browser: str,
        os: str,
        click_retention_days: int,
        stats_retention_days: int,
    ) -> bool:
        """Record one click. Returns False if the link no longer exists."""
        day = _day(now)
        pk = link_pk(code)
        stats_ttl = _epoch(now + timedelta(days=stats_retention_days))

        if is_bot:
            # Bots get one counter and nothing else: no unique tracking, no raw event.
            self.table.update_item(
                Key={"PK": pk, "SK": f"DAY#{day}"},
                UpdateExpression="ADD bots :one SET expires_at = :ttl",
                ExpressionAttributeValues={":one": 1, ":ttl": stats_ttl},
            )
            return True

        try:
            self.table.update_item(
                Key={"PK": pk, "SK": "META"},
                UpdateExpression="ADD click_count :one SET last_clicked_at = :now",
                ConditionExpression="attribute_exists(PK)",
                ExpressionAttributeValues={":one": 1, ":now": now.isoformat()},
            )
        except ClientError as exc:
            if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
                return False
            raise

        is_unique = self._mark_unique(pk, day, visitor, now)

        names = {"#c": f"c#{country}", "#r": f"r#{referrer}", "#d": f"d#{device}", "#b": f"b#{browser}", "#o": f"o#{os}"}
        self.table.update_item(
            Key={"PK": pk, "SK": f"DAY#{day}"},
            UpdateExpression="ADD clicks :one, uniques :u, #c :one, #r :one, #d :one, #b :one, #o :one "
            "SET expires_at = :ttl",
            ExpressionAttributeNames=names,
            ExpressionAttributeValues={":one": 1, ":u": 1 if is_unique else 0, ":ttl": stats_ttl},
        )

        self.table.put_item(
            Item={
                "PK": pk,
                "SK": f"CLICK#{now.isoformat()}#{secrets.token_hex(3)}",
                "type": "click",
                "ts": now.isoformat(),
                "country": country,
                "city": city,
                "referrer": referrer,
                "device": device,
                "browser": browser,
                "os": os,
                "expires_at": _epoch(now + timedelta(days=click_retention_days)),
            }
        )

        self.bump_global("clicks", now, stats_retention_days)
        return True

    def _mark_unique(self, pk: str, day: str, visitor: str, now: datetime) -> bool:
        try:
            self.table.put_item(
                Item={"PK": pk, "SK": f"UV#{day}#{visitor}", "expires_at": _epoch(now + timedelta(days=2))},
                ConditionExpression="attribute_not_exists(PK)",
            )
            return True
        except ClientError as exc:
            if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
                return False
            raise

    def bump_global(self, counter: str, now: datetime, stats_retention_days: int = 400, by: int = 1) -> None:
        self.table.update_item(
            Key={"PK": GLOBAL_PK, "SK": f"DAY#{_day(now)}"},
            UpdateExpression="ADD #k :n SET expires_at = :ttl",
            ExpressionAttributeNames={"#k": counter},
            ExpressionAttributeValues={":n": by, ":ttl": _epoch(now + timedelta(days=stats_retention_days))},
        )

    def bump_totals(self, counter: str, by: int = 1) -> None:
        self.table.update_item(
            Key={"PK": GLOBAL_PK, "SK": "TOTALS"},
            UpdateExpression="ADD #k :n",
            ExpressionAttributeNames={"#k": counter},
            ExpressionAttributeValues={":n": by},
        )

    def hit_rate_limit(self, subject: str, window: str, limit: int, expires_at: int) -> bool:
        """Atomically count one request in a fixed window. Returns True if it was allowed.

        The condition and the increment run as one atomic operation in
        DynamoDB, so concurrent Lambdas cannot both slip past the limit.
        """
        try:
            self.table.update_item(
                Key={"PK": f"RATE#{subject}", "SK": window},
                UpdateExpression="ADD hits :one SET expires_at = :ttl",
                ConditionExpression="attribute_not_exists(hits) OR hits < :limit",
                ExpressionAttributeValues={":one": 1, ":limit": limit, ":ttl": expires_at},
            )
            return True
        except ClientError as exc:
            if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
                return False
            raise

    # ------------------------------------------------------------------- read

    def _query_days(self, pk: str, days: list[str]) -> dict[str, dict]:
        resp_items: list[dict] = []
        kwargs = {
            "KeyConditionExpression": Key("PK").eq(pk) & Key("SK").between(f"DAY#{days[0]}", f"DAY#{days[-1]}"),
        }
        while True:
            resp = self.table.query(**kwargs)
            resp_items.extend(resp.get("Items", []))
            if "LastEvaluatedKey" not in resp:
                break
            kwargs["ExclusiveStartKey"] = resp["LastEvaluatedKey"]
        return {i["SK"].removeprefix("DAY#"): i for i in resp_items}

    def link_stats(self, code: str, days: int, today: date) -> dict:
        window = _days_back(today, days)
        by_day = self._query_days(link_pk(code), window)

        breakdowns: dict[str, dict[str, int]] = {name: {} for name in DIMENSIONS.values()}
        series = []
        totals = {"clicks": 0, "uniques": 0, "bots": 0}
        for d in window:
            item = by_day.get(d, {})
            clicks = int(item.get("clicks", 0))
            uniques = int(item.get("uniques", 0))
            bots = int(item.get("bots", 0))
            totals["clicks"] += clicks
            totals["uniques"] += uniques
            totals["bots"] += bots
            series.append({"date": d, "clicks": clicks, "uniques": uniques})
            for attr, value in item.items():
                prefix = attr[:2]
                if prefix in DIMENSIONS:
                    bucket = breakdowns[DIMENSIONS[prefix]]
                    bucket[attr[2:]] = bucket.get(attr[2:], 0) + int(value)

        def top(d: dict[str, int], n: int = 10) -> list[dict]:
            return [{"label": k, "count": v} for k, v in sorted(d.items(), key=lambda kv: -kv[1])[:n]]

        return {
            "days": days,
            "totals": totals,
            "timeseries": series,
            **{name: top(values) for name, values in breakdowns.items()},
        }

    def recent_clicks(self, code: str, limit: int = 20) -> list[dict]:
        resp = self.table.query(
            KeyConditionExpression=Key("PK").eq(link_pk(code)) & Key("SK").begins_with("CLICK#"),
            ScanIndexForward=False,
            Limit=limit,
        )
        return [
            {k: v for k, v in clean(i).items() if k not in ("type", "expires_at")}  # type: ignore[union-attr]
            for i in resp.get("Items", [])
        ]

    def global_overview(self, days: int, today: date) -> dict:
        window = _days_back(today, days)
        by_day = self._query_days(GLOBAL_PK, window)
        totals_item = self.table.get_item(Key={"PK": GLOBAL_PK, "SK": "TOTALS"}).get("Item") or {}
        series = []
        window_totals = {"clicks": 0, "links_created": 0, "users_created": 0}
        for d in window:
            item = by_day.get(d, {})
            row = {"date": d}
            for k in window_totals:
                v = int(item.get(k, 0))
                row[k] = v
                window_totals[k] += v
            series.append(row)
        return {
            "days": days,
            "totals": {
                "users": int(from_dynamo(totals_item.get("users", 0))),
                "links": int(from_dynamo(totals_item.get("links", 0))),
            },
            "window": window_totals,
            "timeseries": series,
        }


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def window_key(now: datetime) -> str:
    return f"DAY#{_day(now)}"


def end_of_window(now: datetime) -> int:
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return _epoch(tomorrow + timedelta(hours=1))


