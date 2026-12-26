# Krikbuzz Live — Global Cricket Intelligence Platform

**Krikbuzz Live** is a full-stack, responsive cricket intelligence, live match tracking, and fan engagement platform built for **India AI Open Round 2**. It pairs a 29-route **React 18 + TypeScript + Tailwind CSS** frontend with a **Java 21 + Spring Boot 3.4** backend, **Neon PostgreSQL (Flyway V1–V9)**, **STOMP WebSockets**, **CricAPI** live fixture syncing, **Cricsheet + Wikidata** international player intelligence, and **n8n** workflow automation.

---

## Problem Statement & Objectives

Cricket fans and analysts often face fragmented tools: live scoreboards lack transparent data provenance, player career databases omit historical international depth, and community features (predictions, chat, AI Q&A) are disconnected from real-time match state.

**Krikbuzz Live** solves this with:
1. **Real-Time Match & Provenance Transparency:** Explicit `LIVE`, `DELAYED`, `DEMO`, and `PROVIDER_UNAVAILABLE` badges so users always know whether data comes from CricAPI/Neon PostgreSQL or the local Variable Demo Stream.
2. **Global International Player Intelligence:** Indexes **8,548** international players across **110** countries (`5,632` Men's, `2,916` Women's) from Cricsheet (`ODC-By`), enriched on-demand with Wikidata (`CC0`) and Wikimedia Commons biographies.
3. **Interactive Community & AI:** Stateless JWT authentication, server-validated over-by-over predictions, deterministic leaderboards, rate-limited & moderated fan chat over STOMP WebSockets, and grounded match Q&A (`Ask the Match` + English/Telugu Voice Orb).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18.3, TypeScript 5.6, Vite 6.0, Tailwind CSS 3.4, React Router 6.28, `@stomp/stompjs` 7.5 |
| **Backend** | Java 21, Spring Boot 3.4.1 (Web, Data JPA, Security, WebSocket, Validation), JJWT 0.12.6, Maven Wrapper |
| **Database** | Neon PostgreSQL, Flyway (`V1`–`V9`), H2 in-memory (test profile only) |
| **External Data & AI** | CricketData / CricAPI (100 hits/day free quota), Cricsheet (`ODC-By`), Wikidata (`CC0`) / Wikimedia Commons, Google Gemini (`gemini-2.0-flash`, optional with `rule-based-fallback`) |
| **Automation & QA** | n8n Community Edition, Node Test Runner (`node --test`), JUnit 5 + MockMvc, Playwright Chromium |

---

## Architecture Overview

```text
[CricketData / CricAPI] ──(100 hits/day)──┐
[Cricsheet & Wikidata]  ─────────────────┼──▶ [Spring Boot 3.4 Backend (Java 21)]
[n8n Scheduled Sync]    ──POST /sync─────┘         │                    │
                                      Flyway + JPA │                    │ STOMP (/ws-cricket)
                                                   ▼                    ▼
                                          [Neon PostgreSQL]    [React + Vite Frontend (29 Routes)]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) for the complete system and file-by-file breakdown.

---

## Main Features

- **29 Responsive Routes:** Desktop (`1440px`, `1280px`), tablet (`768px`), and mobile (`390px`, `360px`) layouts with Light, Dark, and System Default themes in the Royal Blue + Vibrant Orange palette.
- **Live Match Centre (`/live-matches`) & Explorer (`/match-explorer`):** Hydrates synced fixtures from PostgreSQL (`GET /api/matches`) and subscribes to `/topic/matches/updates` and `/topic/matches/{matchId}/deliveries`.
- **Persisted Scorecards (`/match-analytics`):** Displays innings, extras, batting, and bowling cards stored in `innings` and `provider_scorecard_entries`.
- **International Player Universe (`/international-players`, `/player-profile`):** Paginated search/filtering across 8,548 players, format stats (`TEST`/`ODI`/`T20I`), match history, and on-demand Wikidata biography enrichment.
- **Predictions & Leaderboard (`/predictions`, `/leaderboard`):** Lock `0-5`, `6-10`, or `11+` run buckets before an over starts; deterministic server-side scoring and ranking.
- **Moderated Fan Chat (`/fan-chat`):** Rate-limited (5 messages / 10s -> `429`), moderated (`422` on violations), and broadcast in real time via `/topic/matches/{matchId}/chat`.
- **Ask Krikbuzz AI (`/ask-ai`):** Full-screen Voice Orb (English & Telugu) and grounded match Q&A (`POST /api/matches/{matchId}/ask`) with explicit `aiGenerated` and `source` attribution.

---

## Quick Start (Frontend & Backend Setup)

### Prerequisites
- **Node.js 20+** (verified on `v24.15.0`) and `npm`
- **Java 21** (verified on Eclipse Adoptium `21.0.13`)
- **PostgreSQL / Neon PostgreSQL** (`DATABASE_URL` in `.env.local`)

### 1. Environment Variables (`.env.local`, Git-ignored)
Never commit credentials or API keys. Configure `.env.local` in the project root:
```env
DATABASE_URL=postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require
CRICAPI_ENABLED=true
CRICAPI_API_KEY=<your-cricapi-key>
CRICAPI_SYNC_SECRET=<random-shared-secret-for-n8n>
GEMINI_ENABLED=false
```

### 2. Start Backend (`http://localhost:8080`)
```powershell
cd backend
.\mvnw.cmd package -DskipTests
cd ..
# Export DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET, CRICAPI_* (see docs/SETUP_GUIDE.md)
java -jar backend\target\krikbuzz-live-backend-0.1.0-SNAPSHOT.jar
```
Flyway automatically applies migrations `V1`–`V9` on startup.

