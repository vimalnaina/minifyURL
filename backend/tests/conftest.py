import os
import time

import boto3
import jwt
import pytest

SECRET = "test-secret-test-secret-test-secret-123"

os.environ.update(
    {
        "APP_ENV": "dev",
        "TABLE_NAME": "minifyurl-test",
        "AWS_REGION": "us-east-1",
        "AWS_DEFAULT_REGION": "us-east-1",
        "AWS_ACCESS_KEY_ID": "testing",
        "AWS_SECRET_ACCESS_KEY": "testing",
        "JWT_SECRET": SECRET,
        "ADMIN_EMAILS": "boss@example.com",
        "SHORT_DOMAIN": "minify.test",
        "ANON_DAILY_LIMIT": "3",
    }
)
os.environ.pop("DYNAMODB_ENDPOINT_URL", None)

from moto import mock_aws  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db.dynamo import get_table  # noqa: E402
from app.db.schema import create_table  # noqa: E402


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    get_settings.cache_clear()
    get_table.cache_clear()
    with mock_aws():
        create_table(boto3.resource("dynamodb", region_name="us-east-1"), "minifyurl-test")
        from app.main import create_app

        yield TestClient(create_app())
    get_table.cache_clear()


def token(typ: str, sub: str = "x", **extra) -> str:
    now = int(time.time())
    payload = {"typ": typ, "sub": sub, "iat": now, "exp": now + 60, "iss": "minifyurl-web", "aud": "minifyurl-api", **extra}
    return jwt.encode(payload, SECRET, algorithm="HS256")


def auth(typ: str, sub: str = "x", **extra) -> dict:
    return {"Authorization": f"Bearer {token(typ, sub, **extra)}"}


SERVICE = auth("service", "web")


def sign_in(client, email: str, account_id: str) -> dict:
    """Simulate the NextAuth sign-in sync and return headers for that user."""
    r = client.post(
        "/v1/auth/sync",
        json={"provider": "google", "provider_account_id": account_id, "email": email, "email_verified": True, "name": email.split("@")[0]},
        headers=SERVICE,
    )
    assert r.status_code == 200, r.text
    return auth("user", r.json()["id"])
