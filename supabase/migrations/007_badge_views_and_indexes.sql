-- ============================================
-- Performance Optimization Migration: Additional Indexes & Badge Views
-- This migration adds:
-- 1. Additional composite indexes for common query patterns
-- 2. Database views for badge calculations (moves logic server-side)
-- ============================================

-- ============================================
-- 1. ADDITIONAL PERFORMANCE INDEXES
-- ============================================

-- Composite index for project filtering by date ranges (contribution graph, active projects)
CREATE INDEX IF NOT EXISTS idx_projects_assigned_completed_range 
ON projects(assigned_to, status, completed_at) 
WHERE status IN ('completed', 'approved') AND completed_at IS NOT NULL;

-- Composite index for monthly scoreboard queries (common lookup pattern)
CREATE INDEX IF NOT EXISTS idx_monthly_scores_lookup 
ON monthly_scores(year, month, employee_id, total_points DESC);

-- Composite index for yearly scoreboard queries
CREATE INDEX IF NOT EXISTS idx_yearly_scores_lookup 
ON yearly_scores(year, employee_id, total_points DESC);

-- Index for project date range queries (ongoing tasks by created_at)
CREATE INDEX IF NOT EXISTS idx_projects_ongoing 
ON projects(status, created_at DESC) 
WHERE status IN ('pending', 'in_progress');

-- Index for monthly targets lookups (badge calculations)
CREATE INDEX IF NOT EXISTS idx_monthly_targets_lookup 
ON monthly_targets(year, month, employee_id);

-- ============================================
-- 2. DATABASE VIEWS FOR BADGE CALCULATIONS
-- These views move complex filtering logic to the database level
-- ============================================

-- View: Completed monthly scores (excludes current month in current year)
-- Used for badge calculations that should only consider finished months
CREATE OR REPLACE VIEW completed_monthly_scores AS
SELECT 
    ms.*,
    RANK() OVER (PARTITION BY ms.year, ms.month ORDER BY ms.total_points DESC) as rank
FROM monthly_scores ms
WHERE ms.year >= 2026 
  AND (
    ms.year < EXTRACT(YEAR FROM CURRENT_DATE)::INT 
    OR (
      ms.year = EXTRACT(YEAR FROM CURRENT_DATE)::INT 
      AND ms.month < EXTRACT(MONTH FROM CURRENT_DATE)::INT
    )
  );

COMMENT ON VIEW completed_monthly_scores IS 'Monthly scores for completed months only (excludes current month). Includes rank for each employee per month.';

-- View: Completed yearly scores (excludes current year)
-- Used for Annual Legend and Dynasty Builder badges
CREATE OR REPLACE VIEW completed_yearly_scores AS
SELECT 
    ys.*,
    RANK() OVER (PARTITION BY ys.year ORDER BY ys.total_points DESC) as rank
FROM yearly_scores ys
WHERE ys.year >= 2026 
  AND ys.year < EXTRACT(YEAR FROM CURRENT_DATE)::INT;

COMMENT ON VIEW completed_yearly_scores IS 'Yearly scores for completed years only (excludes current year). Includes rank for each employee per year.';

-- View: Monthly rankings for badge calculations
-- Pre-calculates employee rankings per month/year for efficient badge queries
CREATE OR REPLACE VIEW monthly_employee_rankings AS
SELECT 
    ms.employee_id,
    ms.employee_name,
    ms.month,
    ms.year,
    ms.total_points,
    ms.project_count,
    RANK() OVER (PARTITION BY ms.year, ms.month ORDER BY ms.total_points DESC) as monthly_rank,
    (ms.year < EXTRACT(YEAR FROM CURRENT_DATE)::INT 
     OR (ms.year = EXTRACT(YEAR FROM CURRENT_DATE)::INT AND ms.month < EXTRACT(MONTH FROM CURRENT_DATE)::INT)
    ) as is_completed_month
FROM monthly_scores ms
WHERE ms.year >= 2026;

COMMENT ON VIEW monthly_employee_rankings IS 'Pre-computed monthly rankings for efficient badge calculations.';

-- View: Yearly rankings for badge calculations
CREATE OR REPLACE VIEW yearly_employee_rankings AS
SELECT 
    ys.employee_id,
    ys.employee_name,
    ys.year,
    ys.total_points,
    ys.project_count,
    RANK() OVER (PARTITION BY ys.year ORDER BY ys.total_points DESC) as yearly_rank,
    (ys.year < EXTRACT(YEAR FROM CURRENT_DATE)::INT) as is_completed_year
FROM yearly_scores ys
WHERE ys.year >= 2026;

COMMENT ON VIEW yearly_employee_rankings IS 'Pre-computed yearly rankings for efficient badge calculations.';

-- ============================================
-- 3. FUNCTIONS FOR BADGE CALCULATIONS
-- ============================================

-- Function: Check if employee achieved Triple Crown (rank 1 for 3 consecutive months)
CREATE OR REPLACE FUNCTION check_triple_crown_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_consecutive INT := 0;
    v_max_consecutive INT := 0;
    r RECORD;
    v_prev_year INT := NULL;
    v_prev_month INT := NULL;
