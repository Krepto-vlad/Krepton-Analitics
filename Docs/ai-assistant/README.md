# Criterion: AI Assistant / Chatbot

## Architecture Decision Record

### Status

**Date:** 2026-11-01

### Context

The assistant explains a portfolio the user already holds. It does not tell the user to buy or sell. The Gemini key stays on the server.

### Decision

Gemini is called only from `geminiClient.ts`. Four calls:

1. **Chat** — one drawer on every screen. The open page, or a ticker named in the question. History stays in the browser tab.
2. **News briefing** — 1–5 holdings, cached for the UTC day.
3. **Alignment explanation** — plain language for a score the server already calculated.
4. **Import mapping** — column indexes when a broker file does not match the heuristic. The file stays in memory.

The primary model is `gemini-3.8-flash` with thinking level `low`. If that call times out or returns 408, 429, or 5xx, the same body is sent once to `gemini-3.1-flash-lite`. A 400 is not retried. One successful reply spends one quota unit.

Chat may call `get_quote`, `get_holding`, and `get_headlines`. The model chooses. The server runs the lookup, at most 3 rounds. Prompt parts: [prompts.md](./prompts.md).

When `GEMINI_GROUNDING_ENABLED` is `true`, chat and the briefing also send Google Search. The request then sets `toolConfig.includeServerSideToolInvocations`, which Gemini requires before it will accept Search together with those functions. The reply includes the source list, citation marks such as `[1]`, and the Search suggestion HTML. The drawer and the News page render that HTML as Google sent it. A link the model types into the sentence is still removed. The Container App variable is set to `true`. The live site shows the list after the image with this build is deployed.

The app is live at https://www.kreptonanalytics.com. The API is live at https://api.kreptonanalytics.com. OpenAPI is served at `GET /api/docs/openapi.yaml`.

### Alternatives Considered

| Alternative | Why not |
|-------------|---------|
| Frontend Gemini key | Key theft; no quota |
| Unscoped general chat | The assistant answers about the open screen and the portfolio |
| Own trained ML model | Answers come from Gemini with the server-side portfolio context |
| A document index | The product explains a live portfolio. It does not host a library of pages. Quotes and headlines are loaded for the ticker in the question |

## Implementation Details

```
Drawer / News / Rebalancing / Import
  → tickerChatService / newsSummaryService / alignment / importService
  → scope check, quota, fact-check
  → geminiClient
       → gemini-3.8-flash
       → on timeout, 408, 429, or 5xx: gemini-3.1-flash-lite once
       → chat only: get_quote, get_holding, get_headlines
       → with Google Search: toolConfig.includeServerSideToolInvocations
```

### Key Implementation Decisions

| Decision | Rationale |
|----------|-----------|
| Gemini only on the server | The key, the quota, and the portfolio context stay off the browser |
| `gemini-3.8-flash`, thinking `low` | Short market explanations. Ungrounded timeout is 30 seconds. A Search call times out at 90 seconds |
| `gemini-3.1-flash-lite` after a retryable failure | The same body is sent once. A 400 is not retried. The 2026-08-19 lab measured this model without Search |
| Three chat tools | The model asks for a quote, a holding, or headlines. The server returns the JSON |
| Google Search sources | Shown when the flag is on: `sources`, `[1]` marks, and the Search suggestion. Sentence URLs are stripped |
| Quota table `ai_usage_events` | Free daily limits, UTC midnight: chat 20, briefing 5, alignment 5, import mapping 10. Paid: 200, 50, 50, 50. A failed call is not counted |
| Cache `ai_news_summaries` | Repeat briefing the same day does not spend another unit |
| Soft-redirect on jailbreak | No model call, no charge |
| History in the browser tab | Newest 6 messages in `sessionStorage`. Logout clears them. The thread is not written to PostgreSQL |
| One privacy switch | `users.ai_personal_data_enabled`. When it is off, `get_holding` returns `{ shared: false }` and does not read the portfolio |
| Disclaimer on every answer | Not investment advice |

Latency for both lab dates is in [lab-latency.md](./lab-latency.md). With Search on, the 2026-12-03 median was 12.4 seconds.

## Files in this folder

| File | Contents |
|------|----------|
| [user-guide.md](./user-guide.md) | How to use the chat and the briefing, and what the assistant does not do |
| [prompts.md](./prompts.md) | System-prompt parts, the five templates, and how to add a prompt |
| [dialogs.md](./dialogs.md) | 14 example conversations |
| [lab-latency.md](./lab-latency.md) | Latency on 2026-08-19 and 2026-12-03 |

## References

- `backend/src/services/geminiClient.ts`, `tickerChatTools.ts`, `tickerChatService.ts`, `tickerChatScope.ts`, `newsSummaryService.ts`
- Chat drawer: `frontend/src/pages/TickerDetailPage/components/TickerChatDrawer.tsx`
- `backend/openapi.yaml`

## Claimed, implemented, how to check

