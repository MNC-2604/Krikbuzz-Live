# Krikbuzz Live — Architecture Documentation

## 1. High-Level System Architecture

```text
[CricketData / CricAPI] ──(100 hits/day)──┐
[Cricsheet (ODC-By)]    ──────────────────┼──▶ [Spring Boot 3.4 Backend (Java 21)]
[Wikidata / Commons]    ──────────────────┤         │                    │
[n8n Scheduled Sync]    ──POST /sync──────┘         │ Flyway + JPA       │ STOMP (/ws-cricket)
                                                    ▼                    ▼
                                           [Neon PostgreSQL]    [React 18 + Vite Frontend]
                                                                 (29 Routes + Responsive UI)
```

---

## 2. Frontend Architecture (`src/`)

- **Framework & Styling:** React 18, TypeScript (strict), Vite 6, React Router 6, Tailwind CSS (`light`/`dark`/`system` themes via `ThemeContext`).
- **State & Hydration (`AppContext.tsx`):**
  - Fetches initial matches from `GET /api/matches` and provider status from `GET /api/provider/status`.
  - Subscribes to `/topic/matches/updates` via `stompClient.ts` (`@stomp/stompjs`) for live score updates.
  - Falls back to `MOCK_MATCHES` only when the backend is unreachable, surfacing explicit `LIVE`, `DELAYED`, `DEMO`, or `PROVIDER_UNAVAILABLE` badges in `SimulatedBanner.tsx` and `MatchCard.tsx`.
- **Authentication (`AuthContext.tsx` & `apiClient.ts`):**
  - Stores JWT token in `localStorage` and injects `Authorization: Bearer <token>` on authenticated API calls.
- **Live Ball-by-Ball (`BallByBallLiveCentre.tsx` & `ballByBallService.ts`):**
  - Supports both backend STOMP WebSocket deliveries (`/topic/matches/{matchId}/deliveries`, `/app/matches/{matchId}/replay`) and a clearly labelled Variable Demo Stream when external `match_bbb` is unavailable.
- **Voice AI (`AskAiPage.tsx` & `voiceAssistantService.ts`):**
  - Supports English (`en-IN`) and Telugu (`te-IN`) Web Speech API recognition/synthesis, intent classification (`PLAYER_LOOKUP`, match count, navigation), and grounded match Q&A via `POST /api/matches/{matchId}/ask`.

---

## 3. Backend Architecture (`backend/`)

- **Security (`SecurityConfig.java`, `JwtService.java`, `JwtAuthenticationFilter.java`):**
  - Stateless Spring Security with BCrypt password hashing and HMAC-SHA256 JWTs (`jjwt` 0.12.6).
  - Public read routes (`/api/health`, `/api/auth/**`, `GET /api/matches/**`, `GET /api/players/**`, `GET /api/leaderboard`, `GET /api/chat/**`, `GET /api/historical/**`), `ROLE_FAN` authenticated write routes (predictions, chat, ask-match), and `ROLE_ADMIN` / `X-Sync-Secret` guarded sync/ingestion routes.
- **Provider Integration (`CricApiProviderAdapter.java`, `CricketProviderSyncService.java`):**
  - Queries `currentMatches`, `match_info`, `match_scorecard`, and `match_bbb` (only when `bbbEnabled=true`) while enforcing `CRICAPI_DAILY_HIT_LIMIT` (default `100`).
  - Deduplicates deliveries by `(match_id, external_ball_key)`, prevents stale score/innings regression, caches scorecards in `provider_scorecard_entries`, and broadcasts updates over STOMP.
- **Player Universe (`PlayerService.java`, `PlayerBiographyService.java`, `CricsheetIngestionService.java`):**
  - Serves 8,548 international players across 110 countries (`5,632` Men's, `2,916` Women's) with transparent appearance-based classifications (`Recently Active (2024+)`, `Historical (Pre-2024)`, `Exhibition-only`).
  - Enriches player biographies and portraits on-demand from Wikidata (`CC0`) and Wikimedia Commons.
- **AI & Moderation (`GeminiClientService.java`, `AiCommentaryService.java`, `AskMatchService.java`, `ChatModerationService.java`):**
  - Calls Gemini (`gemini-2.0-flash`) when `GEMINI_ENABLED=true` and `GEMINI_API_KEY` is configured; otherwise runs deterministic `rule-based-fallback` with explicit `aiGenerated: false` and `source: "rule-based-fallback"`.

---

## 4. WebSocket Architecture (`/ws-cricket`)

Configured in `WebSocketConfig.java` using Spring's STOMP simple broker:
- **Handshake Endpoint:** `/ws-cricket` (native WebSocket + SockJS fallback, CORS-configured via `CORS_ALLOWED_ORIGINS`).
- **Broadcast Topics:**
  - `/topic/matches/updates` — `MatchSummaryDto` after provider sync.
  - `/topic/matches/{matchId}/score` — Per-match score update.
  - `/topic/matches/{matchId}/deliveries` — Real-time `BallDeliveryDto`.
  - `/topic/matches/{matchId}/commentary` — Async AI/fallback commentary.
  - `/topic/matches/{matchId}/chat` — Moderated fan chat messages.
- **Client Replay:** `/app/matches/{matchId}/replay?sinceSequence={seq}` (`BallReplayWebSocketController.java`).
