# Krikbuzz Live — Build & Deployment Guide

## 1. Production Build Artifacts

### Backend (Spring Boot Executable JAR)
```powershell
cd backend
.\mvnw.cmd clean package
# Output: backend/target/krikbuzz-live-backend-0.1.0-SNAPSHOT.jar
```

### Frontend (Static Bundle)
```powershell
npm ci
npm run build
# Output: dist/
```

---

## 2. Required Production Environment Variables

Configure these in your hosting environment (never commit secrets to Git):

| Variable | Required | Description |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | Yes | Set to `prod` in production. |
| `DB_URL` | Yes | PostgreSQL JDBC URL (`jdbc:postgresql://<host>/<db>?sslmode=require`). |
| `DB_USERNAME` | Yes | PostgreSQL username. |
| `DB_PASSWORD` | Yes | PostgreSQL password. |
| `JWT_SECRET` | Yes | HMAC-SHA256 signing secret (minimum 32 characters). |
| `CORS_ALLOWED_ORIGINS` | Yes | Comma-separated allowed frontend origins (e.g., `https://your-frontend.example.com`). |
| `SERVER_PORT` | No | HTTP port (default `8080`). |
| `CRICAPI_ENABLED` | No | `true` to enable CricAPI live fixture syncing. |
| `CRICAPI_API_KEY` | If enabled | CricketData / CricAPI key. |
| `CRICAPI_SYNC_SECRET` | If enabled | Shared secret for `X-Sync-Secret` header on `POST /api/provider/sync`. |
| `GEMINI_ENABLED` | No | `true` to enable Gemini 2.0 Flash AI calls (defaults to `false` / `rule-based-fallback`). |
| `GEMINI_API_KEY` | If enabled | Google Gemini API key. |
| `VITE_API_BASE_URL` | Frontend | Backend base URL when frontend and backend are hosted on separate origins. |

---

## 3. Database Migration Strategy

Flyway migrations `V1`–`V9` (`backend/src/main/resources/db/migration/`) run automatically on startup when `flyway.enabled=true` (`dev` profile) or can be applied prior to `prod` startup (`ddl-auto: validate` ensures schema parity).

---

## 4. Clean Source Archive (Submission Packaging)

To package a clean archive without `.env*`, `.neon`, `node_modules/`, `dist/`, or `backend/target/`:

```powershell
git archive --format=zip --output=../krikbuzz-live-india-ai-open-round2-organized.zip HEAD
```
