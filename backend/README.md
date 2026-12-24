# Krikbuzz Live — Backend Foundation (Java 21 + Spring Boot)

## Stack
- **Java:** 21
- **Framework:** Spring Boot 3.4.1 (Web, Data JPA, Security, WebSocket, Validation)
- **Database:** PostgreSQL (configured strictly via environment variables; H2 is used only in `test` profile)
- **Auth:** Stateless JWT (`jjwt` 0.12.6)
- **WebSocket:** Native Spring STOMP WebSocket at `/ws-cricket`

## Environment Variables
Do **not** hardcode credentials or secrets. Set these before running `dev` or `prod`:

| Variable | Description | Example |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | Active profile (`dev` or `prod`) | `dev` |
| `DB_URL` | PostgreSQL JDBC URL | `jdbc:postgresql://localhost:5432/krikbuzz_live` |
| `DB_USERNAME` | PostgreSQL username | `krikbuzz_user` |
| `DB_PASSWORD` | PostgreSQL password | *(secret)* |
| `JWT_SECRET` | HMAC-SHA256 signing key (`>= 32` chars) | *(secret)* |
| `CORS_ALLOWED_ORIGINS` | Comma-separated Vite frontend origins | `http://localhost:5173,http://localhost:4173` |
| `SERVER_PORT` | HTTP port | `8080` |

## Prerequisites to Run Locally
1. **Java 21** (installed at `C:\Users\remoc\AppData\Local\Programs\Eclipse Adoptium\jdk-21.0.13+9\bin\java.exe`).
2. **Apache Maven 3.9+** (not currently installed in `PATH` on this machine).
3. **PostgreSQL 15+** running on `localhost:5432` with database `krikbuzz_live` (not currently installed on this machine).
4. **Redis** (optional future cache/pub-sub; not currently installed on this machine).

## Running Backend Tests & Server
```powershell
cd backend
mvn test
mvn spring-boot:run
```

## API & WebSocket Contracts

### REST Endpoints
- `GET /api/health` *(Public)*
  - Returns `{ status, service, profile, timestamp, websocketEndpoint, databaseConfigured }`.
- `POST /api/auth/register` & `POST /api/auth/login` *(Planned — permitted in SecurityConfig)*
- Protected endpoints (`/api/**`) require `Authorization: Bearer <jwt>`.

### Native Spring WebSocket (STOMP)
- **Handshake Endpoint:** `/ws-cricket` (native WebSocket + SockJS fallback, CORS-enabled for Vite origins)
- **Subscribe Live Deliveries:** `/topic/matches/{matchId}/deliveries`
- **Replay Missed Deliveries:** `/app/matches/{matchId}/replay?sinceSequence={lastSequence}`

### JPA Entities & Repositories
- `UserEntity` (`users`) → `UserRepository`
- `MatchEntity` (`matches`) → `MatchRepository`
- `InningsEntity` (`innings`) → `InningsRepository`
- `BallDeliveryEntity` (`ball_deliveries`, unique `(match_id, sequence_number)`) → `BallDeliveryRepository`
- `PredictionEntity` (`predictions`) → `PredictionRepository`
- `ChatMessageEntity` (`chat_messages`) → `ChatMessageRepository`
