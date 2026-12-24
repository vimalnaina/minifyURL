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

    def create(
        self,
        *,
        email: Optional[str],
        name: Optional[str],
        image: Optional[str],
        provider: str,
        now: str,
        role: str = "user",
        user_id: Optional[str] = None,
    ) -> dict:
        user_id = user_id or uuid.uuid4().hex
        item = {
            "PK": user_pk(user_id),
            "SK": "PROFILE",
            "type": "user",
            "id": user_id,
            "email": email,
            "name": name,
            "image": image,
            "provider": provider,
            "role": role,
            "status": "active",
            "created_at": now,
            "last_login_at": now,
            "GSI2PK": "USER",
            "GSI2SK": f"{now}#{user_id}",
        }
        self.table.put_item(Item={k: v for k, v in item.items() if v is not None})
        return clean(item)  # type: ignore[return-value]

    def touch_login(self, user: dict, *, now: str, admin_emails: set[str], **profile: Optional[str]) -> dict:
        """Record a sign-in, refresh profile fields, and promote to admin if the email is listed."""
        sets = ["#ll = :now"]
        names: dict[str, str] = {"#ll": "last_login_at"}
        values: dict[str, object] = {":now": now}
        for i, (field, value) in enumerate(profile.items()):
            if value is not None:
                sets.append(f"#f{i} = :v{i}")
                names[f"#f{i}"] = field
                values[f":v{i}"] = value
        email = (profile.get("email") or user.get("email") or "").lower()
        if email and email in admin_emails and user.get("role") != "admin":
            sets.append("#r = :admin")
            names["#r"] = "role"
            values[":admin"] = "admin"
        resp = self.table.update_item(
            Key={"PK": user_pk(user["id"]), "SK": "PROFILE"},
            UpdateExpression="SET " + ", ".join(sets),
            ExpressionAttributeNames=names,
            ExpressionAttributeValues=values,
            ReturnValues="ALL_NEW",
        )
        return clean(resp["Attributes"])  # type: ignore[return-value]

    def upsert_from_oauth(
        self,
        *,
        provider: str,
        provider_account_id: str,
        email: Optional[str],
        email_verified: bool,
        name: Optional[str],
        image: Optional[str],
        now: str,
        admin_emails: set[str],
    ) -> tuple[dict, bool]:
        """Find or create the user behind an OAuth account. Returns (user, created).

        Identity is keyed on (provider, provider account id). An OAuth login is
        linked to an existing account with the same email ONLY when the
        provider says it verified that email. Otherwise anyone controlling an
        unverified address at some provider could take over the account.
        """
        from app.repositories.credentials import CredentialRepository  # avoid an import cycle

        creds = CredentialRepository(self.table)
        email_l = (email or "").strip().lower() or None

        acct_key = {"PK": account_pk(provider, provider_account_id), "SK": "ACCOUNT"}
        acct = self.table.get_item(Key=acct_key, ConsistentRead=True).get("Item")

        if acct is None:
            linked_id = creds.user_id_for_email(email_l) if (email_l and email_verified) else None
            candidate = linked_id or uuid.uuid4().hex
            try:
                # Claim the account mapping first. If two first logins race, only one wins.
                self.table.put_item(
                    Item={**acct_key, "type": "account", "user_id": candidate, "created_at": now},
                    ConditionExpression="attribute_not_exists(PK)",
                )
                user_id = candidate
                if linked_id:
                    creds.drop_unverified(email_l)  # type: ignore[arg-type]
            except ClientError as exc:
                if exc.response["Error"]["Code"] != "ConditionalCheckFailedException":
                    raise
                user_id = self.table.get_item(Key=acct_key, ConsistentRead=True)["Item"]["user_id"]
        else:
            user_id = acct["user_id"]

        if email_l and email_verified:
            creds.claim_email(email_l, user_id)  # also backfills users created before the email index existed

        existing = self.get(user_id)
        if existing is None:
            role = "admin" if (email_l and email_verified and email_l in admin_emails) else "user"
            user = self.create(
                user_id=user_id, email=email_l, name=name, image=image, provider=provider, now=now, role=role
            )
            return user, True

        verified_admins = admin_emails if email_verified else set()
        return self.touch_login(existing, now=now, admin_emails=verified_admins, name=name, image=image), False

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