BEGIN
    FOR r IN 
        SELECT year, month, monthly_rank
        FROM monthly_employee_rankings
        WHERE employee_id = p_employee_id 
          AND is_completed_month = true
          AND monthly_rank = 1
        ORDER BY year DESC, month DESC
    LOOP
        IF v_prev_year IS NULL THEN
            v_consecutive := 1;
        ELSIF (v_prev_year = r.year AND v_prev_month = r.month + 1) 
           OR (v_prev_year = r.year + 1 AND v_prev_month = 1 AND r.month = 12) THEN
            v_consecutive := v_consecutive + 1;
        ELSE
            v_consecutive := 1;
        END IF;
        
        v_max_consecutive := GREATEST(v_max_consecutive, v_consecutive);
        v_prev_year := r.year;
        v_prev_month := r.month;
    END LOOP;
    
    RETURN v_max_consecutive >= 3;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_triple_crown_badge IS 'Returns true if employee has been rank 1 for 3 consecutive completed months.';

-- Function: Check if employee achieved Consistency King (top 5 for 4 consecutive months)
CREATE OR REPLACE FUNCTION check_consistency_king_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_consecutive INT := 0;
    v_max_consecutive INT := 0;
    r RECORD;
    v_prev_year INT := NULL;
    v_prev_month INT := NULL;
BEGIN
    FOR r IN 
        SELECT year, month, monthly_rank
        FROM monthly_employee_rankings
        WHERE employee_id = p_employee_id 
          AND is_completed_month = true
          AND monthly_rank <= 5
        ORDER BY year DESC, month DESC
    LOOP
        IF v_prev_year IS NULL THEN
            v_consecutive := 1;
        ELSIF (v_prev_year = r.year AND v_prev_month = r.month + 1) 
           OR (v_prev_year = r.year + 1 AND v_prev_month = 1 AND r.month = 12) THEN
            v_consecutive := v_consecutive + 1;
        ELSE
            v_consecutive := 1;
        END IF;
        
        v_max_consecutive := GREATEST(v_max_consecutive, v_consecutive);
        v_prev_year := r.year;
        v_prev_month := r.month;
    END LOOP;
    
    RETURN v_max_consecutive >= 4;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_consistency_king_badge IS 'Returns true if employee has been in top 5 for 4 consecutive completed months.';

-- Function: Check if employee achieved Annual Legend (rank 1 in any completed year)
CREATE OR REPLACE FUNCTION check_annual_legend_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM yearly_employee_rankings
        WHERE employee_id = p_employee_id 
          AND is_completed_year = true
          AND yearly_rank = 1
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_annual_legend_badge IS 'Returns true if employee was rank 1 in any completed year.';

-- Function: Check if employee achieved Dominator (rank 1 in 3 different months, not consecutive)
CREATE OR REPLACE FUNCTION check_dominator_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (
        SELECT COUNT(DISTINCT (year, month))
        FROM monthly_employee_rankings
        WHERE employee_id = p_employee_id 
          AND is_completed_month = true
          AND monthly_rank = 1
    ) >= 3;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_dominator_badge IS 'Returns true if employee has been rank 1 in at least 3 different completed months.';

-- Function: Check if employee achieved Dynasty Builder (Annual Legend twice)
CREATE OR REPLACE FUNCTION check_dynasty_builder_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (
        SELECT COUNT(*)
        FROM yearly_employee_rankings
        WHERE employee_id = p_employee_id 
          AND is_completed_year = true
          AND yearly_rank = 1
    ) >= 2;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_dynasty_builder_badge IS 'Returns true if employee was rank 1 in at least 2 completed years.';

-- Function: Check if employee achieved Beast Mode (exceeded target by 2x in any completed month)
CREATE OR REPLACE FUNCTION check_beast_mode_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM completed_monthly_scores cms
        JOIN monthly_targets mt ON mt.employee_id = cms.employee_id 
                                AND mt.month = cms.month 
                                AND mt.year = cms.year
        WHERE cms.employee_id = p_employee_id
          AND cms.total_points >= (mt.target_points * 2)
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_beast_mode_badge IS 'Returns true if employee exceeded their target by 2x in any completed month.';

-- Function: Check if employee achieved The Juggernaut (exceeded target 3 consecutive months)
CREATE OR REPLACE FUNCTION check_juggernaut_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_consecutive INT := 0;
    v_max_consecutive INT := 0;
    r RECORD;
    v_prev_year INT := NULL;
    v_prev_month INT := NULL;
