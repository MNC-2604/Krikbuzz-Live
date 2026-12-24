# Krikbuzz Live — API & WebSocket Reference

Base URL (local): `http://localhost:8080`

## Health & Provider Sync
- `GET /api/health` *(Public)* — Returns `status`, `profile`, `websocketEndpoint`, `databaseConfigured`, `databaseConnected`.
- `GET /api/provider/status` *(Public)* — Returns `providerName`, `configured`, `enabled`, `state` (`LIVE` | `DELAYED` | `DEMO` | `PROVIDER_UNAVAILABLE`), `freePlanDailyLimit`, `hitsUsedToday`, `remainingHitsToday`, `lastSyncAt`, `lastSuccessAt`, `lastError`.
- `POST /api/provider/sync?includeDetails=false&maxDetailMatches=1` *(ADMIN JWT or `X-Sync-Secret` header)* — Triggers CricAPI sync, Neon persistence, and WebSocket broadcasts.

## Authentication
- `POST /api/auth/signup` *(Public)* — Registers a `FAN` user (BCrypt password hash) and returns `{ token, tokenType, user }`.
- `POST /api/auth/login` *(Public)* — Authenticates credentials and returns `{ token, tokenType, user }` (HTTP `401` on invalid credentials).

## Matches, Scorecards & Ball-by-Ball
- `GET /api/matches?status={LIVE|UPCOMING|RESULT}` *(Public)* — Lists persisted matches with innings summaries and `dataState`.
- `GET /api/matches/{matchId}` *(Public)* — Match summary.
- `GET /api/matches/{matchId}/scorecard` *(Public)* — Innings, extras, batting, and bowling scorecards.
- `GET /api/matches/{matchId}/balls?since={seq}` *(Public)* — Ordered deliveries strictly greater than `seq`.
- `POST /api/matches/{matchId}/deliveries` *(ADMIN)* — Persists a delivery and broadcasts it over WebSocket.

## Predictions & Leaderboard
- `POST /api/matches/{matchId}/predictions` *(Authenticated FAN)* — Submits one bucket (`0-5`, `6-10`, `11+`) per match/innings/over before the over starts.
- `GET /api/matches/{matchId}/my-prediction` *(Authenticated)* — Lists current user's predictions for the match.
- `GET /api/leaderboard` *(Public)* — Deterministic ranking from persisted prediction points.
- `GET /api/leaderboard/me` *(Authenticated)* — Current user's rank and points.

## Fan Chat & AI
- `GET /api/matches/{matchId}/chat` *(Public)* — Chat history.
- `POST /api/matches/{matchId}/chat` *(Authenticated FAN)* — Rate-limited (5 msgs / 10s -> HTTP `429`) and moderated (HTTP `422` on rejection).
- `GET /api/matches/{matchId}/commentary` *(Public)* — Stored delivery commentary.
- `POST /api/matches/{matchId}/ask` *(Authenticated)* — Grounded match Q&A with explicit `aiGenerated` and `source` fields.

## STOMP WebSocket (`/ws-cricket`)
- `/topic/matches/updates` — Broadcasts updated `MatchSummaryDto` after provider sync.
- `/topic/matches/{matchId}/score` — Per-match score update broadcast.
- `/topic/matches/{matchId}/deliveries` — Real-time `BallDeliveryDto` broadcast.
- `/topic/matches/{matchId}/commentary` — Asynchronous AI/fallback commentary broadcast.
- `/topic/matches/{matchId}/chat` — Moderated fan chat broadcast.
