# Criterion: Cloud

## Architecture Decision Record

### Status

**Status:** Accepted — deployed and live

**Date:** 2026-08-18 (proposed) → 2026-09-02 (deployed)

### Context

The site, the API, and the database run on Azure. Personal data stays in North Europe.

### Decision

The frontend is an Azure Static Web App. The API is an Azure Container App. The database is Azure Database for PostgreSQL Flexible Server. Secrets are Container App secrets and GitHub Secrets. The steps, the resource list, and the firewall are in [deployment.md](./deployment.md). The same resources can be created again with the scripts in [infra/azure](../../infra/azure/up.sh).

### Alternatives Considered

| Alternative | Why not |
|-------------|---------|
| Forever localhost | The site and the API have public URLs |
| Render/Fly only | The host is Azure |
| VMs left running empty | Container Apps scale to zero when idle |

## Implementation Details

```
green CI on main
  → .github/workflows/deploy.yml
  → API image to GHCR → az containerapp update → https://api.kreptonanalytics.com/health
  → SPA build → Azure Static Web Apps → https://www.kreptonanalytics.com
```

`deploy.yml` updates the image and the site files. It does not create the resource group, the database, or the Container Apps environment. Those names and the create commands are in `infra/azure/`.

The API scales by itself. The Container App keeps between 0 and 3 replicas and adds or removes them as HTTP traffic changes. With no traffic the revision sits at 0, which is the state in the screenshot below. The site is a Free Static Web App, so serving pages does not add a paid replica. The database stays on one Burstable `Standard_B1ms` server. Its disk can grow (storage autogrow is on). Its compute size does not.

The sizes are the small end of each service: Free Static Web App, a 0.25 CPU / 0.5 GiB API that can reach zero replicas, and the smallest Burstable Postgres tier with high availability left off. No virtual machines, no extra load balancer, no second database. The billing invoices from May 2026 through October 2026 are each €0.00 and marked no payment needed. That is the full invoice list in the screenshot, and it covers the months the app has been up.

### Screenshots (2026-12-04)

![Resources in the subscription](./resources-2026-12-04.png)

![API revision scaled to zero](./api-scaled-to-zero-2026-12-04.png)

![Container App secret names, values hidden](./api-secrets-2026-12-04.png)

![PostgreSQL Flexible Server SKU and backup](./postgres-2026-12-04.png)

![Billing invoices, no payment due](./invoices-2026-12-04.png)

## Files in this folder

| File | Contents |
|------|----------|
| [deployment.md](./deployment.md) | Resources, ports, firewall, deploy steps, cost runbook |
| `resources-2026-12-04.png` | The five Azure resources |
| `postgres-2026-12-04.png` | Burstable B1ms, 32 GB, 7-day backup |
| `api-scaled-to-zero-2026-12-04.png` | Active revision scaled to 0 |
| `api-secrets-2026-12-04.png` | Secret names, values hidden |
| `invoices-2026-12-04.png` | Invoices for May–October 2026, €0.00 due |

## References

- [deployment.md](./deployment.md)
- [infra/azure/up.sh](../../infra/azure/up.sh)
- [CI/CD](../ci-cd/README.md)

## Claimed, implemented, how to check

| Claimed | Where it is implemented | How to check |
|---------|-------------------------|--------------|
| Public URL for the review days | https://www.kreptonanalytics.com and https://api.kreptonanalytics.com | Open both. API health is `GET /health`. |
| Repository with history, no keys in Git | https://github.com/Krepto-vlad/Krepton-Analitics | The repository is public. `.env` is gitignored. |
| One deployed component, plus the rest of the app | Static Web App `krepton-analytics-web`, Container App `krepton-analytics-api` | [resources-2026-12-04.png](./resources-2026-12-04.png) |
| At least one managed service | Azure Database for PostgreSQL Flexible Server `krepton-analytics-db` | [postgres-2026-12-04.png](./postgres-2026-12-04.png). A second managed service is the Static Web App. |
| Secrets outside the repository | Container App secrets and GitHub Secrets | [api-secrets-2026-12-04.png](./api-secrets-2026-12-04.png). Values stay behind "Click to show value". |
| Architecture and the resource list | [deployment.md](./deployment.md) | Resource table there, and the resources screenshot. |
| Reachable, with firewall and ports | Custom domains on 443. Postgres port 5432 allows Azure services and one operator address. | [deployment.md](./deployment.md) section Network. The Postgres blade shows "Public access (allowed IP addresses)". |
| No leftover paid resources, and no spend on the invoices | Free Static Web App, API replicas 0–3, smallest Burstable Postgres, high availability off | [invoices-2026-12-04.png](./invoices-2026-12-04.png): May–October 2026, each invoice €0.00, no payment needed. Idle API: [api-scaled-to-zero-2026-12-04.png](./api-scaled-to-zero-2026-12-04.png). |
| Steps that reproduce the environment | `infra/azure/01` through `06`, then `.github/workflows/deploy.yml` | Read `infra/azure/up.sh`. It skips a resource that already exists. |
| API delivered as a container, with CI/CD | `backend/Dockerfile`, `deploy.yml` | A green CI run on `main` updates the Container App image. |
| The API scales with traffic and returns to zero | Container App, 0 to 3 replicas | [api-scaled-to-zero-2026-12-04.png](./api-scaled-to-zero-2026-12-04.png) shows "Scaled to 0". A request starts a replica again, up to 3. |

## What I left out

**A larger database that scales its own CPU.** The API replicas move between 0 and 3 with traffic. The database stays on one `Standard_B1ms` server. I did not turn on a higher tier or a read replica.

**A fault-tolerance drill.** Revision mode is the Container Apps default, `Single`, with all traffic on `latestRevision`. A revision that does not start does not take that traffic. 

**Key Vault.** Connection strings and signing secrets are Container App secrets. GitHub holds the deploy credentials. I did not add a Key Vault.

**The live site as a container.** The production pages are the Static Web App. Compose and the CI Docker job build an nginx image for the same files. That image is not what https://www.kreptonanalytics.com serves.
