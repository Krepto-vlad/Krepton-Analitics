# API Reference

**Source of truth:** [`backend/openapi.yaml`](../../backend/openapi.yaml) (OpenAPI 3.0.3). The same file is served by `GET /api/docs/openapi.yaml` in every environment.

## Overview

| Item | Value |
| ---- | ----- |
| Local base URL | `http://localhost:3001` |
| Production base URL | `https://api.kreptonanalytics.com` |
| Auth | HttpOnly cookie `accessToken` |
| Success body | `{ "success": true, "data": ... }` on `/api/*` |
| Error body | `{ "success": false, "error": "..." }` with a real HTTP status |

`GET /health` and `GET /health/ready` are outside that envelope. Liveness returns `{ "status", "timestamp" }` and does not open a database connection. Readiness adds `"database"` and returns 503 when the ping fails.

## Resource groups

| Tag | What it covers |
| --- | -------------- |
| Health | `GET /health`, `GET /health/ready` |
| Auth | Register, login, logout, Google, email verification, resend, forgot password, reset password, change password, extend session, `GET /api/auth/me`, delete account, `PATCH /api/auth/ai-personal-data` |
| Stocks | Quote, batch quotes, search, history, ticker tape, movers, compare, backtest, sector, fundamentals, news, asset class |
| FX | `GET /api/fx/rate`, `GET /api/fx/rates` |
| Portfolio | Holdings, transactions, equity history, investment summary, dividends, rebalancing, export, delete data |
| Import | Multipart preview and confirm. The file stays in memory |
| Broker sync | Connect, preview, confirm, list, and disconnect a brokerage through SnapTrade. Connect, preview, and confirm require a paid entitlement |
| Watchlist | List, add, delete |
| AI | News summary, ticker chat, rebalancing explanation, and their quotas |
| Billing | Checkout, customer portal, and the Paddle webhook |
| Admin | Read and grant an entitlement. The caller must be signed in and listed as an admin |
| Docs | `GET /api/docs/openapi.yaml` |

## Authentication

`POST /api/auth/login` and `POST /api/auth/google` set a cookie named `accessToken`. The cookie is `HttpOnly` and `SameSite=Strict`. `Secure` is set when `FRONTEND_URL` starts with `https://`. It expires after 15 minutes. A signed-in client calls `POST /api/auth/extend` to receive a new one.

The browser sends the cookie when the request includes credentials. Application code does not put the token in `Authorization` or in `localStorage`.

## Who can call what

| Access | Routes |
| ------ | ------ |
| No cookie | Health, the OpenAPI file, registration, login, Google, email verification, password reset, logout, quotes and the other `/api/stocks/*` routes, `/api/fx/*`, the Paddle webhook |
| Cookie | Portfolio, import, watchlist, AI, billing checkout and portal, `GET /api/auth/me`, password change, account deletion |
| Cookie and a paid entitlement | Broker sync connect, preview, and confirm |
| Cookie and an admin email | `GET` and `POST /api/admin/entitlements` |

The webhook checks the `Paddle-Signature` header on the raw body. It does not use the session cookie.

## Example

Login:

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "investor@example.com", "password": "a long password" }
```

```http
HTTP/1.1 200 OK
Set-Cookie: accessToken=...; HttpOnly; SameSite=Strict

{ "success": true, "data": { "id": "...", "email": "investor@example.com", "emailVerified": true, "subscription": { "plan": "free", "isPaid": false, "status": "none" } } }
```

The `data` object is `AuthUser` in the OpenAPI file. The snippet above shows the fields a client checks first.

Holdings, with the cookie stored by the client:

```http
GET /api/portfolio
Cookie: accessToken=...
```

```json
{
  "success": true,
  "data": [
    {
      "id": "2f1c...",
      "ticker": "AAPL",
      "companyName": "Apple Inc.",
      "shares": 10,
      "avgBuyPrice": 180,
      "currency": "USD",
      "sector": "Technology",
      "entryDate": "2024-01-15",
      "includedInAnalysis": true,
      "createdAt": "2024-01-15T12:00:00.000Z",
      "updatedAt": "2024-01-15T12:00:00.000Z"
    }
  ]
}
```

A missing or invalid cookie on this route is `401` and `{ "success": false, "error": "..." }`.

## Holdings pages

`GET /api/portfolio` without `limit` or `offset` returns the array above. If either query is present, `data` is `{ "items", "total", "limit", "offset", "hasMore" }`. The page size used when those queries are sent is 10. `displayCurrency` accepts `USD` or `EUR` and adds display fields on each position.

## Rate limits

A limit answers `429` with the same error envelope.

| Routes | Limit |
| ------ | ----- |
| Register, login, Google, verification, password reset, password change, account deletion | 10 requests / 15 minutes |
| Every `/api/portfolio/*` route | 120 requests / minute |
| Portfolio writes, on top of the minute cap | 60 requests / 15 minutes |
| Portfolio export | 5 requests / 15 minutes for that user |
| News summary and rebalancing explanation | 10 requests / 15 minutes |
| Ticker chat | 30 requests / 15 minutes |

Those AI routes, and the import-schema assist inside a file preview, also stop at a UTC-day quota. The same `429` is used. The counters reset at the next UTC midnight.

When `GEMINI_GROUNDING_ENABLED` is true, ticker chat and the news briefing add `sources` and `searchEntryHtml`. `sources` is `{ title, url }[]` from Google Search. `searchEntryHtml` is the Search suggestion HTML. Both are empty when search did not run. A URL typed into the chat sentence is removed before `reply` is returned.

| Feature | Free / day | Paid / day |
| ------- | ---------- | ---------- |
| News summary | 5 | 50 |
| Rebalancing explanation | 5 | 50 |
| Import schema assist | 10 | 50 |
| Ticker chat | 20 | 200 |

## Typical errors

| Status | When |
| ------ | ---- |
| 400 | Validation (`AppError`) |
| 401 | Missing or invalid cookie |
| 403 | Authenticated but not allowed |
| 404 | Unknown ticker or resource |
| 429 | Rate limit or AI quota |
| 500 | Unexpected; logged with the request id |
| 503 | `GET /health/ready` when PostgreSQL does not answer |

## Getting started for a developer

1. Run the API locally ([deployment](../cloud/deployment.md)).
2. Send the login request from the example above and keep the `Set-Cookie` value.
3. Send `GET /api/portfolio` with that cookie.

Field-level schemas are in the OpenAPI file.