### 3. Start Frontend (`http://localhost:5173`)
```powershell
npm install
npm run dev
```

For full step-by-step instructions (including n8n setup), see [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md).

---

## Authentication, WebSocket & AI Overview

- **Authentication:** `POST /api/auth/signup` assigns `FAN` role and hashes passwords with BCrypt; `POST /api/auth/login` returns a stateless HMAC-SHA256 JWT (`Authorization: Bearer <token>`). Admin/sync endpoints require `ROLE_ADMIN` or `X-Sync-Secret`.
- **WebSocket (`/ws-cricket`):** STOMP topics `/topic/matches/updates`, `/topic/matches/{matchId}/score`, `/topic/matches/{matchId}/deliveries`, `/topic/matches/{matchId}/commentary`, `/topic/matches/{matchId}/chat`, plus `/app/matches/{matchId}/replay`.
- **AI Integration:** When `GEMINI_ENABLED=true` and `GEMINI_API_KEY` is set, Gemini 2.0 Flash powers commentary, Ask the Match, player intelligence, and chat moderation. By default (`GEMINI_ENABLED=false`), all AI endpoints run on their deterministic `rule-based-fallback` without fabricating unknown match facts.

---

## Testing & Build

```powershell
# Backend tests (27/27 JUnit + MockMvc tests on H2)
cd backend; .\mvnw.cmd test

# Frontend typecheck, unit tests (23/23), and production build
npm run typecheck
npm test
npm run build
```

See [docs/TESTING_GUIDE.md](docs/TESTING_GUIDE.md) for Playwright E2E and live API verification.

---

## Known Limitations

1. **CricAPI Free-Plan Ball-by-Ball (`match_bbb`):** Tested free-tier fixtures return `bbbEnabled=false`; `/live-matches` defaults to the clearly labelled Variable Demo Stream unless live deliveries are pushed to Spring Boot.
2. **Gemini AI Disabled by Default:** `GEMINI_ENABLED=false` unless `GEMINI_API_KEY` is provided in the runtime environment; responses transparently report `source: "rule-based-fallback"`.
3. **n8n Local Daemon:** n8n workflows in `n8n/workflows/` require starting `n8n start` separately for scheduled background polling.

---

## Documentation Index

- [Project Structure (File-by-File)](PROJECT_STRUCTURE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API & WebSocket Documentation](docs/API_DOCUMENTATION.md)
- [Database Schema & Migrations](docs/DATABASE_SCHEMA.md)
- [Setup Guide](docs/SETUP_GUIDE.md)
- [Testing Guide](docs/TESTING_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Cricket Data Audit](docs/CRICKET_DATA_AUDIT.md)
- [Contributing](CONTRIBUTING.md)
