# Krikbuzz Live — Cricket Data Source Investigation & Coverage Audit

## Phase 1: Data Source Investigation

| Source | License & Attribution | Data Formats | Coverage | Cost / Quota | Verdict |
|---|---|---|---|---|---|
| **Cricsheet** (`cricsheet.org`) | **Open Data Commons Attribution License (ODC-By)** for JSON/YAML/CSV & `people.csv`; CC-BY 4.0 for XML. Requires attribution to Cricsheet. | Official JSON zips (`tests_json.zip`, `odis_json.zip`, `t20s_json.zip`, `ipl_json.zip`), `people.csv` registry | Historical ball-by-ball for Test, ODI, T20I, IPL, and major domestic leagues; updated after matches conclude | **$0 / Free** (no API key, no rate limit) | **SELECTED** for historical player career stats & match history |
| **CricketData / CricAPI** (`api.cricapi.com/v1`) | Commercial API with Lifetime Free developer tier | REST JSON | Live/current matches, `match_scorecard`, `countries`, basic `players` / `players_info` | **$0 / 100 hits/day** | **RETAINED** for live matches, scorecards & player bio/photos |
| **Unofficial Scraper APIs** (ESPNcricinfo/Cricbuzz scrapers) | MIT code, but scrapes proprietary sites | Unofficial JSON | Varies | Free, violates upstream TOS | **REJECTED** |
| **Paid Commercial APIs** (Sportmonks, Sportradar) | Commercial license | REST / WebSocket | Full live & historical | Paid subscription | **REJECTED** (zero-cost constraint) |

## Phase 2: Data Coverage Audit

| Career History Category | CricAPI Free Tier | Cricsheet (ODC-By) | Implementation Strategy |
|---|---|---|---|
| **Player Identity & Registry** | Partial (`id`, `name`, `country`, `playerImg` when present) | `people.csv` (`identifier`, `name`, `unique_name`, `key_cricinfo`, etc.) | Normalize on `cricsheet_id` + `name` in Neon `players` |
| **Format-Wise Batting & Bowling Stats** (`Test`, `ODI`, `T20I`, `IPL`, `Domestic`) | Missing on many profiles | **Complete** (aggregated from real ball-by-ball innings in Cricsheet JSON) | Compute & persist in `player_format_stats` |
| **Fielding Stats** (Catches, Stumpings, Run-outs) | Unavailable | **Complete** (derived from `wickets` fielding entries in Cricsheet JSON) | Compute & persist in `player_format_stats` |
| **Match-by-Match History** (Opponent, Date, Tournament, Format, Result, Perf) | Only recent synced `match_scorecard` | **Complete** for all imported Cricsheet matches | Persist in `player_match_performances` |
| **Debut Dates** | Unavailable | First recorded Cricsheet match date (explicitly labelled; not claimed as board debut if pre-Cricsheet) | Show first recorded match date + honest provenance note |
| **Teams Represented & Periods** | Unavailable | **Derived** (`team_played_for`, `MIN(match_date)`–`MAX(match_date)`) from Cricsheet appearances | Derived from `player_match_performances` |
| **Awards & Milestones** | Unavailable | `info.player_of_match` awards + 50s, 100s, 4W, 5W milestones | Derived from Cricsheet JSON & stats |
| **Career Progression Graphs** | Unavailable | Year/match-by-match runs & wickets from `player_match_performances` | Rendered from real Neon rows |
