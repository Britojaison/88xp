-- ============================================
-- Badge Achievements Storage Migration
-- Creates a table to store earned badges with timestamps
-- ============================================

-- Create badge_achievements table
CREATE TABLE IF NOT EXISTS badge_achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    badge_type VARCHAR(50) NOT NULL,
    earned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    calculation_month INTEGER NOT NULL CHECK (calculation_month >= 1 AND calculation_month <= 12),
    calculation_year INTEGER NOT NULL CHECK (calculation_year >= 2026),
    metadata JSONB, -- Store additional context like points, rank, etc.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure each badge can only be earned once per employee
    UNIQUE(employee_id, badge_type)
);

-- Create indexes for efficient queries
CREATE INDEX idx_badge_achievements_employee ON badge_achievements(employee_id);
CREATE INDEX idx_badge_achievements_earned_at ON badge_achievements(earned_at DESC);
CREATE INDEX idx_badge_achievements_calculation_period ON badge_achievements(calculation_year, calculation_month);

-- Add comments
COMMENT ON TABLE badge_achievements IS 'Stores earned badges for employees with timestamps and metadata';
COMMENT ON COLUMN badge_achievements.badge_type IS 'Type of badge: triple_crown, consistency_king, annual_legend, etc.';
COMMENT ON COLUMN badge_achievements.calculation_month IS 'Month when badge was calculated/earned (1-12)';
COMMENT ON COLUMN badge_achievements.calculation_year IS 'Year when badge was calculated/earned';
COMMENT ON COLUMN badge_achievements.metadata IS 'Additional context: points, rank, consecutive_months, etc.';

-- Grant permissions
GRANT SELECT ON badge_achievements TO authenticated;

-- ============================================
-- Function to calculate and store badges for all employees
-- This should be called at the start of each month
-- ============================================

CREATE OR REPLACE FUNCTION calculate_and_store_badges()
RETURNS TABLE(
    employee_id UUID,
    employee_name TEXT,
    badges_earned TEXT[]
) AS $$
DECLARE
    v_current_month INTEGER := EXTRACT(MONTH FROM CURRENT_DATE)::INTEGER;
    v_current_year INTEGER := EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER;
    v_prev_month INTEGER;
    v_prev_year INTEGER;
    emp RECORD;
    new_badges TEXT[] := '{}';
BEGIN
    -- Calculate previous month/year
    IF v_current_month = 1 THEN
        v_prev_month := 12;
        v_prev_year := v_current_year - 1;
    ELSE
        v_prev_month := v_current_month - 1;
        v_prev_year := v_current_year;
    END IF;

    -- Loop through all non-admin employees
    FOR emp IN SELECT id, name FROM employees WHERE is_admin = false
    LOOP
        new_badges := '{}';

        -- Check Triple Crown
        IF check_triple_crown_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'triple_crown'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'triple_crown', v_prev_month, v_prev_year, 
                    jsonb_build_object('achievement', 'Rank 1 for 3 consecutive months'));
            new_badges := array_append(new_badges, 'triple_crown');
        END IF;

        -- Check Consistency King
        IF check_consistency_king_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'consistency_king'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'consistency_king', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Top 5 for 4 consecutive months'));
            new_badges := array_append(new_badges, 'consistency_king');
        END IF;

        -- Check Annual Legend
        IF check_annual_legend_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'annual_legend'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'annual_legend', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Rank 1 in a completed year'));
            new_badges := array_append(new_badges, 'annual_legend');
        END IF;

        -- Check Dominator
        IF check_dominator_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'dominator'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'dominator', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Rank 1 in 3 different months'));
            new_badges := array_append(new_badges, 'dominator');
        END IF;

        -- Check Dynasty Builder
        IF check_dynasty_builder_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'dynasty_builder'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'dynasty_builder', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Rank 1 in 2+ years'));
            new_badges := array_append(new_badges, 'dynasty_builder');
        END IF;

        -- Check Beast Mode
        IF check_beast_mode_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'beast_mode'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'beast_mode', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Exceeded target by 2x'));
            new_badges := array_append(new_badges, 'beast_mode');
        END IF;

        -- Check The Juggernaut
        IF check_juggernaut_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'juggernaut'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'juggernaut', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Exceeded target 3 consecutive months'));
            new_badges := array_append(new_badges, 'juggernaut');
        END IF;

        -- Check Hall of Fame
        IF check_hall_of_fame_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'hall_of_fame'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'hall_of_fame', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Top 5 all 12 months in a year'));
            new_badges := array_append(new_badges, 'hall_of_fame');
        END IF;

        -- Check The Immortal
        IF check_immortal_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'immortal'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'immortal', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Never below top 10 for a full year'));
            new_badges := array_append(new_badges, 'immortal');
        END IF;

        -- Check The Record Breaker
        IF check_record_breaker_badge(emp.id) AND NOT EXISTS (
            SELECT 1 FROM badge_achievements 
            WHERE employee_id = emp.id AND badge_type = 'record_breaker'
        ) THEN
            INSERT INTO badge_achievements (employee_id, badge_type, calculation_month, calculation_year, metadata)
            VALUES (emp.id, 'record_breaker', v_prev_month, v_prev_year,
                    jsonb_build_object('achievement', 'Highest single-month score ever'));
            new_badges := array_append(new_badges, 'record_breaker');
        END IF;

        -- Return results if any badges were earned
        IF array_length(new_badges, 1) > 0 THEN
            employee_id := emp.id;
            employee_name := emp.name;
            badges_earned := new_badges;
            RETURN NEXT;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calculate_and_store_badges IS 'Calculates and stores newly earned badges for all employees. Should be run at the start of each month.';

-- ============================================
-- View to get current badge status for employees
-- ============================================

CREATE OR REPLACE VIEW employee_current_badges AS
SELECT 
    e.id as employee_id,
    e.name as employee_name,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'triple_crown') as has_triple_crown,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'consistency_king') as has_consistency_king,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'annual_legend') as has_annual_legend,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'dominator') as has_dominator,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'dynasty_builder') as has_dynasty_builder,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'beast_mode') as has_beast_mode,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'juggernaut') as has_juggernaut,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'hall_of_fame') as has_hall_of_fame,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'immortal') as has_immortal,
    EXISTS(SELECT 1 FROM badge_achievements WHERE employee_id = e.id AND badge_type = 'record_breaker') as has_record_breaker,
    (SELECT COUNT(*) FROM badge_achievements WHERE employee_id = e.id) as total_badges,
    (SELECT array_agg(badge_type ORDER BY earned_at) FROM badge_achievements WHERE employee_id = e.id) as earned_badges
FROM employees e
WHERE e.is_admin = false;

COMMENT ON VIEW employee_current_badges IS 'Shows current badge status for all employees by querying the badge_achievements table';

GRANT SELECT ON employee_current_badges TO authenticated;
