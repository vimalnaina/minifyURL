import uuid
from typing import Optional

from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from app.db.dynamo import (
    GSI2,
    account_pk,
    batch_get,
    clean,
    decode_cursor,
    encode_cursor,
    get_table,
    user_pk,
)

ROLES = ("user", "admin")
STATUSES = ("active", "banned")


class UserRepository:
    def __init__(self, table=None):
        self.table = table or get_table()

    def get(self, user_id: str) -> Optional[dict]:
        resp = self.table.get_item(Key={"PK": user_pk(user_id), "SK": "PROFILE"})
        return clean(resp.get("Item"))

    def upsert_from_oauth(
        self,
        *,
        provider: str,
        provider_account_id: str,
        email: Optional[str],
        name: Optional[str],
        image: Optional[str],
        now: str,
        admin_emails: set[str],
    ) -> tuple[dict, bool]:
        """Find or create the user behind an OAuth account. Returns (user, created).

        Identity is keyed on (provider, provider account id), not email. Merging
        accounts by email would let anyone who controls an unverified email on
        some provider take over an existing account.
        """
        email_l = (email or "").strip().lower() or None
        should_be_admin = bool(email_l and email_l in admin_emails)

        acct_key = {"PK": account_pk(provider, provider_account_id), "SK": "ACCOUNT"}
        acct = self.table.get_item(Key=acct_key, ConsistentRead=True).get("Item")

        if acct is None:
            new_id = uuid.uuid4().hex
            try:
                # Claim the account mapping first. If two first logins race, only one wins.
                self.table.put_item(
                    Item={**acct_key, "type": "account", "user_id": new_id, "created_at": now},
                    ConditionExpression="attribute_not_exists(PK)",
                )
                user_id = new_id
            except ClientError as exc:
                if exc.response["Error"]["Code"] != "ConditionalCheckFailedException":
                    raise
                acct = self.table.get_item(Key=acct_key, ConsistentRead=True)["Item"]
                user_id = acct["user_id"]
        else:
            user_id = acct["user_id"]

        existing = self.get(user_id)
        if existing is None:
            item = {
                "PK": user_pk(user_id),
                "SK": "PROFILE",
                "type": "user",
                "id": user_id,
                "email": email_l,
                "name": name,
                "image": image,
                "provider": provider,
                "role": "admin" if should_be_admin else "user",
                "status": "active",
                "created_at": now,
                "last_login_at": now,
                "GSI2PK": "USER",
                "GSI2SK": f"{now}#{user_id}",
            }
            self.table.put_item(Item={k: v for k, v in item.items() if v is not None})
            return clean(item), True  # type: ignore[return-value]

        sets = ["last_login_at = :now", "#n = :name", "image = :image", "email = :email"]
        values = {":now": now, ":name": name, ":image": image, ":email": email_l}
        if should_be_admin and existing.get("role") != "admin":
            sets.append("#r = :admin")
            values[":admin"] = "admin"
        resp = self.table.update_item(
            Key={"PK": user_pk(user_id), "SK": "PROFILE"},
            UpdateExpression="SET " + ", ".join(sets),
            ExpressionAttributeNames={"#n": "name", **({"#r": "role"} if ":admin" in values else {})},
            ExpressionAttributeValues=values,
            ReturnValues="ALL_NEW",
        )
        return clean(resp["Attributes"]), False  # type: ignore[return-value]

    def list(self, limit: int = 25, cursor: Optional[str] = None) -> tuple[list[dict], Optional[str]]:
        kwargs = {
            "IndexName": GSI2,
            "KeyConditionExpression": Key("GSI2PK").eq("USER"),
            "ScanIndexForward": False,
            "Limit": limit,
        }
        start = decode_cursor(cursor)
        if start and start.get("GSI2PK") == "USER":
            kwargs["ExclusiveStartKey"] = start
        resp = self.table.query(**kwargs)
        keys = [{"PK": i["PK"], "SK": i["SK"]} for i in resp.get("Items", [])]
        by_id = {i["id"]: clean(i) for i in batch_get(keys)} if keys else {}
        ordered = [by_id[k["PK"].removeprefix("USER#")] for k in keys if k["PK"].removeprefix("USER#") in by_id]
        return ordered, encode_cursor(resp.get("LastEvaluatedKey"))

    def update(
        self, user_id: str, *, role: Optional[str] = None, status: Optional[str] = None
    ) -> Optional[dict]:
        sets, names, values = [], {}, {}
        if role is not None:
            sets.append("#r = :r")
            names["#r"] = "role"
            values[":r"] = role
        if status is not None:
            sets.append("#s = :s")
            names["#s"] = "status"
            values[":s"] = status
        if not sets:
            return self.get(user_id)
        try:
            resp = self.table.update_item(
                Key={"PK": user_pk(user_id), "SK": "PROFILE"},
                UpdateExpression="SET " + ", ".join(sets),
                ConditionExpression="attribute_exists(PK)",
                ExpressionAttributeNames=names,
                ExpressionAttributeValues=values,
                ReturnValues="ALL_NEW",
            )
        except ClientError as exc:
            if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
                return None
            raise
        return clean(resp["Attributes"])
