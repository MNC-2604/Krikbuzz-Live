# Contributing to Krikbuzz Live

Thank you for contributing to **Krikbuzz Live**! Please follow these guidelines to keep the codebase clean, reliable, and submission-ready.

---

## Development Standards

1. **Preserve UI & Theme:** Keep the Royal Blue + Vibrant Orange design system (`tailwind.config.js`, `design/krikbuzz_live_brand_design_system.md`) and support Light, Dark, and System Default themes.
2. **Never Fabricate Cricket Data:** Real provider data (`LIVE` / `DELAYED`) must remain strictly separated from `DEMO` fallback data and clearly labelled in `SimulatedBanner` and `dataState` badges.
3. **Never Commit Secrets:** Do not commit `.env`, `.env.local`, `.neon`, API keys, database URLs, or JWT secrets. All secrets must be injected via environment variables.
4. **Database Changes:** All PostgreSQL schema changes must be added as sequential Flyway migrations (`V10__...sql`) in `backend/src/main/resources/db/migration/`. Never rely on `ddl-auto: update`.

---

## Required Checks Before Opening a PR / Committing

1. **Backend Tests:**
   ```powershell
   cd backend; .\mvnw.cmd test
   ```
   All 27+ tests must pass with `0` failures and `0` skipped tests.
2. **Frontend Typecheck, Unit Tests & Build:**
   ```powershell
   npm run typecheck
   npm test
   npm run build
   ```
3. **Responsive & Route Verification:**
   Verify all routes render cleanly on desktop (`1440px`, `1280px`), tablet (`768px`), and mobile (`390px`, `360px`) with zero horizontal overflow or console errors.
