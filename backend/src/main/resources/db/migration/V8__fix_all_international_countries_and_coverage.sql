-- Resolve remaining 'Registered' / NULL international players to their actual national team
-- from Cricsheet international match appearances (TEST, ODI, T20I), not limited to a small list.
UPDATE players p
SET country = COALESCE(
    (
        SELECT p2.team_played_for
        FROM player_match_performances p2
        WHERE p2.player_id = p.id
          AND UPPER(p2.format) IN ('TEST', 'ODI', 'T20I')
          AND p2.team_played_for IS NOT NULL
          AND p2.team_played_for NOT IN ('ICC World XI', 'Africa XI', 'Asia XI', 'World-XI')
        GROUP BY p2.team_played_for
        ORDER BY COUNT(*) DESC, p2.team_played_for ASC
        LIMIT 1
    ),
    p.country
)
WHERE p.is_international = TRUE
  AND (p.country IS NULL OR p.country IN ('Registered', 'Unknown', '', 'ICC World XI', 'Africa XI', 'Asia XI'));

CREATE INDEX IF NOT EXISTS idx_players_intl_gender_status
    ON players (is_international, gender, active_status);
