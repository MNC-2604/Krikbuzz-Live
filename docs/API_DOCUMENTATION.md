# Krikbuzz Live — API & WebSocket Documentation

Base URL (local): `http://localhost:8080`

---

## 1. Health & Provider Sync

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns `status`, `profile`, `service`, `timestamp`, `websocketEndpoint` (`/ws-cricket`), `databaseConfigured`, `databaseConnected`. |
| `GET` | `/api/provider/status` | Public | Returns `providerName`, `configured`, `enabled`, `state` (`LIVE` \| `DELAYED` \| `DEMO` \| `PROVIDER_UNAVAILABLE`), `freePlanDailyLimit`, `hitsUsedToday`, `remainingHitsToday`, `lastSyncAt`, `lastSuccessAt`, `lastError`, `ballByBallAvailableOnPlan`. |
| `POST` | `/api/provider/sync?includeDetails=false&maxDetailMatches=1` | `ADMIN` JWT or `X-Sync-Secret` | Triggers CricAPI sync, Neon PostgreSQL persistence, and STOMP WebSocket broadcasts. |

---

## 2. Authentication & User Verification

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public | Registers a `FAN` user (BCrypt password hash, server-enforced `FAN` role) and returns `{ token, tokenType, user }`. Returns `409` on duplicate email. |
| `POST` | `/api/auth/login` | Public | Validates credentials and returns `{ token, tokenType, user }`. Returns `401` on invalid credentials. |
| `GET` | `/api/users/me` | Authenticated | Returns current authenticated user profile (without `passwordHash`). |
| `GET` | `/api/admin/status` | `ADMIN` JWT | Returns `{ status: "ADMIN_ACCESS_GRANTED" }` (`403` for `FAN`). |

---

## 3. Matches, Scorecards & Ball-by-Ball

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/matches?status={LIVE\|UPCOMING\|RESULT}` | Public | Lists persisted matches with innings summaries and `dataState`. |
| `GET` | `/api/matches/{matchId}` | Public | Single match summary. |
| `GET` | `/api/matches/{matchId}/scorecard` | Public | Persisted innings, extras, batting, and bowling scorecards. |
| `GET` | `/api/matches/{matchId}/balls?since={seq}` | Public | Ordered deliveries strictly greater than `seq`. |
| `POST` | `/api/matches/{matchId}/deliveries` | `ADMIN` JWT | Persists a delivery, updates innings/predictions, triggers async commentary, and broadcasts over `/ws-cricket`. |

---

## 4. International Players, Biographies & Historical Archive

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/players/international` | Public | Paginated international players (`search`, `country`, `format`, `status`, `gender`, `role`, `page`, `size`). Returns `items`, `totalCount`, `countries`, `coverage`, `sourceAttribution`. |
| `POST` | `/api/players/international/sync` | `ADMIN` or `X-Sync-Secret` | Syncs international players from Wikidata (`country`, `limit`). |
| `GET` | `/api/players?search=&country=&role=&format=&sync=false` | Public | Lists players matching filters. |
| `GET` | `/api/players/{playerId}?refresh=false` | Public | Full player profile with Wikidata biography, `formatStats`, `matchHistory`, `teamsRepresented`, and `dataState`. |
| `POST` | `/api/players/{playerId}/ai-intelligence` | Public | AI/fallback scouting intelligence for a player. |
| `POST` | `/api/players/import-cricsheet` | `ADMIN` or `X-Sync-Secret` | Imports Cricsheet player records. |
| `GET` | `/api/countries` | Public | Lists cricket-playing countries with player coverage metadata. |
| `GET` | `/api/historical/stats` | Public | Aggregate historical archive statistics. |
| `GET` | `/api/historical/matches` | Public | Paginated historical Cricsheet matches. |
| `GET` | `/api/historical/matches/{matchId}` | Public | Historical match detail. |
| `GET` | `/api/historical/teams` | Public | Historical teams list. |
| `POST` | `/api/historical/import-people` | `ADMIN` or `X-Sync-Secret` | Imports Cricsheet `people.csv`. |
| `POST` | `/api/historical/import-archive` | `ADMIN` or `X-Sync-Secret` | Imports Cricsheet match archive. |
| `POST` | `/api/historical/rebuild-stats` | `ADMIN` or `X-Sync-Secret` | Rebuilds aggregated player format stats. |

---

## 5. Predictions & Leaderboard

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/matches/{matchId}/predictions` | Authenticated | Submits over-run prediction before the over starts. |
| `GET` | `/api/matches/{matchId}/predictions` | Public | Lists predictions for a match. |
| `GET` | `/api/matches/{matchId}/my-prediction` | Authenticated | Lists current user's predictions for the match. |
| `GET` | `/api/leaderboard` | Public | Deterministic user ranking from persisted prediction points. |
| `GET` | `/api/leaderboard/me` | Authenticated | Current user's rank and points. |

---

## 6. Fan Chat & AI

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/matches/{matchId}/chat` | Public | Match chat history. |
| `POST` | `/api/matches/{matchId}/chat` | Authenticated | Rate-limited (5 msgs / 10s -> `429`) and moderated (`422` on violation); broadcasts via STOMP. |
| `GET` | `/api/chat/my-messages` | Authenticated | Current user's chat messages. |
| `GET` | `/api/matches/{matchId}/commentary` | Public | Persisted delivery commentary. |
| `POST` | `/api/matches/{matchId}/ask` | Authenticated | Grounded match Q&A returning `{ answer, informationAvailable, aiGenerated, source, contextUsed }`. |

---

## 7. STOMP WebSocket Topics (`/ws-cricket`)

- **Subscribe:**
  - `/topic/matches/updates`
  - `/topic/matches/{matchId}/score`
  - `/topic/matches/{matchId}/deliveries`
  - `/topic/matches/{matchId}/commentary`
  - `/topic/matches/{matchId}/chat`
- **Publish (Replay):**
  - `/app/matches/{matchId}/replay`
