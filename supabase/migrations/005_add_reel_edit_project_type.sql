-- ============================================
-- Add Reel Edit based project type
-- ============================================

INSERT INTO project_types (name, points)
SELECT 'Reel Edit based (less than 30-40 Secs)', 2
WHERE NOT EXISTS (SELECT 1 FROM project_types WHERE name = 'Reel Edit based (less than 30-40 Secs)');

