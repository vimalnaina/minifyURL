# MinifyURL: system design notes

This document records what was wrong with the first version, what replaced it, and why. Each decision lists the alternatives that were considered.

---

## 1. Flaws in the original version

### Correctness bugs
| # | Where | Problem |
|---|---|---|
| 1 | `services/urls.py` | **Short codes came from bcrypt.** bcrypt is deliberately slow (~250 ms of CPU per call, paid for in Lambda), and its output is salted and random, so it added cost without making codes deterministic. The code took the last 8 base62 digits, and nothing checked for collisions: there was no unique index on `short_url`. A collision would silently point two links at whichever document `find_one` returned first. |
| 2 | `repositories/urls.py` | **Create took two writes and was not atomic.** It inserted with `short_url=""` and then updated by `long_url`. A crash between the writes left an orphan. Two concurrent requests for the same URL created two documents, and the update could modify the wrong one. |
| 3 | `repositories/urls.py` | **Global dedup by `long_url`.** Everyone who shortened the same URL shared one link. That is fine for anonymous use, but it makes per-user analytics impossible. |
| 4 | Mongo model | **No indexes** on `short_url` or `long_url`. Every redirect and every create was a full collection scan. Also `Settings.collection_name` is not a Beanie option (Beanie expects `name`), so the collection was silently named `Urls`. |
| 5 | `GET /{query}` | Returned `200 null` for unknown codes instead of 404. |
| 6 | `[id]/page.tsx` | The redirect called `res.json()` without checking the status, so any backend error became a 500 page. It used a 307 temporary redirect, had no caching, and left a `console.log` in production. |
| 7 | Frontend forms | The hero form and the floating shortener each held a separate copy of localStorage, and whichever saved last overwrote the other's links. Reading localStorage during the initial render caused hydration mismatches. "Copied" never appeared, because the code mutated state (`item.copied = true`) instead of setting it. The floating widget's close button had no lasting effect: the next scroll event showed it again. |
| 8 | Frontend → API | The form sent `FormData` to an endpoint expecting JSON. It worked only because axios silently converts FormData when the content type is JSON. |
| 9 | `requirements.txt` | Encoded as UTF-16 with CRLF line endings. It pinned Windows-only and dev-only packages (`win32_setctime`, `watchfiles`, `fastapi-cli`, `rich`) into the Lambda image. Python 3.9 on Lambda is past end of support. |
| 10 | Settings | `database_url` was a `ClassVar` read straight from `os.getenv`, which bypasses validation. `validate_assignment: True` was a type annotation, not an assignment, so it did nothing. `environments[app_env]` raised `KeyError` before its own `if not config` check could run. |

### Security
- **Next.js 15.1.7** was affected by CVE-2025-29927 (middleware authorization bypass) and the December 2025 React Server Components RCE. It is now upgraded to 15.5.x.
- **Credentials logged:** `logger.info(f"database_url = {settings.database_url}")` wrote the Mongo URI, including its password, to the logs.
- **Rate limiting lived in the client:** a localStorage counter that anyone could clear. It was also off by one (`> 5` allowed 6).
- **The URL check was a regex.** It rejected valid URLs (TLDs longer than 6 characters, IDN domains) and accepted `ftp://`. It did not block `user:pass@host` phishing URLs, private IPs, or links back to the shortener itself (redirect loops).
- `CORS allow_origins=["*"]` on a public API that anyone could script against.

### System design
- **Redirect path:** Vercel render → Lambda cold start → Mongo Atlas (likely in another region) → JSON → redirect. The hottest path was the slowest one, with no cache.
- **Lambda with a connection-pooled driver:** each concurrent Lambda opens its own Mongo pool. A traffic burst can exhaust Atlas M0's 500-connection limit.
- **No analytics**, although the page metadata promised "trackable" links. Login and Sign-up buttons did nothing. No tests, no infrastructure as code, no README.

---

## 2. The new architecture

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant V as Vercel (Next.js)
    participant C as Vercel Data Cache
    participant A as API Gateway + Lambda (FastAPI)
    participant D as DynamoDB

    B->>V: GET /aB3xY9k
    V->>C: resolve("aB3xY9k")
    alt cache miss (first click / every 5 min)
        C->>A: GET /v1/resolve/aB3xY9k  (service JWT)
        A->>D: GetItem LINK#aB3xY9k
        D-->>A: long_url
        A-->>C: { long_url }
    end
    C-->>V: long_url
    V-->>B: 302 Location: long_url
    Note over V: after(): the response is already sent
    V->>A: POST /v1/clicks {country, referrer, device, ...}
    A->>D: 5 small writes (counters, event, unique marker)
