# Deployment & DevOps

## Infrastructure

Live since 2026-09-02 (phase D4 done):

```
                          Internet
                              │
              ┌───────────────┴───────────────┐
              ▼                                ▼
   www.kreptonanalytics.com          api.kreptonanalytics.com
              │                                │
              ▼                                ▼
   ┌─────────────────────┐        ┌─────────────────────────┐
   │ Azure Static Web App │        │ Azure Container App      │
   │ (East US 2)           │        │ (North Europe)           │
   │ SPA, free tier        │        │ scale-to-zero, GHCR image│
   └─────────────────────┘        └────────────┬─────────────┘
                                                 ▼
                                   ┌─────────────────────────┐
                                   │ Azure Database for       │
                                   │ PostgreSQL Flexible      │
                                   │ Server (North Europe)    │
                                   └─────────────────────────┘
```

The public site is [https://www.kreptonanalytics.com](https://www.kreptonanalytics.com). The API is [https://api.kreptonanalytics.com](https://api.kreptonanalytics.com). The Static Web App is in East US 2 and serves the built SPA. The API and the database are in North Europe. After a green CI run on `main`, GitHub Actions pushes the API image to GHCR and updates the Container App. Local development is `npm run dev`.

### Environments

| Environment | URL | Branch |
|-------------|-----|--------|
| **Development** | `localhost:5173` (FE), `localhost:3001` (API) | feature branches |
| **CI** | GitHub Actions | push / PR |
| **Production** | `https://www.kreptonanalytics.com` (FE), `https://api.kreptonanalytics.com` (API) | `main` |

### Resources

Resource group `krepton-analytics-rg`. Screenshots from 2026-12-04 are in [README.md](./README.md).

| Resource | Name | Region |
|----------|------|--------|
| Resource group | `krepton-analytics-rg` | North Europe, except the Static Web App |
| PostgreSQL Flexible Server | `krepton-analytics-db` | North Europe |
| Database | `krepton_analytics` | same server |
| Container Apps environment | `krepton-analytics-env` | North Europe |
| Container App | `krepton-analytics-api` | North Europe |
| Static Web App | `krepton-analytics-web` | East US 2 |
| Log Analytics workspace | `workspacekreptonanalyticsrga8fa` | North Europe |
| Managed certificate | `api.kreptonanalytics.com` | on the Container Apps environment |

Postgres is PostgreSQL 16, Burstable `Standard_B1ms`, 32 GB, backup retention 7 days, high availability off. The server admin is `kreptonadmin`. The API connects as `app_write`. Migrations use `DATABASE_MIGRATE_URL`.

The Container App uses 0.25 CPU and 0.5 GiB, minimum 0 replicas and maximum 3. Azure adds a replica when requests arrive and removes replicas when they stop, down to zero. Revision mode is `Single`, and 100% of traffic points at `latestRevision`. Both are the Container Apps defaults. A new revision receives that traffic after it becomes ready. A revision that fails to start does not replace the one already serving. The running image is `ghcr.io/krepto-vlad/krepton-analytics-api`.

### Network

| Surface | What is open |
|---------|----------------|
| `www.kreptonanalytics.com` | 443 on the Static Web App |
| `api.kreptonanalytics.com` | 443 on the Container App. The container listens on 3001. That port is the ingress target, not a public port |
| `krepton-analytics-db` | 5432. Public access is on, limited to firewall rules. One rule is the Azure services range (`0.0.0.0`–`0.0.0.0`). A second rule is a single operator address for administration. There is no virtual network |

### Recreate

`infra/azure/up.sh` creates the group, the workspace, the environment, the database, the Container App, and the Static Web App. A resource that already exists is left as it is, including its passwords. `infra/azure/06-custom-domains.sh` prints the CNAME records and binds the hostnames only when `CONFIRM_CUSTOM_DOMAINS=true`. Secrets are read from the shell. They are not stored in the scripts.

After the resources exist, `.github/workflows/deploy.yml` publishes the API image and the site files.

## CI/CD Pipeline

Live CI: `.github/workflows/ci.yml` (see [CI/CD criterion](../ci-cd/README.md)).

```
push/PR → lint + format check → build FE/BE → Jest coverage (backend gate ≥ 80%; frontend report only) → artifacts
         → npm audit (fail on critical)
         → docker compose config + docker build (API + web, no registry push)
         → Playwright e2e
```

Live CD: `.github/workflows/deploy.yml`, triggered when **CI succeeds on** `main`, plus `workflow_dispatch` for a redeploy with no new commit or a one-side-only rollout.

```
green CI on main → build + push API image to GHCR → az containerapp update → wait /health
                 → build SPA (VITE_API_URL=api.kreptonanalytics.com) → deploy to Static Web Apps → wait SPA URL
```

Local `git commit` runs Husky lint-staged. Local `git push` runs lint, Prettier, backend + frontend coverage.

Secrets stay in GitHub Secrets / Azure settings, never in YAML.

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection | Yes |
| `JWT_SECRET` | Access-token signing | Yes |
| `PORTFOLIO_SECRET` | HMAC for `owner_token` | Yes |
| `FRONTEND_URL` | SPA origin (CORS + cookie `Secure` if `https://`) | Yes in Compose/prod |
| `VITE_API_URL` | Browser API base (baked into the web image) | Yes for frontend build |
| `GEMINI_API_KEY` | LLM gateway | For AI features |
| `GOOGLE_CLIENT_ID` | OAuth | Optional login |
| `PADDLE_API_KEY` | Paddle Billing server key | For paid checkout |
| `PADDLE_WEBHOOK_SECRET` | Paddle webhook HMAC | For paid checkout |
| `PADDLE_ENV` | `sandbox` or `production` | Defaults to sandbox |
| `PADDLE_PLUS_MONTHLY_PRICE_ID` | Plus monthly price id | For paid checkout |
| `PADDLE_PLUS_ANNUAL_PRICE_ID` | Plus annual price id | For paid checkout |
| `ADMIN_EMAILS` | Comma-separated allowlist | Complimentary Plus grants |
| `SNAPTRADE_CLIENT_ID` | SnapTrade Commercial client id | For Plus broker sync |
| `SNAPTRADE_CONSUMER_KEY` | SnapTrade consumer key (server-only) | For Plus broker sync |
| `VITE_PADDLE_CLIENT_TOKEN` | Paddle.js client token (baked into SPA) | For checkout overlay |
| `VITE_PADDLE_ENV` | `sandbox` or `production` (baked into SPA) | Defaults to sandbox |
| `NODE_ENV` | `development` / `production` | Yes |

Copy from `.env.example` at the repo root (Compose) and from `backend/.env.example` / `frontend/.env.example` (inner loop). Never commited `.env`. In production, backend variables (`DATABASE_URL`, `JWT_SECRET`, `PORTFOLIO_SECRET`, `GOOGLE_CLIENT_ID`, SMTP, Paddle, `ADMIN_EMAILS`) live in the Container App's environment variables blade; `VITE_API_URL` / `VITE_GOOGLE_CLIENT_ID` / `VITE_PADDLE_CLIENT_TOKEN` / `VITE_PADDLE_ENV` are baked in at build time by `deploy.yml` from GitHub Secrets.

## How to Run Locally

### Prerequisites

- Node.js 20+
- PostgreSQL
- npm

### Setup

```bash
git clone https://github.com/Krepto-vlad/Krepton-Analitics.git
cd Krepton-Analitics

# backend
cd backend
cp .env.example .env
npm install
npm run migrate:up
npm run dev

# frontend (second terminal)
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the Vite URL, register a user, add a position or import a report.

### Docker

Deploy contract (not the inner loop). Proven in CI by job **Docker images**; `compose up` still needs a machine with Docker.

```
                    ┌──────────────────────────────────┐
                    │ docker compose network: krepton  │
  browser ──8080──► │ web (nginx-unprivileged)         │
                    │              │ VITE_API_URL      │
  browser ──3001──► │ api (node, non-root) ──► postgres│
                    └──────────────────────────────────┘
```

```bash
cp .env.example .env
docker compose up --build
```

| Image | Base | Why |
|-------|------|-----|
| `krepton-analytics-api:local` | `node:22-bookworm-slim` | Matches CI Node 22; glibc for `bcrypt` |
| `krepton-analytics-web:local` | `nginxinc/nginx-unprivileged:1.27-alpine` | Static SPA, non-root, port 8080 |
| `postgres:16-bookworm` | Official | Pin major; not `latest` |

Secrets stay in `.env` / Azure settings. HttpOnly cookies are `Secure` only when `FRONTEND_URL` starts with `https://` (HTTP Compose on localhost still logs in). Broker uploads stay in RAM — no upload volume.

Minimum resources for Compose: ~2 GB RAM, 2 CPU. Rebuild `web` after changing `VITE_*`.

## Monitoring & Logging

| Aspect | Tool |
|--------|------|
| **Application logs** | pino JSON on stdout; visible live in the Container App's Log stream (Azure Portal) |
| **Correlation** | `x-request-id` |
| **ELK / Prometheus** | Not in scope (Backend max) |

## Cost

The layout is the cheap end of each service.

| Piece | Choice |
|-------|--------|
| Site | Static Web Apps, Free tier |
| API | 0.25 CPU, 0.5 GiB, 0–3 replicas, idle at 0 |
| Database | PostgreSQL 16, Burstable `Standard_B1ms`, 32 GB, high availability off, no read replica |
| Network | No virtual network and no separate load balancer |
| Anything else | No virtual machines and no second database |

The API is the part that scales with traffic. The database compute size stays on B1ms. Storage autogrow is enabled, so the disk can grow without a larger server.

The billing invoices from May 2026 through October 2026 are each €0.00 and marked no payment needed. The screenshot is [invoices-2026-12-04.png](./invoices-2026-12-04.png). Those are the invoices on the account for that span, including the months after the server was created on 2026-08-31. Nothing on them was due.

To pause the database on a long break: Azure Portal → `krepton-analytics-db` → Stop. The Container App and the Static Web App do not need a second paid setting while idle. Start the database again before a demo. The API reconnects on the next request.
