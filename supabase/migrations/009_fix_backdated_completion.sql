-- ============================================
-- Fix Backdated Task Completion
-- Ensures monthly/yearly scores are recalculated when completed_at date changes
-- ============================================

-- Drop the existing trigger
DROP TRIGGER IF EXISTS trigger_project_status_change ON projects;

-- Update the trigger function to handle completed_at changes
CREATE OR REPLACE FUNCTION on_project_status_change()
RETURNS TRIGGER AS $$
DECLARE
    v_points NUMERIC;
    v_old_month INT;
    v_old_year INT;
    v_new_month INT;
    v_new_year INT;
    v_old_completed_at TIMESTAMPTZ;
    v_new_completed_at TIMESTAMPTZ;
BEGIN
    -- Award points when status changes to 'completed'
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        v_new_completed_at := COALESCE(NEW.completed_at, now());
        v_new_month := EXTRACT(MONTH FROM v_new_completed_at)::INT;
        v_new_year := EXTRACT(YEAR FROM v_new_completed_at)::INT;
        
        v_points := get_project_points(NEW.id);
        
        PERFORM update_monthly_score(NEW.assigned_to, v_new_month, v_new_year, v_points, 1);
        PERFORM update_yearly_score(NEW.assigned_to, v_new_year, v_points, 1);
        
    -- Handle case where completion is revoked (back to pending/in_progress)
    ELSIF OLD.status = 'completed' AND NEW.status NOT IN ('completed', 'approved') THEN
        v_old_completed_at := COALESCE(OLD.completed_at, OLD.created_at);
        v_old_month := EXTRACT(MONTH FROM v_old_completed_at)::INT;
        v_old_year := EXTRACT(YEAR FROM v_old_completed_at)::INT;
        
        v_points := get_project_points(OLD.id);
        
        PERFORM update_monthly_score(OLD.assigned_to, v_old_month, v_old_year, -v_points, -1);
        PERFORM update_yearly_score(OLD.assigned_to, v_old_year, -v_points, -1);
        
    -- NEW: Handle case where completed_at date changes on an already completed task
    ELSIF NEW.status = 'completed' AND OLD.status = 'completed' 
          AND OLD.completed_at IS NOT NULL AND NEW.completed_at IS NOT NULL
          AND OLD.completed_at != NEW.completed_at THEN
        
        -- Extract old month/year
        v_old_completed_at := OLD.completed_at;
        v_old_month := EXTRACT(MONTH FROM v_old_completed_at)::INT;
        v_old_year := EXTRACT(YEAR FROM v_old_completed_at)::INT;
        
        -- Extract new month/year
        v_new_completed_at := NEW.completed_at;
        v_new_month := EXTRACT(MONTH FROM v_new_completed_at)::INT;
        v_new_year := EXTRACT(YEAR FROM v_new_completed_at)::INT;
        
        -- Only recalculate if month or year changed
        IF v_old_month != v_new_month OR v_old_year != v_new_year THEN
            v_points := get_project_points(NEW.id);
            
            -- Remove points from old month/year
            PERFORM update_monthly_score(NEW.assigned_to, v_old_month, v_old_year, -v_points, -1);
            IF v_old_year != v_new_year THEN
                PERFORM update_yearly_score(NEW.assigned_to, v_old_year, -v_points, -1);
            END IF;
            
            -- Add points to new month/year
            PERFORM update_monthly_score(NEW.assigned_to, v_new_month, v_new_year, v_points, 1);
            IF v_old_year != v_new_year THEN
                PERFORM update_yearly_score(NEW.assigned_to, v_new_year, v_points, 1);
            END IF;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
CREATE TRIGGER trigger_project_status_change
    AFTER INSERT OR UPDATE OF status, completed_at ON projects
    FOR EACH ROW
    EXECUTE FUNCTION on_project_status_change();

COMMENT ON TRIGGER trigger_project_status_change ON projects IS 
'Automatically updates monthly and yearly scores when project status or completion date changes. Handles backdating of task completions.';
