# Krikbuzz Live — Architecture Documentation

## System Overview

```text
[CricketData / CricAPI]
         │  (100 hits/day free quota)
         ▼
[n8n Scheduled Sync (15m)] ──POST /api/provider/sync──▶ [Spring Boot 3.4 (Java 21)]
                                                               │         │
                                           Flyway + JPA        │         │ STOMP (/ws-cricket)
                                                               ▼         ▼
                                                    [Neon PostgreSQL]  [React + Vite Frontend]
```

## Components

1. **Frontend (`src/`):**
   - React 18, TypeScript, Vite, Tailwind CSS, React Router (28 routes).
   - `AppContext` hydrates matches from `GET /api/matches` and subscribes to `/topic/matches/updates` via `stompClient.ts`, falling back to `MOCK_MATCHES` only when the backend is unreachable.
   - `SimulatedBanner`, `MatchCard`, `BallByBallLiveCentre`, and `AutomationSyncPage` surface explicit `LIVE`, `DELAYED`, `DEMO`, and `PROVIDER_UNAVAILABLE` states.
2. **Backend (`backend/`):**
   - `CricApiProviderAdapter` calls `currentMatches`, `match_info`, `match_scorecard`, and `match_bbb` (only when `bbbEnabled=true`) while enforcing the 100 hits/day free-tier limit.
   - `CricketProviderSyncService` deduplicates deliveries by `(match_id, external_ball_key)`, prevents stale score/innings regression, caches `match_scorecard` entries in `provider_scorecard_entries`, and broadcasts updates over WebSocket.
   - `Spring Security` enforces stateless JWT auth for `FAN`/`ADMIN` roles and `X-Sync-Secret` validation for automated n8n sync calls.
3. **Database (Neon PostgreSQL + Flyway):**
   - `V1__init_schema.sql`: `users`, `matches`, `innings`, `ball_deliveries`, `predictions`, `chat_messages`, `ai_commentary`.
   - `V2__provider_sync_columns.sql`: provider metadata on `matches`, `external_ball_key` on `ball_deliveries`, and `provider_scorecard_entries`.
4. **n8n Workflows (`n8n/workflows/`):**
   - `Krikbuzz Backend Health Monitor` (`krikbuzz-health-monitor-1`): 5-minute check on `GET /api/health`.
   - `Krikbuzz Live Match Sync` (`krikbuzz-live-match-sync-1`): 15-minute check on `GET /api/provider/status` followed by `POST /api/provider/sync` when configured and quota remains.

## Data Provenance & Availability Matrix
- **Real CricAPI Match & Scorecard Data:** `currentMatches` (25 fixtures) and `match_scorecard` (innings, batters, bowlers) are fetched from `api.cricapi.com/v1` and persisted in Neon PostgreSQL (`matches`, `innings`, `provider_scorecard_entries`).
- **Live Ball-by-Ball Availability:** CricAPI `match_bbb` is only queried when `bbbEnabled=true`. On the tested free-plan fixtures, `bbbEnabled=false` (`ERR: Not able to get BBB`), so live external ball-by-ball was not observed; the `match_bbb` parser and `/topic/matches/{matchId}/deliveries` WebSocket broadcast are verified in automated backend tests (`CricketProviderAdapterAndSyncTest`).
- **AI Fallback vs Gemini:** `GEMINI_ENABLED` defaults to `false`. Without `GEMINI_API_KEY`, `Ask Match` (`POST /api/matches/{matchId}/ask`) and `Fan Chat` moderation (`POST /api/matches/{matchId}/chat`) run on their explicit `rule-based-fallback` (never pretending an LLM generated the response).
- **Simulated / Demo-Only Sections:** Local player profiles/comparisons (`MOCK_PLAYERS`), historical tournament tables (`MOCK_TOURNAMENTS`), records (`MOCK_RECORDS`), news (`MOCK_NEWS`), local match reminders, win-probability/Manhattan/worm charts, and the Variable Demo Stream in `/live-matches` remain local demo datasets and are clearly labelled.
