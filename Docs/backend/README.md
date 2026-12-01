# Criterion: Backend

## Architecture Decision Record

### Status

**Status:** Accepted (layered Express API)

**Date:** 2026-08-18

### Context

The API is the only process that calls Yahoo Finance, Gemini, SnapTrade, and Paddle. It stores users and portfolio state in PostgreSQL, parses broker files in memory, and issues the session cookie.

### Decision

Node.js + Express + TypeScript. Routes → middleware → controllers → services → repositories. Drizzle ORM for `users`, `watchlist`, AI cache and quota, and billing. Portfolio SQL and the SnapTrade user row stay explicit. pino writes JSON logs with a request id. The OpenAPI file is in Git and is served at `GET /api/docs/openapi.yaml`. The API is live at `https://api.kreptonanalytics.com`.

### Alternatives Considered

| Alternative | Why not |
|-------------|---------|
| NestJS | Extra DI ceremony for a single service |
| Prisma | Hides SQL; fights HMAC owner_token |
| Raw `pg` only | Drizzle maps the typed tables |
| Frontend calling Yahoo | Leaks architecture; no key control |

## Implementation Details

### Project Structure

```
backend/src/
├── index.ts              # bootstrap, graceful shutdown
├── constants.ts
├── config/               # env, db pool, drizzle
├── db/schema.ts          # Drizzle tables
├── routes/
├── controllers/
├── services/             # business + Yahoo + Gemini
├── repositories/
├── middleware/           # auth, errors, request id, pino HTTP log
├── types/
├── utils/logger.ts       # pino
└── migrations/           # node-pg-migrate
```

### Key Implementation Decisions

| Decision | Rationale |
|----------|-----------|
| Envelope `{ success, data \| error }` | Stable contract for `/api/*`. Health routes return their own JSON |
| `AppError` + last-middleware handler | Maps known failures to HTTP status and a JSON error |
| Multer memory storage | Broker files are read from the upload buffer and are not written to disk |
| JWT cookie | Session cookie is `HttpOnly`. The browser script cannot read it |
| Production secrets | A blank or placeholder `JWT_SECRET` or `PORTFOLIO_SECRET` stops the process before it listens |
| Health | `GET /health` reports that the process is up. `GET /health/ready` pings PostgreSQL and returns 503 when the ping fails |
| Proxy | `trust proxy` is `1`, so the client address is the one Azure's ingress forwards |

### SOLID

| Principle | In this codebase |
|-----------|------------------|
| **S**ingle Responsibility | `errorHandler.ts` only maps errors to HTTP JSON. `tickerChatScope.ts` only decides allow vs soft-redirect. Broker column mapping lives in `brokerParsers/`, not in `importService.ts`. |
| **O**pen/Closed | A new statement layout is a mapper + parser module. `importService` stays “read buffer → preview → confirm”; it does not grow a `if (broker === …)` ladder. |
| **L**iskov | Functions and structural types. Any `NormalizedTrade[]` can go through `confirmImportedTrades`. |
| **I**nterface Segregation | Narrow DTOs in `types/*.ts` (`AddPositionDto` ≠ `PortfolioDataExport`). Services import the slice they need. |
| **D**ependency Inversion | Controllers depend on service functions, not `pg`. Services depend on repository functions, not `Request`/`Response`. HMAC SQL stays behind `portfolioRepository` (port), not in HTTP handlers. |

### Diagrams

See [architecture](../thesis/docs/02-technical/index.md).

## Files in this folder

| File | Contents |
|------|----------|
| [api-reference.md](./api-reference.md) | Endpoint summary; the full contract is `backend/openapi.yaml` |

## References

- `backend/src/index.ts`, `middleware/errorHandler.ts`, `utils/logger.ts`, `db/schema.ts`
- `backend/openapi.yaml`
