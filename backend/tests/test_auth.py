from tests.conftest import SERVICE, auth

PW = "correct horse battery"


def register(client, email="carol@example.com", password=PW, name="Carol"):
    return client.post("/v1/auth/register", json={"email": email, "password": password, "name": name}, headers=SERVICE)


def login(client, email="carol@example.com", password=PW, ip="1.1.1.1"):
    return client.post("/v1/auth/login", json={"email": email, "password": password, "ip": ip}, headers=SERVICE)


def google(client, email, account_id="g-1", verified=True):
    return client.post(
        "/v1/auth/sync",
        json={"provider": "google", "provider_account_id": account_id, "email": email, "email_verified": verified, "name": "G"},
        headers=SERVICE,
    )


def test_auth_endpoints_require_service_token(client):
    assert client.post("/v1/auth/register", json={"email": "a@b.co", "password": PW}).status_code == 401
    assert client.post("/v1/auth/login", json={"email": "a@b.co", "password": PW}, headers=auth("anon")).status_code == 403


def test_register_verify_login(client):
    r = register(client)
    assert r.status_code == 201, r.text
    token = r.json()["token"]
    assert token and r.json()["email"] == "carol@example.com"

    # Unverified accounts cannot sign in
    r = login(client)
    assert r.status_code == 403 and r.headers["x-error-code"] == "email_unverified"

    assert client.post("/v1/auth/verify-email", json={"token": token}, headers=SERVICE).status_code == 200
    # Tokens are single-use
    assert client.post("/v1/auth/verify-email", json={"token": token}, headers=SERVICE).status_code == 400

    r = login(client, email="  Carol@Example.com ")
    assert r.status_code == 200, r.text
    user = r.json()
    assert user["email"] == "carol@example.com" and user["role"] == "user"
    # The returned id works as a normal user session
    assert client.get("/v1/me", headers=auth("user", user["id"])).status_code == 200

    assert login(client, password="wrong password").status_code == 401
    assert login(client, email="nobody@example.com").status_code == 401


def test_register_validation_and_duplicates(client):
    assert register(client, email="not-an-email").status_code == 422
    assert register(client, password="short").status_code == 422
    token = register(client).json()["token"]
    # Re-registering an unverified email is allowed (new password, new link)
    r = register(client, password="another long password")
    assert r.status_code == 201 and r.json()["token"] != token
    client.post("/v1/auth/verify-email", json={"token": r.json()["token"]}, headers=SERVICE)
    assert login(client, password="another long password").status_code == 200
    # Verified email: registration is refused
    assert register(client).status_code == 409


def test_admin_email_promoted_on_password_login(client):
    t = register(client, email="boss@example.com").json()["token"]
    client.post("/v1/auth/verify-email", json={"token": t}, headers=SERVICE)
    assert login(client, email="boss@example.com").json()["role"] == "admin"


def test_password_reset_flow_and_no_enumeration(client):
    t = register(client).json()["token"]
    client.post("/v1/auth/verify-email", json={"token": t}, headers=SERVICE)

    unknown = client.post("/v1/auth/password-reset/request", json={"email": "ghost@example.com"}, headers=SERVICE)
    assert unknown.status_code == 200 and unknown.json()["token"] is None

    r = client.post("/v1/auth/password-reset/request", json={"email": "carol@example.com"}, headers=SERVICE)
    reset = r.json()["token"]
    assert reset
    # A verification token cannot be used as a reset token (and vice versa)
    assert client.post("/v1/auth/verify-email", json={"token": reset}, headers=SERVICE).status_code == 400

    bad = client.post("/v1/auth/password-reset/confirm", json={"token": reset, "password": "x"}, headers=SERVICE)
    assert bad.status_code == 422
    ok = client.post("/v1/auth/password-reset/confirm", json={"token": reset, "password": "brand new password"}, headers=SERVICE)
    assert ok.status_code == 200
    assert login(client).status_code == 401
    assert login(client, password="brand new password").status_code == 200
    again = client.post("/v1/auth/password-reset/confirm", json={"token": reset, "password": "brand new password 2"}, headers=SERVICE)
    assert again.status_code == 400


def test_login_rate_limit(client):
    t = register(client).json()["token"]
    client.post("/v1/auth/verify-email", json={"token": t}, headers=SERVICE)
    codes = [login(client, password=f"wrong-{i}-password").status_code for i in range(11)]
    assert codes[:10] == [401] * 10 and codes[10] == 429
    assert login(client).status_code == 429  # even the right password, until the window passes


def test_google_links_to_verified_email_account(client):
    t = register(client).json()["token"]
    client.post("/v1/auth/verify-email", json={"token": t}, headers=SERVICE)
    pw_user = login(client).json()
    g_user = google(client, "carol@example.com").json()
    assert g_user["id"] == pw_user["id"]  # same person, one account
    assert login(client).status_code == 200  # password still works


def test_google_login_drops_unverified_password(client):
    """Account pre-hijacking: an attacker registers the victim's email and never verifies it."""
    register(client, email="victim@example.com", password="attacker password")
    victim = google(client, "victim@example.com", account_id="g-victim").json()
    # The attacker's password no longer exists
    assert login(client, email="victim@example.com", password="attacker password").status_code == 401
    # The victim can add their own password through the reset flow
    reset = client.post("/v1/auth/password-reset/request", json={"email": "victim@example.com"}, headers=SERVICE).json()["token"]
    client.post("/v1/auth/password-reset/confirm", json={"token": reset, "password": "victim own password"}, headers=SERVICE)
    assert login(client, email="victim@example.com", password="victim own password").json()["id"] == victim["id"]


def test_unverified_provider_email_does_not_link(client):
    t = register(client).json()["token"]
    client.post("/v1/auth/verify-email", json={"token": t}, headers=SERVICE)
    pw_user = login(client).json()
    other = google(client, "carol@example.com", account_id="g-2", verified=False).json()
    assert other["id"] != pw_user["id"]


def test_register_refused_when_google_account_exists(client):
    google(client, "dana@example.com", account_id="g-dana")
    r = register(client, email="dana@example.com")
    assert r.status_code == 409 and "Forgot password" in r.json()["detail"]