```

### 2.1 Backend-for-frontend auth
The browser talks only to Next.js. Server components, server actions and the redirect route call the backend from Vercel, each request carrying a 2-minute HS256 JWT signed with a secret that only Vercel and the Lambda know.

| Token `typ` | Used for | Extra claims |
|---|---|---|
| `service` | resolve, record click, sync user at login | — |
| `user` | dashboard, link management, admin | `sub` = user id |
| `anon` | anonymous link creation | `ip`, used for rate limiting |

Why this design:
- **No CORS.** The backend URL is never exposed to the browser.
- **The backend can trust the client IP**, because it is inside a signed token. A header could be forged.
- **NextAuth's session cookie stays on Vercel.** NextAuth v5 encrypts its JWT as a JWE, which another service cannot easily read.
- **Role and ban status are read from DynamoDB on every request**, not from the token. A demotion or ban applies immediately. Next.js refreshes the role in its cookie every 5 minutes, so the UI catches up as well.

Alternatives considered:
- Expose the API to the browser with the NextAuth token: needs CORS, and the API must decrypt JWEs.
- API Gateway JWT authorizer: needs an OIDC issuer.
- Cognito: more infrastructure and a vendor-specific login UI.

NextAuth uses **JWT sessions with no database adapter**: the backend stores the users. On sign-in, `POST /v1/auth/sync` upserts the user, keyed by (provider, provider account id), not by email, because merging accounts by email allows account takeover. The response carries the role and ban status, and a banned user is refused at sign-in.

Middleware guards `/dashboard` and `/admin` as a first, cheap check. Pages check again (`requireAdmin()`), and the backend checks a third time. Middleware alone is never the security boundary, as CVE-2025-29927 showed.

### 2.1b Email/password sign-in
Google sign-in sits alongside email/password. The password-specific decisions:

| Concern | Decision |
|---|---|
| Hashing | `scrypt` (N=2¹⁵, r=8, p=3, ~32 MiB per hash) from Python's standard library, so there is no native wheel to build for Lambda. A slow hash is right for passwords and wrong for short codes. Parameters are stored with each hash so they can be raised later. |
| Timing | An unknown email still runs one dummy hash, so response time does not reveal which emails are registered. |
| Tokens | Verification and reset tokens are 32 random bytes. Only their SHA-256 is stored, so a table leak cannot use outstanding links. They are single-use (conditional delete) and expire after 24 h (verify) or 1 h (reset), checked in code because DynamoDB TTL deletes late. |
| Enumeration | "Forgot password" and "resend verification" always show the same message. Sign-up does say "email already registered"; most products accept that trade for usability. |
| Brute force | Login attempts are limited per email (10 per 15 min) and per IP (50 per 15 min), with the same atomic DynamoDB counter used for link creation. |
| Unverified accounts | They cannot sign in. Re-registering an unverified email replaces the password, because nobody has proven they own it. |
| Linking Google ↔ password | An `EMAIL#<email>` item maps each email to one user. Google links to an existing account only if Google reports the email as verified. When it links, it **deletes any unverified password**, which defeats *account pre-hijacking* (an attacker registers your email first and waits for you to use Google). A Google-only user can add a password through "Forgot password". |
| Reset poisoning | Email links are built from `APP_URL`, never the request's `Host` header, which an attacker could forge so that your reset token goes to their site. |
| Email sending | The backend returns a token; the Next.js server builds the link and sends it with MailCraft. The email API key lives only on Vercel, and changing a template needs no Lambda redeploy. |
| Link scanners | Reset tokens are consumed when the form is submitted, not when the page loads, because some corporate email scanners open every link and would otherwise burn the token. |

### 2.2 Data: DynamoDB, single table
The access patterns are a small, fixed set of key lookups, which fits a key-value store, and DynamoDB on-demand costs nothing when idle. The full key layout is in `backend/app/db/dynamo.py`:

| Access pattern | How |
|---|---|
| Resolve a code | `GetItem PK=LINK#code SK=META` |
| A user's links, newest first | Query `GSI1 PK=OWNER#user` |
| All links / all users (admin) | Query `GSI2 PK=LINK` / `USER` |
| Stats for N days | Query `PK=LINK#code SK BETWEEN DAY#a AND DAY#b` |
| Latest clicks | Query `PK=LINK#code SK begins_with CLICK#`, descending |

Details worth noticing:
- **KEYS_ONLY GSIs.** Every click updates `click_count` on the link item. That attribute is not projected into either index, so the update costs no index writes. Listing pages pay a cheap `BatchGetItem` instead: reads are about 5× cheaper than writes, and listing is far rarer than clicking.
- **Uniqueness without a separate check.** `PutItem` with `attribute_not_exists(PK)` checks that the code is free and claims it in one atomic step.
- **TTL as free garbage collection.** Raw click events, unique-visitor markers and rate-limit counters carry `expires_at`, and DynamoDB deletes them for free.
- **Read-your-writes on resolve.** The first read is eventually consistent (half the price). On a miss, one strongly consistent read covers a link created milliseconds earlier.

Mongo Atlas M0 was the alternative. It is free, but it is a separate account outside AWS, it has the connection-pool problem described above, and Terraform would need a second provider.

