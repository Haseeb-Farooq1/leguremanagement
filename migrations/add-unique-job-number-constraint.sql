-- Fix job_expenses unique constraint to ensure only one job number exists
-- This prevents duplicate job numbers and fixes ledger matching issues

-- Step 1: Drop any existing unique constraints on job_expenses
-- These might exist from previous migrations
DO $$ 
DECLARE
    constraint_name text;
BEGIN
    -- Find and drop all unique constraints except primary key
    FOR constraint_name IN 
        SELECT con.conname
        FROM pg_constraint con
        INNER JOIN pg_class rel ON rel.oid = con.conrelid
        INNER JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
        WHERE nsp.nspname = 'public'
        AND rel.relname = 'job_expenses'
        AND con.contype = 'u'  -- unique constraint
    LOOP
        EXECUTE format('ALTER TABLE job_expenses DROP CONSTRAINT IF EXISTS %I', constraint_name);
        RAISE NOTICE 'Dropped constraint: %', constraint_name;
    END LOOP;
END $$;

-- Step 2: Clean up any duplicate (job_number, city) combinations (keep the most recent one)
WITH duplicates AS (
  SELECT 
    id,
    job_number,
    city,
    ROW_NUMBER() OVER (PARTITION BY job_number, city ORDER BY created_at DESC) as rn
  FROM job_expenses
)
DELETE FROM job_expenses
WHERE id IN (
  SELECT id FROM duplicates WHERE rn > 1
);

-- Step 3: Add the new unique constraint on (job_number, city) combination
-- This ensures each job number can exist only once PER city
-- Same job number can exist in KAR and LHR separately
ALTER TABLE job_expenses 
ADD CONSTRAINT job_expenses_job_number_city_unique UNIQUE (job_number, city);

-- Step 4: Add an index for better query performance
CREATE INDEX IF NOT EXISTS idx_job_expenses_job_number_city ON job_expenses(job_number, city);
