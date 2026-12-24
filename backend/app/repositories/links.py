from typing import Optional

from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from app.db.dynamo import (
    GSI1,
    GSI2,
    batch_get,
    clean,
    decode_cursor,
    encode_cursor,
    get_table,
    link_pk,
)

ANONYMOUS = "anonymous"


class CodeTaken(Exception):
    pass


def _is_conditional_failure(exc: ClientError) -> bool:
    return exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException"


class LinkRepository:
    def __init__(self, table=None):
        self.table = table or get_table()

    def create(
        self,
        *,
        code: str,
        long_url: str,
        owner_id: str,
        created_at: str,
        title: Optional[str] = None,
    ) -> dict:
        item = {
            "PK": link_pk(code),
            "SK": "META",
            "type": "link",
            "code": code,
            "long_url": long_url,
            "owner_id": owner_id,
            "created_at": created_at,
            "disabled": False,
            "click_count": 0,
            # GSI2: every link, newest first, for the admin panel.
            "GSI2PK": "LINK",
            "GSI2SK": f"{created_at}#{code}",
        }
        if title:
            item["title"] = title
        if owner_id != ANONYMOUS:
            # GSI1 is sparse: anonymous links stay out of it.
            item["GSI1PK"] = f"OWNER#{owner_id}"
            item["GSI1SK"] = f"{created_at}#{code}"
        try:
            # The condition makes "is this code free?" and "claim it" a single atomic step.
            self.table.put_item(Item=item, ConditionExpression="attribute_not_exists(PK)")
        except ClientError as exc:
            if _is_conditional_failure(exc):
                raise CodeTaken(code) from exc
            raise
        return clean(item)  # type: ignore[return-value]

    def get(self, code: str, consistent: bool = False) -> Optional[dict]:
        resp = self.table.get_item(
            Key={"PK": link_pk(code), "SK": "META"}, ConsistentRead=consistent
        )
        return clean(resp.get("Item"))

    def resolve(self, code: str) -> Optional[dict]:
        """The hot path of the service, so it starts with the cheaper eventually consistent read.

        If that misses, retry once with a strongly consistent read. That covers
        a link created a few milliseconds ago (read-your-writes) and only costs
        extra on a miss.
        """
        return self.get(code) or self.get(code, consistent=True)

    def _query_index(
        self, index: str, pk_attr: str, pk_value: str, limit: int, cursor: Optional[str]
    ) -> tuple[list[dict], Optional[str]]:
        kwargs = {
            "IndexName": index,
            "KeyConditionExpression": Key(pk_attr).eq(pk_value),
            "ScanIndexForward": False,
            "Limit": limit,
        }
        start = decode_cursor(cursor)
        # The partition in a cursor must match the one queried, so a crafted
        # cursor cannot be used to page through another user's links.
        if start and start.get(pk_attr) == pk_value:
            kwargs["ExclusiveStartKey"] = start
        resp = self.table.query(**kwargs)
        keys = [{"PK": i["PK"], "SK": i["SK"]} for i in resp.get("Items", [])]
        items = {i["code"]: clean(i) for i in batch_get(keys)} if keys else {}
        # BatchGetItem does not keep order, so sort again by the index order.
        ordered = [items[k["PK"].removeprefix("LINK#")] for k in keys if k["PK"].removeprefix("LINK#") in items]
        return ordered, encode_cursor(resp.get("LastEvaluatedKey"))

    def list_by_owner(
        self, owner_id: str, limit: int = 25, cursor: Optional[str] = None
    ) -> tuple[list[dict], Optional[str]]:
        return self._query_index(GSI1, "GSI1PK", f"OWNER#{owner_id}", limit, cursor)

    def list_all(self, limit: int = 25, cursor: Optional[str] = None) -> tuple[list[dict], Optional[str]]:
        return self._query_index(GSI2, "GSI2PK", "LINK", limit, cursor)

    def update(
        self, code: str, *, disabled: Optional[bool] = None, title: Optional[str] = None
    ) -> Optional[dict]:
        sets, names, values = [], {}, {}
        if disabled is not None:
            sets.append("#d = :d")
            names["#d"] = "disabled"
            values[":d"] = disabled
        if title is not None:
            sets.append("#t = :t")
            names["#t"] = "title"
            values[":t"] = title
        if not sets:
            return self.get(code, consistent=True)
        try:
            resp = self.table.update_item(
                Key={"PK": link_pk(code), "SK": "META"},
                UpdateExpression="SET " + ", ".join(sets),
                ConditionExpression="attribute_exists(PK)",
                ExpressionAttributeNames=names,
                ExpressionAttributeValues=values,
                ReturnValues="ALL_NEW",
            )
        except ClientError as exc:
            if _is_conditional_failure(exc):
                return None
            raise
        return clean(resp["Attributes"])

    def delete(self, code: str) -> bool:
        """Delete the link item. Its stats and click events expire through TTL."""
        try:
            self.table.delete_item(
                Key={"PK": link_pk(code), "SK": "META"},
                ConditionExpression="attribute_exists(PK)",
            )
        except ClientError as exc:
            if _is_conditional_failure(exc):
                return False
            raise
        return True