BEGIN
    FOR r IN 
        SELECT cms.year, cms.month
        FROM completed_monthly_scores cms
        JOIN monthly_targets mt ON mt.employee_id = cms.employee_id 
                                AND mt.month = cms.month 
                                AND mt.year = cms.year
        WHERE cms.employee_id = p_employee_id
          AND cms.total_points >= mt.target_points
        ORDER BY cms.year DESC, cms.month DESC
    LOOP
        IF v_prev_year IS NULL THEN
            v_consecutive := 1;
        ELSIF (v_prev_year = r.year AND v_prev_month = r.month + 1) 
           OR (v_prev_year = r.year + 1 AND v_prev_month = 1 AND r.month = 12) THEN
            v_consecutive := v_consecutive + 1;
        ELSE
            v_consecutive := 1;
        END IF;
        
        v_max_consecutive := GREATEST(v_max_consecutive, v_consecutive);
        v_prev_year := r.year;
        v_prev_month := r.month;
    END LOOP;
    
    RETURN v_max_consecutive >= 3;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_juggernaut_badge IS 'Returns true if employee exceeded their target for 3 consecutive completed months.';

-- Function: Check if employee achieved Hall of Fame (top 5 for all 12 months in a completed year)
CREATE OR REPLACE FUNCTION check_hall_of_fame_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT yer.year
        FROM yearly_employee_rankings yer
        WHERE yer.employee_id = p_employee_id
          AND yer.is_completed_year = true
          AND (
            SELECT COUNT(*) 
            FROM monthly_employee_rankings mer
            WHERE mer.employee_id = p_employee_id
              AND mer.year = yer.year
              AND mer.monthly_rank <= 5
          ) = 12
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_hall_of_fame_badge IS 'Returns true if employee finished in top 5 for all 12 months in any completed year.';

-- Function: Check if employee achieved The Immortal (never below top 10 for a full completed year)
CREATE OR REPLACE FUNCTION check_immortal_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT yer.year
        FROM yearly_employee_rankings yer
        WHERE yer.employee_id = p_employee_id
          AND yer.is_completed_year = true
          AND (
            SELECT COUNT(*) 
            FROM monthly_employee_rankings mer
            WHERE mer.employee_id = p_employee_id
              AND mer.year = yer.year
              AND mer.monthly_rank <= 10
          ) = 12
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_immortal_badge IS 'Returns true if employee never dropped below top 10 for all 12 months in any completed year.';

-- Function: Check if employee holds The Record Breaker (highest single-month score ever)
CREATE OR REPLACE FUNCTION check_record_breaker_badge(p_employee_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_max_score BIGINT;
    v_employee_max BIGINT;
BEGIN
    SELECT MAX(total_points) INTO v_max_score FROM completed_monthly_scores;
    SELECT MAX(total_points) INTO v_employee_max 
    FROM completed_monthly_scores 
    WHERE employee_id = p_employee_id;
    
    RETURN v_employee_max IS NOT NULL AND v_employee_max = v_max_score;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_record_breaker_badge IS 'Returns true if employee holds the highest single-month score record.';

-- ============================================
-- 4. AGGREGATE VIEW FOR ALL BADGES
-- Single view to get all badges for an employee efficiently
-- ============================================

CREATE OR REPLACE VIEW employee_badges AS
SELECT 
    e.id as employee_id,
    e.name as employee_name,
    check_triple_crown_badge(e.id) as has_triple_crown,
    check_consistency_king_badge(e.id) as has_consistency_king,
    check_annual_legend_badge(e.id) as has_annual_legend,
    check_dominator_badge(e.id) as has_dominator,
    check_dynasty_builder_badge(e.id) as has_dynasty_builder,
    check_beast_mode_badge(e.id) as has_beast_mode,
    check_juggernaut_badge(e.id) as has_juggernaut,
    check_hall_of_fame_badge(e.id) as has_hall_of_fame,
    check_immortal_badge(e.id) as has_immortal,
    check_record_breaker_badge(e.id) as has_record_breaker
FROM employees e
WHERE e.is_admin = false;

COMMENT ON VIEW employee_badges IS 'Aggregates all badge statuses for each non-admin employee. Efficiently queries all badge functions at once.';

-- Grant access to the views
GRANT SELECT ON completed_monthly_scores TO authenticated;
GRANT SELECT ON completed_yearly_scores TO authenticated;
GRANT SELECT ON monthly_employee_rankings TO authenticated;
GRANT SELECT ON yearly_employee_rankings TO authenticated;
GRANT SELECT ON employee_badges TO authenticated;

-- ============================================
-- 5. MATERIALIZED VIEW FOR CACHING (Optional - for very high traffic)
-- Uncomment if you need cached badge results (refresh periodically)
-- ============================================

-- CREATE MATERIALIZED VIEW IF NOT EXISTS employee_badges_cached AS
-- SELECT * FROM employee_badges;
-- 
-- CREATE UNIQUE INDEX ON employee_badges_cached(employee_id);
-- 
-- -- Refresh function (call this periodically, e.g., every hour)
-- CREATE OR REPLACE FUNCTION refresh_employee_badges_cache()
-- RETURNS void AS $$
-- BEGIN
--     REFRESH MATERIALIZED VIEW CONCURRENTLY employee_badges_cached;
-- END;
-- $$ LANGUAGE plpgsql;