### 2.3 Short codes
7 random base62 characters give 62⁷ ≈ 3.5 × 10¹² codes, and a collision triggers a retry. With N links stored, the chance that one insert collides is N / 62⁷: about 1 in 350,000 at 10M links.

| Option | Pros | Cons |
|---|---|---|
| Hash and truncate | Deterministic | Still collides, so still needs a collision check |
| Counter → base62 | Never collides, shortest codes | Needs a coordinated counter (a hot key or a ticket server); codes are enumerable |
| Pre-generated key service | Fast and collision-free | One more service to run |
| **Random + conditional put** | Stateless, unguessable | Rare retries |

### 2.4 The redirect path
1. **Reject junk early.** A regex rejects malformed codes (bots probing `/wp-admin`) before any network call.
2. **Cache the read.** `unstable_cache` with tag `link:<code>` and a 5-minute TTL. Popular links never reach AWS. Edit, disable and delete call `revalidateTag()`, so moderation applies immediately even though the TTL is 5 minutes.
3. **302, not 301.** Browsers cache a 301 permanently, so later clicks would never reach the server and could not be counted.
4. **Write after the response.** `after()` sends the redirect first and records the click afterwards, on Vercel's `waitUntil`. Analytics add no latency for the visitor. Losing one click when a request fails is an acceptable trade.

### 2.5 Analytics: aggregate at write time
Each click makes about 5 small writes:
1. `ADD click_count` on the link item.
2. `ADD clicks, uniques, c#US, r#twitter.com, d#mobile, …` on one item per link per day.
3. A raw event, kept for 90 days.
4. A put-if-absent unique-visitor marker.
5. A global per-day counter for the admin overview.

A 30-day dashboard then reads about 30 small items, however many clicks the link had. Write-time aggregation is the standard trade: more work per write for cheap, predictable reads.

- **Flat counter attributes** (`c#US`), not nested maps: DynamoDB's `ADD` creates a missing top-level attribute, but cannot create a path inside a map that does not exist.
- **Unique visitors:** HMAC(secret, day | ip | user-agent), then a put-if-absent marker. The raw IP is never stored, and the day in the input means the same person gets a different hash tomorrow. Counting is exact per day; summing across days over-counts, which the UI states.
- **Bots** (Slack, WhatsApp, X link previews, curl) are counted separately. They would otherwise inflate every number the moment a link is pasted into a chat.
- **Geo data** comes from Vercel's free `x-vercel-ip-country` and `x-vercel-ip-city` headers. Device, browser and OS come from Next's built-in `userAgent()`.

### 2.6 Abuse and cost guards
| Layer | Guard |
|---|---|
| Product | 10 links per IP per day anonymously, 200 per user. A DynamoDB conditional `ADD` enforces the limit atomically across concurrent Lambdas. |
| Product | URL validation: http(s) only; no credentials in the URL, no private or loopback addresses, no links to our own domain. |
| API Gateway | Stage throttle of 50 rps steady and 100 burst: the hard ceiling on what a flood can cost. |
| DynamoDB | On-demand max throughput: excess requests are throttled instead of billed. |
| Lambda | No VPC, so no $32/month NAT Gateway. Optional reserved concurrency. |
| Account | AWS Budget email at 80% of actual spend and 100% of forecast. |
| Logs | 14-day retention. CloudWatch keeps logs forever by default. |

---

## 3. Known limits and how this would scale

These are deliberate simplifications. Each is a good next exercise:

1. **Hot partitions.** A viral link sends every click to the same `LINK#code` partition. DynamoDB allows about 1,000 write units per second per partition, which at ~5 writes per click caps one link at roughly 200 clicks per second. Fix: send clicks to **SQS or Kinesis** and have a consumer aggregate them in batches (one counter update per N clicks), or shard the counters (`DAY#2026-12-23#shard3`).
2. **Global counters.** `STATS#GLOBAL` is a single hot item. The same fixes apply.
3. **Redirects at the edge.** Today a cache miss goes Vercel → us-east-1. Moving redirects to Vercel Edge Config, or CloudFront + Lambda@Edge with DynamoDB Global Tables, would give sub-50 ms redirects worldwide.
4. **Unique visitors across days.** Use HyperLogLog sketches (about 12 KB each, ~1% error) to merge uniques across any date range.
5. **Malicious destinations.** Check URLs against the Google Safe Browsing API when they are created and periodically afterwards.
6. **Admin list partitions.** `GSI2PK=LINK` puts every link in one GSI partition. That is fine up to millions of links, but busy write loads would need the key spread across shards.
7. **Secrets.** The JWT secret is a Lambda environment variable and lives in Terraform state. For stricter setups, use SSM Parameter Store SecureString (free tier) and remote encrypted state.
8. **Upgrades.** Next.js 16 renames middleware to `proxy.ts` and makes `'use cache'` stable, replacing `unstable_cache`.