| Claimed | Where it is implemented | How to check |
|---------|-------------------------|--------------|
| Purpose, audience, use cases | [user-guide.md](./user-guide.md) | Signed-in chat on https://www.kreptonanalytics.com. News briefing needs 1–5 holdings. |
| UI → backend → model | `geminiClient.ts` is the only Gemini caller. Routes in `backend/src/routes/portfolioRoutes.ts`. | `POST /api/portfolio/ticker-chat`, `POST /api/portfolio/news/summary`, `POST /api/portfolio/rebalancing/explain`. Import mapping runs inside statement preview. |
| Model choice and a second model when the first fails | `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `requestGeminiContent` | Unit test `retries a busy primary model on the fallback model` in `geminiClient.test.ts`. Log event `gemini_model_fallback`. |
| System prompt, each part explained, at least 3 templates | [prompts.md](./prompts.md). Templates: ticker chat, page chat, briefing, alignment, import mapping. | Read `buildTickerChatSystemInstruction`, `buildPageChatSystemInstruction`, `buildBriefingPrompt`, `buildAlignmentPrompt`, `buildImportSchemaPrompt`. |
| At least 3 tools the model chooses | `tickerChatTools.ts`: `get_quote`, `get_holding`, `get_headlines` | Unit tests in `tickerChatTools.test.ts`. Chat test `runs a tool and sends the result back before the answer`. Log event `ai_chat_tool`. |
| API description | `backend/openapi.yaml`, tag AI. [api-reference.md](../backend/api-reference.md) | `GET /api/docs/openapi.yaml` on the live API. |
| Limits: no trades, no general chat, no code, no server-side chat history | [user-guide.md](./user-guide.md) section "What it cannot do" | [dialogs.md](./dialogs.md) scenarios for jailbreak, "buy", code, empty input, and an over-long message. |
| Chat UI, processing state, new conversation | Chat drawer. **New chat** archives the thread. **Previous chat** restores the newest of 2. | Use the drawer. Logout clears `sessionStorage`. |
| Validation, timeouts, errors | `tickerChatScope`, Axios timeout, `AppError` | 400 for a bad body, 429 for quota or the 15-minute chat limit, 503 when `GEMINI_API_KEY` is empty, 502 for an empty model reply. |
| Key in the environment, injection filter, rate limit | `GEMINI_API_KEY` in `.env.example` is empty. `tickerChatScope` refuses a jailbreak before the model. Chat limit is 30 requests / 15 minutes. | Confirm the key is not in Git. A jailbreak dialog does not increment quota. |
| At least 10 dialogs, including bad requests | [dialogs.md](./dialogs.md) — 14 scenarios | Read scenarios 1–14. |
| User guide | [user-guide.md](./user-guide.md) | Follow the chat steps while signed in. |
| Reply time and 10 overlapping calls | [lab-latency.md](./lab-latency.md) | 2026-08-19, no search: under 10 seconds. 2026-12-03, search on: median 12.4 seconds, 10 parallel calls finished in 30.4 seconds. |
| Google Search sources shown with the answer | `extractGroundingSources`, `extractSearchEntryHtml`, `GroundingAttribution` | With `GEMINI_GROUNDING_ENABLED=true`, ask a news question. The reply has a Sources list and the Search suggestion. Unit test `attaches Google Search and returns sources when grounding is on`. |
| History inside the session | Newest 6 messages, `sessionStorage`, not PostgreSQL | Ask a follow-up in the same drawer. Close the tab and the thread is gone. |
| Not a pass-through of the user text | Scope check, output guardrails, quote/holding fact-check, quota, briefing cache | `tickerChatService.test.ts`. A refused jailbreak does not call Gemini. |

## What I left out

**A document index.** RAG, as the criterion writes it, is a vector store of uploaded PDF, TXT, and MD, semantic search, at least 100 pages, and precision/recall. This product explains a live portfolio. It is not a wiki of pages to index. I load the quote and the headlines for the ticker in the question. I do not keep a vector database, a semantic index, or a retrieval score.

**History past this browser tab.** The thread stays in `sessionStorage` on this tab. The server does not store the messages, and logout clears the tab copy. A chat table in PostgreSQL would be another copy of what the user wrote, tied to the account. I send only the newest 6 messages on the next turn. I do not summarize the older ones with a second model call.

**Style settings and a memory of the person.** The account has one switch, enforced on the server: portfolio figures go to the model, or they do not. With the switch off, `get_holding` does not read the portfolio. I do not store formality, answer length, technical level, or a memory of the person. That would be extra personal data on the server, and the model would receive it on later turns.

**A usage dashboard inside Krepton.** Quota rows sit in `ai_usage_events`. Logs include `x-request-id`. Calls, tokens, and errors for `GEMINI_API_KEY` are in Google AI Studio and in the Google Cloud console of the project that owns the key. I did not add a second screen for topics, ratings, or cost.

**A streamed reply, a batch, or a load balancer inside the app.** The client waits for one complete answer. The API process does not queue AI work. Azure runs the container. I do not cache embeddings.

Language, request class, abuse, and a typo in the open ticker are handled in `tickerChatScope` before the model is called. I did not add a separate language detector, intent model, toxicity model, or a general spellchecker. The ticker correction stays narrow: a spellchecker must not rename a symbol.
