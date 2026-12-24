"""Email/password credentials, the email → user index, and one-time tokens.

  Item            PK                  SK        Attributes
  --------------  ------------------  --------  -------------------------------------------------
  Email index     EMAIL#<email>       EMAIL     user_id (one user per email, across all providers)
  Credential      CRED#<email>        CRED      user_id, password_hash, verified
  One-time token  TOKEN#<sha256>      TOKEN     kind (verify|reset), user_id, email, expires_at (TTL)

Only a SHA-256 of each token is stored. If the table leaks, outstanding
verification and reset links cannot be used. Tokens are single-use: consuming
one is a conditional delete, so two concurrent clicks cannot both succeed.
"""

import hashlib
import secrets
from datetime import datetime, timedelta
from typing import Literal, Optional

from botocore.exceptions import ClientError

from app.db.dynamo import clean, get_table

TokenKind = Literal["verify", "reset"]


def _conditional_failed(exc: ClientError) -> bool:
    return exc.response["Error"]["Code"] == "ConditionalCheckFailedException"


def _token_key(raw: str) -> dict:
    return {"PK": f"TOKEN#{hashlib.sha256(raw.encode()).hexdigest()}", "SK": "TOKEN"}


class CredentialRepository:
    def __init__(self, table=None):
        self.table = table or get_table()

    # ------------------------------------------------------------ email index
    def user_id_for_email(self, email: str) -> Optional[str]:
        item = self.table.get_item(Key={"PK": f"EMAIL#{email}", "SK": "EMAIL"}, ConsistentRead=True).get("Item")
        return item["user_id"] if item else None

    def claim_email(self, email: str, user_id: str) -> bool:
        """Point an email at a user, unless another user already has it."""
        try:
            self.table.put_item(
                Item={"PK": f"EMAIL#{email}", "SK": "EMAIL", "type": "email", "user_id": user_id},
                ConditionExpression="attribute_not_exists(PK) OR user_id = :u",
                ExpressionAttributeValues={":u": user_id},
            )
            return True
        except ClientError as exc:
            if _conditional_failed(exc):
                return False
            raise

    # ------------------------------------------------------------ passwords
    def get(self, email: str) -> Optional[dict]:
        return clean(self.table.get_item(Key={"PK": f"CRED#{email}", "SK": "CRED"}, ConsistentRead=True).get("Item"))

    def set_password(self, *, email: str, user_id: str, password_hash: str, verified: bool, now: str) -> None:
        self.table.put_item(
            Item={
                "PK": f"CRED#{email}",
                "SK": "CRED",
                "type": "credential",
                "user_id": user_id,
                "password_hash": password_hash,
                "verified": verified,
                "updated_at": now,
            }
        )

    def mark_verified(self, email: str) -> bool:
        try:
            self.table.update_item(
                Key={"PK": f"CRED#{email}", "SK": "CRED"},
                UpdateExpression="SET verified = :t",
                ConditionExpression="attribute_exists(PK)",
                ExpressionAttributeValues={":t": True},
            )
            return True
        except ClientError as exc:
            if _conditional_failed(exc):
                return False
            raise

    def drop_unverified(self, email: str) -> None:
        """Delete a password nobody proved they own (defends against account pre-hijacking).

        Attack: someone registers victim@gmail.com with a password they know,
        never verifies it, and waits. The real owner later signs in with
        Google, and the account is linked by email. Without this step, the
        attacker's password would now open the victim's account.
        """
        try:
            self.table.delete_item(
                Key={"PK": f"CRED#{email}", "SK": "CRED"},
                ConditionExpression="verified = :f",
                ExpressionAttributeValues={":f": False},
            )
        except ClientError as exc:
            if not _conditional_failed(exc):
                raise

    # ------------------------------------------------------------ one-time tokens
    def create_token(self, *, kind: TokenKind, user_id: str, email: str, ttl: timedelta, now: datetime) -> str:
        raw = secrets.token_urlsafe(32)
        self.table.put_item(
            Item={
                **_token_key(raw),
                "type": "token",
                "kind": kind,
                "user_id": user_id,
                "email": email,
                "expires_at": int((now + ttl).timestamp()),
            }
        )
        return raw

    def consume_token(self, *, kind: TokenKind, raw: str, now: datetime) -> Optional[dict]:
        if not raw or len(raw) > 128:
            return None
        try:
            resp = self.table.delete_item(
                Key=_token_key(raw),
                ConditionExpression="kind = :k",
                ExpressionAttributeValues={":k": kind},
                ReturnValues="ALL_OLD",
            )
        except ClientError as exc:
            if _conditional_failed(exc):
                return None  # unknown, already used, or a token of another kind
            raise
        item = clean(resp.get("Attributes"))
        # DynamoDB TTL deletes lazily (up to ~48h late), so check expiry ourselves.
        if not item or item["expires_at"] < int(now.timestamp()):
            return None
        return item
