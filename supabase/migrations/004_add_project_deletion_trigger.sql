-- ============================================
-- 88XP Project Deletion Trigger Migration
-- Handles points removal when completed projects are deleted
-- 
-- KEY RULES:
-- 1. When a completed/approved project is deleted, its points are automatically removed
-- 2. Points are subtracted from both monthly_scores and yearly_scores
-- 3. Uses the same point calculation logic (points_override or project_type.points)
-- ============================================

-- ============================================
-- 1. Function to get project points from project data (for deleted records)
-- Similar to get_project_points but works with provided parameters instead of querying
-- ============================================
CREATE OR REPLACE FUNCTION get_project_points_from_data(
    p_points_override NUMERIC,
    p_type_id UUID
)
RETURNS INT AS $$
DECLARE
    v_points INT;
BEGIN
    IF p_points_override IS NOT NULL THEN
        RETURN p_points_override::INT;
    END IF;
    
    SELECT points INTO v_points
    FROM project_types WHERE id = p_type_id;
    
    RETURN COALESCE(v_points, 0);
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 2. Trigger function for project deletion
-- Removes points when a completed project is deleted
-- ============================================
CREATE OR REPLACE FUNCTION on_project_deletion()
RETURNS TRIGGER AS $$
DECLARE
    v_points INT;
    v_month INT;
    v_year INT;
    v_completed_at TIMESTAMPTZ;
BEGIN
    -- Only process if the deleted project was completed/approved
    IF OLD.status IN ('completed', 'approved') AND OLD.completed_at IS NOT NULL THEN
        v_completed_at := OLD.completed_at;
        v_month := EXTRACT(MONTH FROM v_completed_at)::INT;
        v_year := EXTRACT(YEAR FROM v_completed_at)::INT;
        
        -- Calculate points that were awarded for this project
        v_points := get_project_points_from_data(OLD.points_override, OLD.type_id);
        
        -- Subtract points from monthly and yearly scores
        PERFORM update_monthly_score(OLD.assigned_to, v_month, v_year, -v_points, -1);
        PERFORM update_yearly_score(OLD.assigned_to, v_year, -v_points, -1);
    END IF;
    
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 3. Create trigger on projects for deletion
-- Runs BEFORE DELETE to access the OLD record data
-- ============================================
DROP TRIGGER IF EXISTS trigger_project_deletion ON projects;
CREATE TRIGGER trigger_project_deletion
    BEFORE DELETE ON projects
    FOR EACH ROW
    EXECUTE FUNCTION on_project_deletion();

