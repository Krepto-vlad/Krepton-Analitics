# Appendix: AI lab latency

Command (from `backend/`):

```bash
npm run ai:lab-latency
# 10 concurrent Gemini calls (extra quota):
# AI_LAB_CONCURRENT_GEMINI=true npm run ai:lab-latency
```

Both runs call `generateTickerChatReplyWithGemini` with the prompt "Summarize key risks for AAPL in two sentences." The input gate does not call Gemini. A jailbreak is refused before the model.

Ungrounded calls time out at `GEMINI_REQUEST_TIMEOUT_MS` (30 seconds). A call with Google Search times out at `GEMINI_GROUNDING_REQUEST_TIMEOUT_MS` (90 seconds). Either way the request returns an error instead of hanging.

## Lab run — 2026-12-03

Developer machine. Model `gemini-3.8-flash`, thinking `low`, Google Search on, and the three chat tools declared. `GEMINI_GROUNDING_ENABLED=true`.

| Probe | n | p50 | p95 | max | &lt; 10 s |
|-------|---|-----|-----|-----|-----------|
| Concurrent input-gate (10× jailbreak, no Gemini) | batch | 1 ms | 1 ms | 1 ms | yes |
| Sequential Gemini ticker-chat | 20 | 12410 ms | 28671 ms | 33819 ms | no |
| Concurrent Gemini (10 in parallel, wall clock) | batch | 30399 ms | 30399 ms | 30399 ms | no |

Search is the slow part. The same prompt on 2026-08-19, without search and on `gemini-3.1-flash-lite`, stayed under 10 seconds.

## Lab run — 2026-08-19

Developer machine. Model `gemini-3.1-flash-lite`. Google Search was not part of that run. That model is now the fallback when the primary call times out or returns 408, 429, or 5xx.

| Probe | n | p50 | p95 | max | &lt; 10 s |
|-------|---|-----|-----|-----|-----------|
| Concurrent input-gate (10× jailbreak, no Gemini) | batch | 1 ms | 1 ms | 1 ms | yes |
| Sequential Gemini ticker-chat | 20 | 744 ms | 947 ms | 1094 ms | yes |
| Concurrent Gemini (10 in parallel, wall clock) | batch | 870 ms | 870 ms | 870 ms | yes |

Session history: browser tab, newest 6 messages, kept until logout or tab close. See the [user guide](./user-guide.md).
