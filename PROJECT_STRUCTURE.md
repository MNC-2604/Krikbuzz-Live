# Krikbuzz Live — Project Structure & File-by-File Guide

This document maps every important folder and file in **Krikbuzz Live** so any developer, reviewer, or AI coding agent can immediately locate where each feature, API, database migration, test, or UI screen is implemented.

---

## Top-Level Directory Layout

| Path | Purpose |
|---|---|
| `src/` | React 18 + TypeScript + Tailwind CSS frontend application (29 routes, components, contexts, services). |
| `backend/` | Java 21 + Spring Boot 3.4.1 REST API, STOMP WebSocket server, JPA entities, Flyway V1–V9 migrations, and JUnit/MockMvc tests. |
| `tests/` | Frontend Node unit tests (`node --test`) and Playwright E2E responsive/route audit script. |
| `n8n/workflows/` | Self-hosted n8n Community Edition JSON workflows for health monitoring and scheduled CricAPI sync. |
| `docs/` | Technical documentation (`ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `SETUP_GUIDE.md`, `TESTING_GUIDE.md`, `DEPLOYMENT_GUIDE.md`, `CRICKET_DATA_AUDIT.md`) and `screenshots/`. |
| `design/` | Stitch UI HTML/PNG design reference screens (`design/stitch-prototypes/`, 56 folders) and `krikbuzz_live_brand_design_system.md`. |
| `package.json` | Frontend dependencies and npm scripts (`dev`, `build`, `preview`, `typecheck`, `test`). |
| `vite.config.ts` | Vite 6 bundler configuration with `@` path alias to `src/`. |
| `tailwind.config.js` | Tailwind CSS configuration preserving the Royal Blue + Vibrant Orange theme tokens and light/dark palettes. |
| `tsconfig.json` | TypeScript compiler configuration (`strict: true`, `@/*` path mapping). |
| `index.html` | Single-page application HTML entry point. |
| `neon.ts` | Neon branch/config declaration (`@neon/config/v1`). |
| `README.md` | Main project overview, setup, features, and documentation index. |
| `PROJECT_STRUCTURE.md` | This file-by-file reference guide. |
| `CONTRIBUTING.md` | Contribution, coding standards, and verification guidelines. |
| `FINAL_SUBMISSION_CHECKLIST.md` | India AI Open Round 2 audit summary checklist. |

---

## 1. Frontend (`src/`)

### Entry & Routing
- `src/main.tsx` — React DOM root mount (`React.StrictMode`) rendering `App`.
- `src/App.tsx` — Wraps the app in `ThemeProvider`, `AuthProvider`, `AppProvider`, `BrowserRouter`, and `ScreenShell`; defines all **29** application routes (`/`, `/dashboard`, `/live-matches`, `/match-analytics`, `/match-explorer`, `/formats`, `/international`, `/domestic`, `/mens-womens`, `/youth-junior`, `/club-academy`, `/tournaments`, `/countries`, `/records`, `/player-universe`, `/international-players`, `/players`, `/player-profile`, `/player-comparison`, `/head-to-head`, `/ai-player-intelligence`, `/predictions`, `/leaderboard`, `/fan-chat`, `/ask-ai`, `/my-cricket`, `/news`, `/automation-sync`, `/settings`).
- `src/index.css` — Global Tailwind directives and custom utility styles.
- `src/vite-env.d.ts` — Vite client environment type declarations.

### Contexts (`src/context/`)
- `src/context/ThemeContext.tsx` — Manages `light`, `dark`, and `system` theme state persisted in `localStorage` (`krikbuzz-theme`).
- `src/context/AuthContext.tsx` — Manages JWT session state, user profile, signup, login, logout, and auth modal triggers; interacts with `apiClient.ts` and `AuthModal.tsx`.
- `src/context/AppContext.tsx` — Central application state: hydrates matches from `GET /api/matches`, subscribes to `/topic/matches/updates` via `stompClient.ts`, falls back to `MOCK_MATCHES` when offline, and manages alerts, followed teams/players, and toasts.

### Reusable UI Components (`src/components/`)
- `src/components/ScreenShell.tsx` — Shared responsive page layout wrapping `TopNav`, `SimulatedBanner`, main content, and `MobileBottomNav`.
- `src/components/TopNav.tsx` — Desktop/tablet top navigation bar with Royal Blue + Vibrant Orange branding, grouped dropdown menus, search trigger, alerts trigger, theme toggle, and auth status.
- `src/components/MobileBottomNav.tsx` — Mobile bottom navigation bar for narrow viewports (`< md`).
- `src/components/SimulatedBanner.tsx` — Displays explicit data provenance badges (`LIVE`, `DELAYED`, `DEMO`, `PROVIDER_UNAVAILABLE`).
- `src/components/MatchCard.tsx` — Reusable match summary card showing teams, scores, overs, status, format, and data provenance badge.
- `src/components/BallByBallLiveCentre.tsx` — Real-time ball-by-ball commentary and scoreboard panel supporting both Spring Boot STOMP WebSocket mode and the clearly labelled Variable Demo Stream.
- `src/components/DeliveryBadge.tsx` — Visual pill badge for delivery outcomes (`0`, `1`, `4`, `6`, `W`, `WD`, `NB`).
- `src/components/BrandLogo.tsx` — Krikbuzz Live SVG/brand logo mark.
- `src/components/AuthModal.tsx` — Sign-in / sign-up modal dialog connected to `AuthContext`.
- `src/components/GlobalSearchModal.tsx` — Keyboard-accessible (`Escape` to close) global search modal across matches, players, routes, countries, and tournaments.
- `src/components/AlertsDrawer.tsx` — Slide-over notifications/alerts drawer.

### Pages (`src/pages/`) — 29 Routes
- **Home & Overview:**
  - `src/pages/GlobalCricketHomePage.tsx` (`/`) — Global cricket home feed with live/upcoming/result filters and match cards.
  - `src/pages/DashboardPage.tsx` (`/dashboard`) — Platform overview dashboard.
  - `src/pages/MyCricketPage.tsx` (`/my-cricket`) — Personalized followed teams, players, and reminders.
  - `src/pages/NewsHighlightsPage.tsx` (`/news`) — Cricket news and highlights feed (`MOCK_NEWS`).
  - `src/pages/SettingsPage.tsx` (`/settings`) — Theme switcher (`Light Mode`, `Dark Mode`, `System Default`) and user preferences.
- **Live Matches & Analytics:**
  - `src/pages/LiveMatchesPage.tsx` (`/live-matches`) — Live match selector + `BallByBallLiveCentre`.
  - `src/pages/MatchAnalyticsPage.tsx` (`/match-analytics`) — Persisted Neon PostgreSQL batting/bowling scorecards and match analytics charts.
  - `src/pages/GlobalMatchExplorerPage.tsx` (`/match-explorer`) — Filterable explorer across synced CricAPI and demo fixtures.
- **Cricket Categories & Formats:**
  - `src/pages/FormatExplorerPage.tsx` (`/formats`) — Format breakdown (Test, ODI, T20I, T20).
  - `src/pages/InternationalCricketPage.tsx` (`/international`) — International cricket fixtures and series.
  - `src/pages/DomesticCricketPage.tsx` (`/domestic`) — Domestic leagues and first-class cricket.
  - `src/pages/MensWomensCricketPage.tsx` (`/mens-womens`) — Men's and Women's cricket coverage.
  - `src/pages/YouthJuniorCricketPage.tsx` (`/youth-junior`) — U19 and youth cricket.
  - `src/pages/ClubAcademyPage.tsx` (`/club-academy`) — Club and academy cricket.
  - `src/pages/TournamentsPage.tsx` (`/tournaments`) — Major ICC and franchise tournaments (`MOCK_TOURNAMENTS`).
  - `src/pages/CountriesPage.tsx` (`/countries`) — Cricket-playing nations backed by `/api/countries`.
  - `src/pages/RecordsPage.tsx` (`/records`) — Cricket records (`MOCK_RECORDS`).
- **Player Universe & Profiles:**
  - `src/pages/PlayerUniversePage.tsx` (`/player-universe`) — Player discovery hub.
  - `src/pages/InternationalPlayersPage.tsx` (`/international-players`) — Paginated directory of 8,548 international players across 110 countries (`/api/players/international`) with format, gender, and activity filters.
  - `src/pages/PlayerPerformancePage.tsx` (`/players`) — Player performance listing (`/api/players`).
  - `src/pages/PlayerProfilePage.tsx` (`/player-profile`) — Detailed player profile with Wikidata/Wikimedia biography, format stats, and Cricsheet match history (`/api/players/{playerId}`).
  - `src/pages/PlayerComparisonPage.tsx` (`/player-comparison`) — Side-by-side player comparison.
  - `src/pages/HeadToHeadPage.tsx` (`/head-to-head`) — Team and player head-to-head matchups.
  - `src/pages/AiPlayerIntelligencePage.tsx` (`/ai-player-intelligence`) — AI-assisted player scouting report (`/api/players/{playerId}/ai-intelligence`).
- **Community, Predictions & AI:**
  - `src/pages/PredictionsPage.tsx` (`/predictions`) — Over-by-over run bucket (`0-5`, `6-10`, `11+`) prediction locking (`/api/matches/{matchId}/predictions`).
  - `src/pages/LeaderboardPage.tsx` (`/leaderboard`) — Deterministic prediction points leaderboard (`/api/leaderboard`).
  - `src/pages/FanChatPage.tsx` (`/fan-chat`) — Real-time WebSocket + REST moderated fan chat rooms (`/api/matches/{matchId}/chat`).
  - `src/pages/AskAiPage.tsx` (`/ask-ai`) — Full-screen Voice Orb & text assistant (English & Telugu) supporting live match Q&A (`/api/matches/{matchId}/ask`), player lookup, and smart navigation.
- **System & Sync:**
  - `src/pages/AutomationSyncPage.tsx` (`/automation-sync`) — Displays Spring Boot health, Neon DB connectivity, CricAPI quota (`hitsUsedToday / 100`), and manual/n8n sync status.

### Frontend Services & Types (`src/services/`, `src/types/`, `src/data/`)
- `src/services/apiClient.ts` — HTTP client with base URL resolution (`resolveApiBaseUrl`), automatic `Authorization: Bearer <jwt>` injection, and typed `ApiError` handling (`401`, `403`, `404`, `422`, `429`).
- `src/services/cricketApi.ts` — Typed wrapper functions for all backend REST endpoints (`/api/health`, `/api/provider/*`, `/api/auth/*`, `/api/matches/*`, `/api/players/*`, `/api/predictions/*`, `/api/leaderboard/*`, `/api/chat/*`, `/api/historical/*`).
- `src/services/stompClient.ts` — `@stomp/stompjs` WebSocket client connecting to `/ws-cricket` with subscription helpers.
- `src/services/ballByBallService.ts` — Cricket rules engine for the Variable Demo Stream and real-live delivery state (extras, over completion, strike rotation, Fall of Wickets, target chase, tie/all-out detection, `replaySince` deduplication).
- `src/services/voiceAssistantService.ts` — Intent classifier (`PLAYER_LOOKUP`, match count, navigation), English/Telugu small-talk & speech synthesis/recognition helpers, and conversation history persistence.
- `src/services/storageService.ts` — `localStorage` persistence helpers for theme, auth token, and user preferences.
- `src/types/cricket.ts` — Shared TypeScript interfaces for matches, innings, deliveries, players, predictions, chat, and provider status.
- `src/data/mockCricketData.ts` — Offline fallback demo datasets (`MOCK_MATCHES`, `MOCK_PLAYERS`, `MOCK_TOURNAMENTS`, `MOCK_RECORDS`, `MOCK_NEWS`).

---

## 2. Backend (`backend/`)

### Build & Configuration
- `backend/pom.xml` — Maven configuration (Spring Boot 3.4.1, Java 21, PostgreSQL, Flyway, JJWT 0.12.6, H2 test scope, `maven-surefire-plugin` with `byte-buddy-agent` `-javaagent` for Java 21 test reliability).
- `backend/mvnw.cmd`, `backend/.mvn/` — Maven Wrapper.
- `backend/src/main/java/com/krikbuzz/live/KrikbuzzLiveApplication.java` — Spring Boot main entry point (`@EnableAsync`, `@EnableScheduling`).
- `backend/src/main/resources/application.yml` — Base configuration (PostgreSQL datasource via env vars, CORS, JWT, Gemini moderation/AI flags, CricAPI settings).
- `backend/src/main/resources/application-dev.yml` — Dev profile (Flyway enabled, `ddl-auto: validate`).
- `backend/src/main/resources/application-prod.yml` — Production profile (`ddl-auto: validate`).

### Config & Security (`config/`, `security/`)
- `backend/src/main/java/com/krikbuzz/live/config/SecurityConfig.java` — Stateless JWT security filter chain, BCrypt password encoder, public vs authenticated vs `ADMIN` route rules.
- `backend/src/main/java/com/krikbuzz/live/config/CorsConfig.java` — Configures allowed origins (`CORS_ALLOWED_ORIGINS`) for REST and WebSocket.
- `backend/src/main/java/com/krikbuzz/live/config/WebSocketConfig.java` — STOMP WebSocket broker configuration (`/ws-cricket` endpoint, `/topic` broker, `/app` application prefix).
- `backend/src/main/java/com/krikbuzz/live/security/JwtService.java` — Generates and validates HMAC-SHA256 JWTs (`jjwt` 0.12.6).
- `backend/src/main/java/com/krikbuzz/live/security/JwtAuthenticationFilter.java` — Extracts `Bearer` tokens and populates `SecurityContextHolder`.

### REST & WebSocket Controllers (`controller/`)
- `HealthController.java` — `GET /api/health` (service status, active profile, DB connectivity, `/ws-cricket` contract).
- `AuthController.java` — `POST /api/auth/signup`, `POST /api/auth/login`.
- `ProtectedDemoController.java` — `GET /api/users/me`, `GET /api/admin/status` (role verification endpoints).
- `ProviderController.java` — `GET /api/provider/status`, `POST /api/provider/sync` (guarded by `ADMIN` JWT or `X-Sync-Secret`).
- `MatchController.java` — `GET /api/matches`, `GET /api/matches/{matchId}`, `GET /api/matches/{matchId}/scorecard`, `GET /api/matches/{matchId}/balls`, `POST /api/matches/{matchId}/deliveries`.
- `BallReplayWebSocketController.java` — STOMP `@MessageMapping("/matches/{matchId}/replay")` for missed delivery replay.
- `PlayerController.java` — `GET /api/players/international`, `POST /api/players/international/sync`, `GET /api/players`, `GET /api/players/{playerId}`, `POST /api/players/{playerId}/ai-intelligence`, `POST /api/players/import-cricsheet`, `GET /api/countries`.
- `HistoricalController.java` — `GET /api/historical/stats`, `GET /api/historical/matches`, `GET /api/historical/matches/{matchId}`, `GET /api/historical/teams`, `POST /api/historical/import-people`, `POST /api/historical/import-archive`, `POST /api/historical/rebuild-stats`.
- `PredictionController.java` — `POST /api/matches/{matchId}/predictions`, `GET /api/matches/{matchId}/predictions`, `GET /api/matches/{matchId}/my-prediction`.
- `LeaderboardController.java` — `GET /api/leaderboard`, `GET /api/leaderboard/me`.
- `FanChatController.java` — `GET /api/matches/{matchId}/chat`, `POST /api/matches/{matchId}/chat`, `GET /api/chat/my-messages`.
- `AiController.java` — `GET /api/matches/{matchId}/commentary`, `POST /api/matches/{matchId}/ask`.

### Services & External Providers (`service/`, `provider/`)
- `provider/CricketProviderAdapter.java`, `provider/CricApiProviderAdapter.java`, `provider/CricketProviderDtos.java`, `provider/ProviderDataState.java` — CricAPI HTTP client (`currentMatches`, `match_info`, `match_scorecard`, `match_bbb`) with 100 hits/day quota tracking and `LIVE`/`DELAYED`/`DEMO`/`PROVIDER_UNAVAILABLE` states.
- `provider/CricketProviderSyncService.java` — Syncs provider fixtures, scorecards, and deliveries into PostgreSQL and broadcasts over STOMP.
- `service/AuthService.java` — Signup (`FAN` role enforcement, BCrypt hashing) and login.
- `service/MatchService.java`, `service/BallDeliveryService.java` — Match queries, scorecard assembly, delivery persistence, innings progression, and prediction settlement.
- `service/PlayerService.java`, `service/PlayerBiographyService.java`, `service/GlobalPlayerSyncService.java` — International player directory, Wikidata/Wikimedia Commons biography enrichment, and country coverage.
- `service/CricsheetIngestionService.java`, `service/CricsheetBulkImporter.java` — Cricsheet people/archive ingestion and career stats aggregation.
- `service/PredictionService.java` — Over prediction validation, locking, scoring, and deterministic leaderboard ranking.
- `service/FanChatService.java`, `service/ChatModerationService.java`, `service/ChatRateLimiter.java` — Per-user sliding-window rate limiting (5 msgs / 10s), Gemini/rule-based moderation, and STOMP broadcast.
- `service/GeminiClientService.java`, `service/AiCommentaryService.java`, `service/AskMatchService.java`, `service/AiPlayerIntelligenceService.java` — Gemini API integration with transparent `rule-based-fallback` when `GEMINI_ENABLED=false`.

### Persistence (`entity/`, `repository/`, `dto/`, `db/migration/`)
- **Entities & Repositories:** `UserEntity`, `MatchEntity`, `InningsEntity`, `BallDeliveryEntity`, `ProviderScorecardEntryEntity`, `PredictionEntity`, `ChatMessageEntity`, `AiCommentaryEntity`, `PlayerEntity`, `PlayerFormatStatEntity`, `PlayerMatchPerformanceEntity`, `HistoricalMatchEntity`, `CountryCacheEntity` + matching Spring Data JPA `*Repository` interfaces.
- **DTOs:** `AuthDtos.java`, `MatchDtos.java`, `PlayerDtos.java`, `PredictionDtos.java`, `ChatDtos.java`, `AiDtos.java`.
- **Flyway Migrations (`backend/src/main/resources/db/migration/`):** `V1__init_schema.sql` through `V9__transparent_activity_classification.sql`.

---

## 3. Tests (`tests/` & `backend/src/test/`)
- `tests/apiClient.test.ts` — Unit tests for `apiClient.ts` (base URL resolution, JWT header injection, HTTP error handling).
- `tests/ballByBallService.test.ts` — Unit tests for cricket rules (extras, over rotation, wickets, chase completion, ties, `replaySince` deduplication).
- `tests/voiceAssistantService.test.ts` — Unit tests for Voice AI intent classification, player resolution, match summary, and navigation detection.
- `tests/playwright-qa.mjs` — Playwright Chromium script auditing routes, viewports, overflow, theme switching, fan chat, and live commentary.
- `backend/src/test/java/com/krikbuzz/live/*.java` — 8 Spring Boot integration test classes (`27` tests total) running against H2 (`application-test.yml`).

---

## 4. Automation & Documentation (`n8n/`, `docs/`, `design/`)
- `n8n/workflows/krikbuzz-backend-health-monitor.json` — 5-minute health monitor workflow.
- `n8n/workflows/krikbuzz-live-match-sync.json` — 15-minute quota-aware CricAPI sync workflow.
- `docs/` — `ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `SETUP_GUIDE.md`, `TESTING_GUIDE.md`, `DEPLOYMENT_GUIDE.md`, `CRICKET_DATA_AUDIT.md`, and `screenshots/`.
- `design/` — `krikbuzz_live_brand_design_system.md` and `stitch-prototypes/` (56 desktop/mobile Stitch UI reference folders).
