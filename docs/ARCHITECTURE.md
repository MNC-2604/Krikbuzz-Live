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

## 4. WebSocket Architecture (`/ws` & `/ws-cricket`)

- **Raw JSON WebSocket (`/ws?matchId=demo&since=seq`):** Implemented in `RawWebSocketConfig.java` and `RawBallWebSocketHandler.java`. On connect, replays all persisted `ball_deliveries` where `sequence_number > since` in ascending order, then pushes live `type="ball"` JSON events with strictly increasing `seq` and tracks `lastSentSeq` per session to prevent duplicates.
- **STOMP Broker (`/ws-cricket`):** Configured in `WebSocketConfig.java` for `/topic/matches/updates`, `/topic/matches/{matchId}/score`, `/topic/matches/{matchId}/deliveries`, `/topic/matches/{matchId}/commentary`, `/topic/matches/{matchId}/chat`, and `/app/matches/{matchId}/replay`.

---

## 5. Data Model & Technology Choices

- **Data Model:** Relational PostgreSQL schema (`V1`–`V9` Flyway migrations) separating `users`, `matches`, `innings`, `ball_deliveries` (unique `(match_id, sequence_number)` + `external_ball_key`), `provider_scorecard_entries`, `predictions` (unique `(user_id, match_id, innings_number, over_number)`), `chat_messages`, `ai_commentary`, `players`, `player_format_stats`, `player_match_performances`, and `historical_matches`.
- **Technology Choices:**
  - **Spring Boot 3.4 (Java 21):** Strong transactional guarantees (`@Transactional`) for ball sequencing, over-lock validation, and prediction scoring.
  - **Neon PostgreSQL + Flyway:** Serverless Postgres with strict schema versioning (`ddl-auto: validate`).
  - **React 18 + Vite + Tailwind CSS:** Fast static bundle (`~494 KB` JS) with strict TypeScript types.

---

## 6. Scaling Trade-Offs & 100,000 Fan Scaling Architecture

### Current Single-Instance Trade-Offs
- **In-Memory Broker & Session Maps:** `SimpleBrokerMessageHandler` and `RawBallWebSocketHandler` store WebSocket sessions in JVM memory (`ConcurrentHashMap`), and `ChatRateLimiter` uses an in-memory sliding window. This keeps local/single-node latency ultra-low (`~668 ms` end-to-end including Neon DB write) with zero external broker overhead, but restricts horizontal scaling to 1 backend instance.

### Scaling to 100,000 Concurrent Fans
1. **Stateless API Tier:** Authentication is already stateless (`JWT`), allowing `N` Spring Boot instances behind an L7 load balancer (ALB/Nginx/Cloudflare) with sticky WebSocket routing or externalized pub/sub.
2. **Distributed WebSocket Fanout:** Replace the in-memory `SimpleBrokerMessageHandler` / `ConcurrentHashMap` with **Redis Pub/Sub** (or RabbitMQ STOMP relay). When a ball is persisted, the writer node publishes once to Redis; all WebSocket gateway nodes fan out to their local ~10k–20k connected sockets concurrently.
3. **Database Connection Pooling & Read Replicas:** Place **PgBouncer** (Neon pooled endpoint) in front of PostgreSQL, route `GET /api/matches`, `GET /api/players/**`, and `GET /api/leaderboard` to read replicas + short-TTL Redis caching, and keep primary writes strictly on `ball_deliveries`, `predictions`, and `chat_messages`.
4. **Distributed Rate Limiting:** Move `ChatRateLimiter` from in-memory `ConcurrentHashMap` to Redis `INCR`/`EXPIRE` (or Lua sliding-window) so the 5 msgs / 10s limit is enforced globally across all nodes.
5. **Static Frontend Edge CDN:** Serve Vite `dist/` from Vercel/Cloudflare CDN so static assets never hit the backend origin.
