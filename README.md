# Krikbuzz Live — Global Cricket Intelligence Platform

**Krikbuzz Live** is a full-stack, responsive cricket intelligence and live match platform built with **React + Vite + TypeScript + Tailwind CSS**, **Java 21 + Spring Boot 3.4**, **Neon PostgreSQL (Flyway)**, **Spring STOMP WebSockets**, **CricketData (CricAPI)**, and **self-hosted n8n Community Edition**.

---

## Key Capabilities

- **29 Preserved Stitch UI Routes:** Full desktop, tablet, and mobile responsive layouts with Light, Dark, and System Default themes, streamlined top navigation dropdowns, and `/international-players`.
- **Global International Cricket Player Database (`/international-players` & `/player-profile`):** Indexes **8,548** international players across **110** countries (**5,632** men's, **2,916** women's) from Cricsheet (`ODC-By`), enriched on-demand with verified biographies & portraits from **Wikidata (`CC0`)** and **Wikimedia Commons** (`Rohit Sharma`, `Virat Kohli`, `MS Dhoni`, and any international cricketer). Uses transparent appearance-based classifications (`Recently Active (2024+)`, `Historical (Pre-2024)`, `Exhibition-only`).
- **Ask Krikbuzz Voice Assistant (`/ask-ai`):** Full-screen Voice Orb interface supporting English & Telugu speech recognition/synthesis, real-time match counts (`Asia/Kolkata`), `PLAYER_LOOKUP` against Neon PostgreSQL, and automatic smart navigation.
- **Real Cricket Provider Integration (CricAPI Free Tier):** Syncs `currentMatches`, `match_info`, `match_scorecard`, and `match_bbb` (only when `bbbEnabled=true`) within the 100 hits/day free quota, persisting matches, innings, and scorecards in Neon PostgreSQL. *(Note: On the tested free-tier fixtures, `bbbEnabled=false`, so real CricAPI ball-by-ball was not available; `/live-matches` defaults to the clearly labelled Variable Demo Stream unless live deliveries are pushed to Spring Boot.)*
- **Clear Data Provenance Badges:** Distinguishes `LIVE`, `DELAYED`, `DEMO`, and `PROVIDER_UNAVAILABLE` across the header banner, match cards, analytics, and `/automation-sync`.
- **Real-Time WebSockets (`/ws-cricket`):** Broadcasts match updates (`/topic/matches/updates`, `/topic/matches/{matchId}/score`), ball deliveries (`/topic/matches/{matchId}/deliveries`), AI commentary (`/topic/matches/{matchId}/commentary`), and fan chat (`/topic/matches/{matchId}/chat`).
- **Auth, Predictions, Leaderboard, Fan Chat & Ask AI:** JWT + BCrypt authentication, server-derived over predictions, deterministic leaderboard rankings, rate-limited & moderated fan chat, and grounded match Q&A. *(With `GEMINI_ENABLED=false` by default, moderation and Ask Match run on their explicit `rule-based-fallback`.)*
- **n8n Automation:** Local workflows for 5-minute backend/Neon health monitoring and 15-minute quota-safe CricAPI match sync.

---

## Local Setup Instructions

### Prerequisites
- Node.js 20+ (verified on `v24.15.0`) and `npm`
- Java 21 (verified on Eclipse Adoptium `21.0.13`)
- Neon PostgreSQL database (`DATABASE_URL` in `.env.local`)
- Optional: CricketData/CricAPI free API key (`CRICAPI_API_KEY`), Gemini API key (`GEMINI_API_KEY`)
- Optional: `n8n` (`npm install -g n8n`, verified on `2.50.18`)

### 1. Environment Configuration (`.env.local`, Git-ignored)
Never commit credentials or API keys. Configure `.env.local` in the repository root:
```env
DATABASE_URL=postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require
CRICAPI_ENABLED=true
CRICAPI_API_KEY=<your-cricapi-key>
CRICAPI_SYNC_SECRET=<random-shared-secret-for-n8n>
```

