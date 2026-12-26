# Krikbuzz Live — Local Setup Guide

## Prerequisites

- **Node.js 20+** (verified on `v24.15.0`) and **npm**
- **Java 21** (verified on Eclipse Adoptium `21.0.13`)
- **PostgreSQL 15+** or **Neon PostgreSQL** database
- **Optional:** CricketData / CricAPI key (`CRICAPI_API_KEY`), Gemini API key (`GEMINI_API_KEY`), and `n8n` (`npm install -g n8n`)

---

## 1. Environment Configuration (`.env.local`)

Create `.env.local` in the repository root (this file is Git-ignored via `.gitignore`):

```env
DATABASE_URL=postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require
CRICAPI_ENABLED=true
CRICAPI_API_KEY=<your-cricapi-key>
CRICAPI_SYNC_SECRET=<random-shared-secret>
GEMINI_ENABLED=false
# GEMINI_API_KEY=<optional-gemini-key>
```

---

## 2. Backend Setup & Startup (Spring Boot on `:8080`)

Build the backend JAR (or run tests first):

```powershell
cd backend
.\mvnw.cmd package -DskipTests
cd ..
```

Export the PostgreSQL, JWT, and CricAPI environment variables from `.env.local` and start the JAR:

```powershell
$envLines = Get-Content .env.local
$rawUrl = (($envLines | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1) -replace '^DATABASE_URL=', '').Trim().Trim('"')
$uri = [System.Uri]$rawUrl; $u = $uri.UserInfo.Split(':', 2)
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

Verify health at `http://localhost:8080/api/health`.

---

## 3. Frontend Setup & Startup (Vite on `:5173`)

```powershell
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 4. Optional n8n Automation (`http://127.0.0.1:5678`)

```powershell
n8n import:workflow --input=n8n/workflows/krikbuzz-backend-health-monitor.json
n8n import:workflow --input=n8n/workflows/krikbuzz-live-match-sync.json
n8n start
```
