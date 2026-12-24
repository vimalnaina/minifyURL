import pytest

from app.services.urls import InvalidUrl, normalize_url
from tests.conftest import SERVICE, auth, sign_in


# ----------------------------------------------------------------- unit
@pytest.mark.parametrize(
    "url",
    ["https://example.photography/path", "http://bücher.de", "https://a.b.example.com:8443/x?y=1#z"],
)
def test_normalize_accepts_valid(url):
    assert normalize_url(url).startswith(("http://", "https://"))


@pytest.mark.parametrize(
    "url",
    [
        "ftp://example.com",
        "javascript:alert(1)",
        "http://localhost:3000",
        "http://127.0.0.1/admin",
        "http://10.0.0.5",
        "https://user:pw@example.com",
        "https://minify.test/abc",
        "https://example.com:99999",
        "not a url",
    ],
)
def test_normalize_rejects_invalid(url):
    with pytest.raises(InvalidUrl):
        normalize_url(url, short_domain="minify.test")


# ----------------------------------------------------------------- auth
def test_requires_token(client):
    assert client.post("/v1/links", json={"long_url": "https://example.com"}).status_code == 401
    assert client.get("/v1/resolve/abcdefg").status_code == 401


def test_rejects_forged_token(client):
    import jwt

    bad = jwt.encode({"typ": "service", "sub": "x", "iat": 0, "exp": 9999999999}, "wrong-secret-wrong-secret-wrong-secret", algorithm="HS256")
    assert client.get("/v1/resolve/abcdefg", headers={"Authorization": f"Bearer {bad}"}).status_code == 401


def test_anon_cannot_call_service_endpoints(client):
    assert client.get("/v1/resolve/abcdefg", headers=auth("anon")).status_code == 403


# ----------------------------------------------------------------- links
def test_anonymous_create_resolve_and_rate_limit(client):
    h = auth("anon", ip="1.2.3.4")
    r = client.post("/v1/links", json={"long_url": "https://example.com/a"}, headers=h)
    assert r.status_code == 201, r.text
    link = r.json()
    assert link["owner_id"] == "anonymous" and len(link["code"]) == 7

    r = client.get(f"/v1/resolve/{link['code']}", headers=SERVICE)
    assert r.json()["long_url"] == "https://example.com/a"

    # ANON_DAILY_LIMIT=3 in tests
    for _ in range(2):
        assert client.post("/v1/links", json={"long_url": "https://example.com"}, headers=h).status_code == 201
    r = client.post("/v1/links", json={"long_url": "https://example.com"}, headers=h)
    assert r.status_code == 429
    # A different IP has its own bucket.
    assert client.post("/v1/links", json={"long_url": "https://example.com"}, headers=auth("anon", ip="5.6.7.8")).status_code == 201


def test_anon_cannot_use_alias(client):
    r = client.post("/v1/links", json={"long_url": "https://example.com", "custom_alias": "mine"}, headers=auth("anon", ip="1.1.1.1"))
    assert r.status_code == 403


def test_user_links_alias_ownership_and_delete(client):
    alice = sign_in(client, "alice@example.com", "1")
    bob = sign_in(client, "bob@example.com", "2")

    r = client.post("/v1/links", json={"long_url": "https://example.com", "custom_alias": "my-link", "title": "Mine"}, headers=alice)
    assert r.status_code == 201, r.text
    assert client.post("/v1/links", json={"long_url": "https://x.com", "custom_alias": "my-link"}, headers=bob).status_code == 409
    assert client.post("/v1/links", json={"long_url": "https://x.com", "custom_alias": "dashboard"}, headers=bob).status_code == 422

    client.post("/v1/links", json={"long_url": "https://example.org"}, headers=alice)
    r = client.get("/v1/links", headers=alice)
    assert [i["long_url"] for i in r.json()["items"]] == ["https://example.org/", "https://example.com/"]
    assert client.get("/v1/links", headers=bob).json()["items"] == []

    # Bob can neither see nor delete Alice's link.
    assert client.get("/v1/links/my-link/stats", headers=bob).status_code == 404
    assert client.delete("/v1/links/my-link", headers=bob).status_code == 404

    # Disable -> resolve returns 410.
    assert client.patch("/v1/links/my-link", json={"disabled": True}, headers=alice).json()["disabled"] is True
    assert client.get("/v1/resolve/my-link", headers=SERVICE).status_code == 410

    assert client.delete("/v1/links/my-link", headers=alice).status_code == 204
    assert client.get("/v1/resolve/my-link", headers=SERVICE).status_code == 404


