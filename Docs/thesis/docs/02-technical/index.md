<!-- prev: ../01-project-overview/features.md | next: tech-stack.md -->

# 2. Technical Implementation

## Contents

- [Tech Stack](tech-stack.md)
- Criterion folders: [BA](../../../BA/README.md), [Backend](../../../backend/README.md), [Frontend](../../../frontend/README.md), [Database](../../../database/README.md), [AI assistant](../../../ai-assistant/README.md), [Cloud](../../../cloud/README.md), [CI/CD](../../../ci-cd/README.md), [Automated tests](../../../automated-tests/README.md)

## Solution Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Krepton Analytics                          │
│                                                                 │
│   React SPA        HTTPS + cookie       Express API             │
│   Vite, RTK        HTTP, including      layered                 │
│                    quotes                                       │
│                                                                 │
│                         │                                       │
│                         ▼                                       │
│                  PostgreSQL                                     │
│                  users / portfolio*                             │
│                         │                                       │
│                                                                 │
│    Yahoo Finance   Gemini API   SnapTrade   Paddle              │
│    quotes, news    model        holdings    billing             │
└─────────────────────────────────────────────────────────────────┘
* portfolio_accounts.owner_token is HMAC(userId), not a users FK
```

### System Components

| Component | Description | Technology |
|-----------|-------------|------------|
| **Frontend** | SPA: auth, dashboard, import, news, ticker chat | React 19, Vite, Redux Toolkit, SCSS modules |
| **Backend** | HTTP API, business logic, AI gateway | Node.js, Express, TypeScript |
| **Database** | Users, portfolio, AI cache and quota, billing, SnapTrade user row | PostgreSQL + node-pg-migrate + Drizzle (users, watchlist, AI, billing). Portfolio SQL and the SnapTrade user row stay explicit |
| **Cache** | Quotes and the ticker tape inside the API process | In-process Map |
| **External** | Quotes, headlines, model, brokerage holdings, billing | Yahoo Finance; Google Gemini; SnapTrade; Paddle |

### Data Flow

```
User action → React page/hook → api/* (axios, credentials)
    → Express route → middleware (auth, validation)
    → controller → service → repository, Yahoo, Gemini, SnapTrade, or Paddle
    → JSON { success, data | error } → UI (loading / toast / Error Boundary)
```

## Key Technical Decisions

| Decision | Rationale | Alternatives |
|----------|-----------|--------------|
| SPA and a separate API | The session cookie is issued by the API. The browser stays a client | Next.js SSR |
| Drizzle and explicit portfolio SQL | Drizzle types users, watchlist, AI cache, and billing. Portfolio SQL stays visible because the owner key is an HMAC | Prisma |
| Gemini on the server | The key and the guardrails stay on the server | Calling Gemini from the browser |
| Orders stay at the broker | The API does not place trades. A paid user can connect a brokerage through SnapTrade; the server reads holdings and the user confirms the import. File import and manual positions remain | Sending orders from this product |

## Security Overview

| Aspect | Implementation |
|--------|----------------|
| **Authentication** | JWT in HttpOnly cookie |
| **Authorization** | `userId` from cookie; portfolio via HMAC token |
| **Data Protection** | TLS in production; bcrypt hashes; minimized PII |
| **Input Validation** | Controllers throw `AppError`; AI length/scope checks |
| **Client address** | One trusted proxy hop, so the address is the one Azure's ingress forwards |
| **Secrets Management** | `.env` locally. Production reads `JWT_SECRET` and `PORTFOLIO_SECRET` from the environment and exits if either value is blank or still the repository placeholder. Azure app settings and GitHub Actions secrets supply those values |
