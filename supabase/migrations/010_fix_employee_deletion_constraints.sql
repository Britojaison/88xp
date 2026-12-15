-- ============================================
-- Fix Employee Deletion Constraints
-- Updates foreign key constraints on the projects table to allow employee deletion by setting fields to NULL
-- ============================================

-- Drop existing constraints
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_created_by_fkey;
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_assigned_to_fkey;

-- Recreate constraints with ON DELETE SET NULL
ALTER TABLE projects 
    ADD CONSTRAINT projects_created_by_fkey 
    FOREIGN KEY (created_by) 
    REFERENCES employees(id) 
    ON DELETE SET NULL;

ALTER TABLE projects 
    ADD CONSTRAINT projects_assigned_to_fkey 
    FOREIGN KEY (assigned_to) 
    REFERENCES employees(id) 
    ON DELETE SET NULL;