def test_pagination(client):
    alice = sign_in(client, "alice@example.com", "1")
    for i in range(5):
        client.post("/v1/links", json={"long_url": f"https://example.com/{i}"}, headers=alice)
    page1 = client.get("/v1/links?limit=2", headers=alice).json()
    page2 = client.get(f"/v1/links?limit=2&cursor={page1['next_cursor']}", headers=alice).json()
    assert len(page1["items"]) == 2 and len(page2["items"]) == 2
    assert not {i["code"] for i in page1["items"]} & {i["code"] for i in page2["items"]}


# ----------------------------------------------------------------- analytics
def test_click_tracking_and_stats(client):
    alice = sign_in(client, "alice@example.com", "1")
    code = client.post("/v1/links", json={"long_url": "https://example.com"}, headers=alice).json()["code"]

    chrome = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"
    clicks = [
        {"ip": "1.1.1.1", "user_agent": chrome, "country": "US", "referrer": "https://www.twitter.com/x", "device": "desktop", "browser": "Chrome", "os": "Mac OS"},
        {"ip": "1.1.1.1", "user_agent": chrome, "country": "US", "referrer": "https://twitter.com/y", "device": "desktop", "browser": "Chrome", "os": "Mac OS"},
        {"ip": "2.2.2.2", "user_agent": "Mozilla/5.0 (iPhone) Safari", "country": "IN", "device": "mobile", "browser": "Mobile Safari", "os": "iOS"},
        {"ip": "3.3.3.3", "user_agent": "Slackbot-LinkExpanding 1.0", "country": "US"},
    ]
    for c in clicks:
        assert client.post("/v1/clicks", json={"code": code, **c}, headers=SERVICE).status_code == 202

    s = client.get(f"/v1/links/{code}/stats?days=7", headers=alice).json()
    assert s["totals"] == {"clicks": 3, "uniques": 2, "bots": 1}
    assert s["link"]["click_count"] == 3
    assert {"label": "US", "count": 2} in s["countries"]
    assert s["referrers"][0] == {"label": "twitter.com", "count": 2}
    assert {"label": "direct", "count": 1} in s["referrers"]
    assert {"label": "mobile", "count": 1} in s["devices"]
    assert len(s["timeseries"]) == 7 and s["timeseries"][-1]["clicks"] == 3
    assert len(s["recent_clicks"]) == 3


def test_click_on_deleted_link_is_ignored(client):
    alice = sign_in(client, "alice@example.com", "1")
    code = client.post("/v1/links", json={"long_url": "https://example.com"}, headers=alice).json()["code"]
    client.delete(f"/v1/links/{code}", headers=alice)
    r = client.post("/v1/clicks", json={"code": code, "user_agent": "Mozilla/5.0 Chrome"}, headers=SERVICE)
    assert r.status_code == 404


# ----------------------------------------------------------------- admin
def test_admin_bootstrap_and_moderation(client):
    boss = sign_in(client, "Boss@Example.com", "99")  # matches ADMIN_EMAILS case-insensitively
    alice = sign_in(client, "alice@example.com", "1")

    assert client.get("/v1/admin/overview", headers=alice).status_code == 403
    ov = client.get("/v1/admin/overview?days=7", headers=boss).json()
    assert ov["totals"]["users"] == 2

    code = client.post("/v1/links", json={"long_url": "https://example.com"}, headers=alice).json()["code"]
    assert client.get(f"/v1/admin/links?code={code}", headers=boss).json()["items"][0]["code"] == code
    assert len(client.get("/v1/admin/links", headers=boss).json()["items"]) == 1
    # Admin can moderate any link through the regular link endpoints.
    assert client.patch(f"/v1/links/{code}", json={"disabled": True}, headers=boss).status_code == 200

    users = client.get("/v1/admin/users", headers=boss).json()["items"]
    alice_id = next(u["id"] for u in users if u["email"] == "alice@example.com")
    assert client.patch(f"/v1/admin/users/{alice_id}", json={"status": "banned"}, headers=boss).json()["status"] == "banned"
    # Ban applies immediately, even with a still-valid token.
    assert client.get("/v1/links", headers=alice).status_code == 403

    boss_id = next(u["id"] for u in users if u["email"] == "boss@example.com")
    assert client.patch(f"/v1/admin/users/{boss_id}", json={"role": "user"}, headers=boss).status_code == 400


def test_sync_is_idempotent(client):
    h1 = sign_in(client, "alice@example.com", "1")
    h2 = sign_in(client, "alice@example.com", "1")
    assert client.get("/v1/me", headers=h1).json()["id"] == client.get("/v1/me", headers=h2).json()["id"]
