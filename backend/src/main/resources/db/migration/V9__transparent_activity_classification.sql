UPDATE players
SET active_status = CASE
    WHEN last_intl_match_date IS NOT NULL AND last_intl_match_date >= '2024-01-01' THEN 'RECENTLY_ACTIVE'
    WHEN last_intl_match_date IS NOT NULL AND last_intl_match_date <> '' THEN 'HISTORICAL'
    ELSE 'EXHIBITION_ONLY'
END
WHERE is_international = TRUE;
