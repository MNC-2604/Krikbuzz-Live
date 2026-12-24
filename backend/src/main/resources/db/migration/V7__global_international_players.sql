ALTER TABLE players ADD COLUMN IF NOT EXISTS is_international BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE players ADD COLUMN IF NOT EXISTS gender VARCHAR(16);
ALTER TABLE players ADD COLUMN IF NOT EXISTS active_status VARCHAR(20);
ALTER TABLE players ADD COLUMN IF NOT EXISTS cached_total_matches INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS cached_total_runs INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS cached_total_wickets INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS cached_formats VARCHAR(80);
ALTER TABLE players ADD COLUMN IF NOT EXISTS last_intl_match_date VARCHAR(20);

CREATE INDEX IF NOT EXISTS idx_players_intl_country_matches
    ON players (is_international, country, cached_total_matches DESC);
CREATE INDEX IF NOT EXISTS idx_players_name_lower
    ON players (LOWER(name));

-- Populate cached aggregates from player_format_stats (idempotent)
UPDATE players p
SET
    cached_total_matches = COALESCE(agg.total_matches, 0),
    cached_total_runs = COALESCE(agg.total_runs, 0),
    cached_total_wickets = COALESCE(agg.total_wickets, 0),
    cached_formats = agg.formats
FROM (
    SELECT
        s.player_id,
        SUM(CASE WHEN s.stat_group = 'BATTING' THEN s.matches ELSE 0 END) AS total_matches,
        SUM(CASE WHEN s.stat_group = 'BATTING' THEN s.runs ELSE 0 END) AS total_runs,
        SUM(CASE WHEN s.stat_group = 'BOWLING' THEN s.wickets ELSE 0 END) AS total_wickets,
        STRING_AGG(DISTINCT UPPER(s.format), ',' ORDER BY UPPER(s.format)) AS formats
    FROM player_format_stats s
    GROUP BY s.player_id
) agg
WHERE p.id = agg.player_id;

-- Derive international status, primary national team, gender, and active/retired status from Cricsheet international performances
UPDATE players p
SET
    is_international = TRUE,
    last_intl_match_date = intl.last_date,
    active_status = CASE
        WHEN intl.last_date >= '2024-01-01' THEN 'ACTIVE'
        WHEN intl.last_date IS NOT NULL AND intl.last_date <> '' THEN 'RETIRED'
        ELSE p.active_status
    END,
    gender = COALESCE(p.gender, intl.derived_gender),
    country = CASE
        WHEN (p.country IS NULL OR p.country IN ('Registered', 'Unknown', '')) AND intl.primary_team IS NOT NULL
            THEN intl.primary_team
        ELSE p.country
    END
FROM (
    SELECT
        pmp.player_id,
        MAX(pmp.match_date) AS last_date,
        CASE
            WHEN BOOL_OR(LOWER(COALESCE(pmp.tournament, '')) LIKE '%women%' OR LOWER(pmp.team_played_for) LIKE '%women%')
                THEN 'Women'
            ELSE 'Men'
        END AS derived_gender,
        (
            SELECT p2.team_played_for
            FROM player_match_performances p2
            WHERE p2.player_id = pmp.player_id
              AND UPPER(p2.format) IN ('TEST', 'ODI', 'T20I')
              AND p2.team_played_for IN (
                  'India', 'Australia', 'England', 'Pakistan', 'New Zealand',
                  'South Africa', 'Sri Lanka', 'Bangladesh', 'Afghanistan',
                  'West Indies', 'Ireland', 'Zimbabwe', 'Scotland', 'Netherlands',
                  'Namibia', 'Nepal', 'Oman', 'United Arab Emirates', 'UAE',
                  'United States of America', 'USA', 'Canada', 'Kenya', 'Hong Kong',
                  'Papua New Guinea', 'Bermuda'
              )
            GROUP BY p2.team_played_for
            ORDER BY COUNT(*) DESC
            LIMIT 1
        ) AS primary_team
    FROM player_match_performances pmp
    WHERE UPPER(pmp.format) IN ('TEST', 'ODI', 'T20I')
    GROUP BY pmp.player_id
) intl
WHERE p.id = intl.player_id;
