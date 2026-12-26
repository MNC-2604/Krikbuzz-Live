# Krikbuzz Live — Database Schema & Flyway Migrations

**Database:** PostgreSQL (Neon PostgreSQL in `dev`/`prod`; H2 with `MODE=PostgreSQL` in `test` profile).  
**Migration Tool:** Flyway (`backend/src/main/resources/db/migration/`).  
**Hibernate Mode:** `ddl-auto: validate` in `dev` and `prod` (schema is strictly managed by Flyway SQL migrations).

---

## Flyway Migration History (`V1` – `V9`)

| Migration | File | Summary of Changes |
|---|---|---|
| **V1** | `V1__init_schema.sql` | Core tables: `users`, `matches`, `innings`, `ball_deliveries`, `predictions`, `chat_messages`, `ai_commentary`. |
| **V2** | `V2__provider_sync_columns.sql` | Adds CricAPI sync metadata columns to `matches`, `external_ball_key` deduplication on `ball_deliveries`, and `provider_scorecard_entries` table. |
| **V3** | `V3__player_universe_tables.sql` | Adds `players`, `player_format_stats`, `player_match_performances`, and `country_cache` tables. |
| **V4** | `V4__cricsheet_career_history.sql` | Extends player career and Cricsheet match performance columns for format-level aggregation. |
| **V5** | `V5__historical_matches_and_aliases.sql` | Adds `historical_matches` table and player name/alias indexing for Cricsheet bulk import. |
| **V6** | `V6__player_biography_fields.sql` | Adds Wikidata/Wikimedia biography columns (`full_name`, `date_of_birth`, `place_of_birth`, `height`, `player_img`, `biography_source`, debut dates, awards). |
| **V7** | `V7__global_international_players.sql` | Indexes and schema adjustments for global international player pagination and filtering (`8,548` players). |
| **V8** | `V8__fix_all_international_countries_and_coverage.sql` | Normalizes international country mappings across `110` countries and updates `country_cache` coverage. |
| **V9** | `V9__transparent_activity_classification.sql` | Adds transparent appearance-based activity classifications (`Recently Active (2024+)`, `Historical (Pre-2024)`, `Exhibition-only`). |

---

## Core Tables Overview

- **`users`**: User accounts (`id`, `username`, `email`, `password_hash`, `role` [`FAN`/`ADMIN`], `points`, `created_at`).
- **`matches`**: Live, upcoming, completed, and CricAPI-synced fixtures (`id`, `series`, `format`, `category`, `status`, `team_a_*`, `team_b_*`, `venue`, `start_time`, `data_state`, `external_id`, `bbb_enabled`).
- **`innings`**: Per-match innings totals (`match_id`, `innings_number`, `batting_team_code`, `total_runs`, `wickets`, `legal_balls`, `max_overs`, `target_runs`, `striker_name`, `non_striker_name`, `current_bowler_name`, `completed`).
- **`ball_deliveries`**: Ball-by-ball log with unique `(match_id, sequence_number)` and `external_ball_key` deduplication.
- **`provider_scorecard_entries`**: Persisted CricAPI batting/bowling scorecard rows per match/innings.
- **`predictions`**: User over-run predictions with unique constraint per `(user_id, match_id, innings_number, over_number)`.
- **`chat_messages`**: Moderated fan chat messages per match.
- **`ai_commentary`**: Stored delivery commentary with `ai_generated` and `source` provenance.
- **`players`**, **`player_format_stats`**, **`player_match_performances`**, **`historical_matches`**, **`country_cache`**: Global Cricsheet + Wikidata player universe and career history.
