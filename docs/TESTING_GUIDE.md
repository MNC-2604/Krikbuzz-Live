# Krikbuzz Live — Testing & Quality Assurance Guide

## 1. Backend Automated Tests (`27/27`)

Backend tests run on an isolated H2 in-memory database (`MODE=PostgreSQL`, `application-test.yml`, `flyway.enabled=false`). `backend/pom.xml` configures `maven-surefire-plugin` with the `byte-buddy-agent` `-javaagent` flag for Java 21 compatibility.

```powershell
cd backend
.\mvnw.cmd test
```

### Test Suites
- `AiCommentaryAndAskMatchTest` — Async commentary persistence, WebSocket `/topic/matches/{id}/commentary` broadcast, grounded Ask Match Q&A, unknown-info rejection, and `401`/`404` guards.
- `AuthControllerTest` — Signup (`FAN` role enforcement, BCrypt hashing, `409` duplicate email), login (`401` invalid password), and JWT `FAN` vs `ADMIN` access control.
- `CricketProviderAdapterAndSyncTest` — CricAPI JSON parsing, 100 hits/day quota enforcement, `X-Sync-Secret` guard, delivery deduplication, and WebSocket sync broadcast.
- `FanChatAndModerationTest` — Rate limiting (`429` after 5 msgs/10s), moderation (`422` rejection), and STOMP `/topic/matches/{id}/chat` broadcast.
- `HealthControllerTest` — `GET /api/health` contract.
- `MatchAndBallDeliveryTest` — Match listing, scorecard, ball deliveries, and innings progression.
- `PlayerUniverseAndProfileTest` — International players pagination, filtering, and player profile detail.
- `PredictionAndLeaderboardTest` — Over prediction locking, scoring, tie-breaking, and leaderboard ranking.

---

## 2. Frontend Typecheck & Unit Tests (`23/23`)

```powershell
npm run typecheck   # tsc --noEmit (0 errors)
npm test            # node --test tests/*.test.ts (23/23 pass)
```

### Frontend Unit Test Files (`tests/`)
- `tests/apiClient.test.ts` — `resolveApiBaseUrl`, `resolveWsUrl`, JWT header injection, HTTP `401`/`403`/`404`/`422`/`429` handling.
- `tests/ballByBallService.test.ts` — Cricket rules (wides, no-balls, byes/leg-byes, over rotation, wickets, chase target, 1-run defeat, tie, all-out, `replaySince` deduplication).
- `tests/voiceAssistantService.test.ts` — Greeting/small-talk, English/Telugu intent classification, player matching, match summaries, follow-up context, and navigation detection.

---

## 3. Production Build

```powershell
npm run build
```

Builds TypeScript and bundles via Vite into `dist/` (ignored by Git).

---

## 4. End-to-End Playwright Verification (`tests/playwright-qa.mjs`)

With the backend running on `:8080` and frontend preview running on `:4173` (`npx vite preview --port 4173`):

```powershell
node tests/playwright-qa.mjs
```

Verifies:
- All routes across 5 viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×780`) for `0` horizontal overflow, `0` console errors, `0` page errors.
- Interactive global search (`Escape` closes), theme switching (`dark`/`light`/`system`), home filters, fan chat room switching & posting, and automatic ball-by-ball updates.
