# MinifyURL

A URL shortener with per-link analytics, Google and email/password sign-in, and an admin panel. It is built as a system-design exercise: [docs/DESIGN.md](docs/DESIGN.md) explains each decision and its trade-offs.

```
Browser ──► Vercel (Next.js 15)  ──signed JWT──►  API Gateway ──► Lambda (FastAPI) ──► DynamoDB
            · landing page, dashboard, admin        (HTTP API)      arm64, Python 3.12    on-demand, single table
            · NextAuth (Google, email/password)
            · GET /<code> → 302 redirect
              (cached lookup, click recorded after the response)
```

| Path | What it is |
|---|---|
| `frontend/` | Next.js app on Vercel: UI, NextAuth, server actions, the redirect route `src/app/[code]/route.ts` |
| `backend/` | FastAPI on AWS Lambda (via Mangum), DynamoDB repositories, tests |
| `infra/terraform/` | Everything on AWS: DynamoDB, Lambda, API Gateway, IAM, logs, budget alert |
| `docs/DESIGN.md` | Flaws in the original version, the new architecture, trade-offs |

## Local development

Prerequisites: Python 3.12+, Node 20+, pnpm 9, Docker (for DynamoDB Local).

```bash
# 1. Backend
cd backend
cp .env.example .env                  # set JWT_SECRET and ADMIN_EMAILS
docker compose up -d                  # DynamoDB Local on :8000
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
python -m scripts.create_local_table
uvicorn app.main:app --reload --port 8080   # docs at http://localhost:8080/docs
pytest                                # runs against moto, no Docker needed

# 2. Frontend
cd ../frontend
cp .env.example .env.local            # BACKEND_JWT_SECRET must equal backend JWT_SECRET
npx auth secret                       # writes AUTH_SECRET
pnpm install && pnpm dev              # http://localhost:3000
```

Email/password sign-up works locally without extra setup: with no `MAILCRAFT_API_KEY`, verification and reset links are printed to the Next.js console. For Google, create an OAuth client with redirect URI `http://localhost:3000/api/auth/callback/google` and set `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`. Emails listed in `ADMIN_EMAILS` become admins when they sign in (with a verified email).

## Deploying

### 1. Backend → AWS (Terraform)

```bash
cd backend && ./scripts/build_lambda.sh        # → backend/dist/lambda.zip (arm64 wheels, no Docker needed)

cd ../infra/terraform
cp terraform.tfvars.example terraform.tfvars   # short_domain, admin_emails, budget_alert_email
terraform init
terraform plan
terraform apply

terraform output api_url                       # → BACKEND_API_URL
terraform output -raw backend_jwt_secret       # → BACKEND_JWT_SECRET
```

To redeploy code: rebuild the zip, then `terraform apply`. The zip build is reproducible, so an unchanged build does not trigger a redeploy.

### 2. Frontend → Vercel

In **Vercel → Project → Settings → Environment Variables**:

| Variable | Value |
|---|---|
| `BACKEND_API_URL` | `terraform output api_url` |
| `BACKEND_JWT_SECRET` | `terraform output -raw backend_jwt_secret` |
| `AUTH_SECRET` | `npx auth secret` (or `openssl rand -base64 33`) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google OAuth client, redirect URI `https://<domain>/api/auth/callback/google` |
| `MAILCRAFT_API_KEY` | MailCraft API key (verification and password-reset emails) |
| `MAIL_FROM` | sender address, e.g. `notifications@vimalnaina.com` |
| `APP_URL` | site URL used in email links, e.g. `https://minify-url.vimalnaina.com` |
| `NEXT_PUBLIC_DOMAIN_NAME` | your public domain, e.g. `https://minifyurl.vercel.app` |

Remove the old `NEXT_PUBLIC_API_URL`: the browser no longer talks to the backend. Keep the Vercel function region at `iad1` (Washington, D.C.), next to `us-east-1`. Then redeploy.

## What it costs

No resource has an idle cost: every component bills per request. There is no NAT Gateway, no RDS, no container registry, and no always-on server.

Estimate for **100k redirects/month**, ~2k links, ~50 users, in us-east-1:

| Service | Usage | ≈ Monthly |
|---|---|---|
| Lambda (arm64, 512 MB) | ~140k invocations, ~3.5k GB-s | $0 (always-free tier: 1M requests, 400k GB-s) |
| API Gateway HTTP API | ~140k requests | $0.14 |
| DynamoDB on-demand | ~500k writes, ~100k reads, < 1 GB | $0.33 |
| CloudWatch Logs | ~30 MB, 14-day retention | $0.02 |
| **Total** | | **≈ $0.50** |

At 1M redirects/month expect about $3–5. Cost guards in Terraform:

- API Gateway throttling (50 rps, burst 100)
- a DynamoDB on-demand throughput cap
- log retention
- an optional AWS Budget email alert
- optional Lambda reserved concurrency

Vercel Hobby covers the frontend for non-commercial use.