### 2. Start Spring Boot Backend (`http://localhost:8080`)
```powershell
cd backend
.\mvnw.cmd package -DskipTests
cd ..
$envLines = Get-Content .env.local
$rawUrl = (($envLines | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1) -replace '^DATABASE_URL=', '').Trim().Trim('"')
$uri = [System.Uri]$rawUrl; $u = $uri.UserInfo.Split(':')
$env:DB_USERNAME = [System.Uri]::UnescapeDataString($u[0])
$env:DB_PASSWORD = [System.Uri]::UnescapeDataString($u[1])
$env:DB_URL = "jdbc:postgresql://$($uri.Host)$($uri.AbsolutePath)$($uri.Query)"
$env:SPRING_PROFILES_ACTIVE = "dev"
$env:CRICAPI_ENABLED = "true"
$env:CRICAPI_API_KEY = (($envLines | Where-Object { $_ -match '^CRICAPI_API_KEY=' } | Select-Object -First 1) -replace '^CRICAPI_API_KEY=', '').Trim()
$env:CRICAPI_SYNC_SECRET = (($envLines | Where-Object { $_ -match '^CRICAPI_SYNC_SECRET=' } | Select-Object -First 1) -replace '^CRICAPI_SYNC_SECRET=', '').Trim()
$bytes = New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
java -jar backend\target\krikbuzz-live-backend-0.1.0-SNAPSHOT.jar
```
Flyway automatically applies migrations `V1` through `V9` (`V1__init_schema.sql` through `V9__transparent_activity_classification.sql`) against Neon PostgreSQL.

### 3. Start React Frontend (`http://localhost:5173`)
```powershell
npm install
npm run dev
```

### 4. Start n8n Automation (`http://127.0.0.1:5678`)
Workflow definitions are stored in `n8n/workflows/`:
- `n8n/workflows/krikbuzz-backend-health-monitor.json`
- `n8n/workflows/krikbuzz-live-match-sync.json`
```powershell
n8n import:workflow --input=n8n/workflows/krikbuzz-backend-health-monitor.json
n8n import:workflow --input=n8n/workflows/krikbuzz-live-match-sync.json
n8n start
```

---

## Challenge Submission Summary & Demo Walkthrough

1. **System Health & Provider Freshness (`/automation-sync`):** Shows live Spring Boot + Neon DB connectivity, CricAPI state (`LIVE` / `DELAYED` / `PROVIDER_UNAVAILABLE`), daily hit quota (`hitsUsedToday / 100`), and endpoint latency.
2. **Global Match Explorer (`/match-explorer` & `/`):** Displays the 25 synced CricAPI fixtures persisted in Neon PostgreSQL alongside format/status/category filters.
3. **Global International Players (`/international-players` & `/player-profile`):** Browse 8,548 international players across 110 countries, filter by format (`TEST`/`ODI`/`T20I`), gender, and appearance classification, or ask `"Do you know Rohit Sharma?"` in Voice AI (`/ask-ai`) to open the verified biography & stats profile automatically.
4. **Real Persisted Scorecards (`/match-analytics`):** Selecting a synced fixture and opening **Batting & Bowling Card** renders the persisted Neon PostgreSQL innings, batters, and bowlers.
5. **Live Ball-by-Ball Centre (`/live-matches`):** Supports both real Spring Boot STOMP WebSocket mode (`/ws-cricket`) and clearly labelled Variable Demo Stream mode.
6. **Community & AI (`/predictions`, `/leaderboard`, `/fan-chat`, `/ask-ai`):** Sign up / log in as a `FAN` user, submit rate-limited moderated chat messages, lock over predictions, and query Voice AI / grounded match Q&A.

---

## Documentation Index
- [Architecture](docs/ARCHITECTURE.md)
- [API & WebSocket Contracts](docs/API.md)
- [Testing & QA Report](docs/TESTING_REPORT.md)
