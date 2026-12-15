-- Add indexes for common query patterns to improve performance

-- Index for monthly_scores queries (month, year, employee_id)
CREATE INDEX IF NOT EXISTS idx_monthly_scores_month_year 
ON monthly_scores(month, year, total_points DESC);

CREATE INDEX IF NOT EXISTS idx_monthly_scores_employee 
ON monthly_scores(employee_id, year, month);

-- Index for yearly_scores queries
CREATE INDEX IF NOT EXISTS idx_yearly_scores_year 
ON yearly_scores(year, total_points DESC);

CREATE INDEX IF NOT EXISTS idx_yearly_scores_employee 
ON yearly_scores(employee_id, year);

-- Index for projects queries (status, assigned_to, created_at, completed_at)
CREATE INDEX IF NOT EXISTS idx_projects_status 
ON projects(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_assigned_to 
ON projects(assigned_to, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_completed 
ON projects(assigned_to, completed_at DESC) 
WHERE completed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_projects_status_completed 
ON projects(status, completed_at DESC) 
WHERE status IN ('completed', 'approved');

-- Index for employees email lookup (case-insensitive)
CREATE INDEX IF NOT EXISTS idx_employees_email_lower 
ON employees(LOWER(email));

-- Index for monthly_targets queries
CREATE INDEX IF NOT EXISTS idx_monthly_targets_employee_month 
ON monthly_targets(employee_id, year, month);

-- Add comments for documentation
COMMENT ON INDEX idx_monthly_scores_month_year IS 'Optimizes scoreboard queries by month/year';
COMMENT ON INDEX idx_projects_assigned_to IS 'Optimizes employee project lookups';
COMMENT ON INDEX idx_projects_completed IS 'Optimizes contribution graph queries';
COMMENT ON INDEX idx_employees_email_lower IS 'Optimizes case-insensitive email lookups in middleware';
