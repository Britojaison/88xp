-- ============================================
-- Add Employee Soft Delete
-- Add is_deleted column to employees table and update functions to ignore deleted users
-- ============================================

-- Add is_deleted column if it doesn't exist
ALTER TABLE employees ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false;

-- Recreate calculate_and_store_badges to filter out deleted employees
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

    -- Loop through all non-admin, non-deleted employees
    FOR emp IN SELECT id, name FROM employees WHERE is_admin = false AND is_deleted = false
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
