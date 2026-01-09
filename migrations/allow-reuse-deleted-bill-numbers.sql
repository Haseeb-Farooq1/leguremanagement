-- Allow reusing bill numbers after bills are deleted
-- Bill numbers must be unique per CITY (not globally)
-- This removes the simple unique constraint and replaces it with a partial unique index
-- that only enforces uniqueness on non-deleted bills within the same city

-- Step 1: Drop ALL existing unique constraints and indexes on bill_no
-- Try multiple variations since the constraint name might vary
ALTER TABLE public.bills DROP CONSTRAINT IF EXISTS bills_bill_no_key;
ALTER TABLE public.bills DROP CONSTRAINT IF EXISTS bills_bill_no_unique;
DROP INDEX IF EXISTS bills_bill_no_key;
DROP INDEX IF EXISTS bills_bill_no_unique;
DROP INDEX IF EXISTS bills_bill_no_idx;
DROP INDEX IF EXISTS bills_bill_no_unique_active;

-- Step 2: Create a partial unique index that enforces uniqueness per city
-- This allows:
-- - Bill #1 in Karachi (KAR) and Bill #1 in Lahore (LHR) to coexist
-- - Deleted bills can have duplicate numbers
-- - But only one active bill with a given number per city
CREATE UNIQUE INDEX IF NOT EXISTS bills_bill_no_city_unique_active 
ON public.bills (bill_no, city) 
WHERE (status != 'deleted');

-- Verify the changes
SELECT 
    conname AS constraint_name,
    contype AS constraint_type
FROM pg_constraint
WHERE conrelid = 'public.bills'::regclass
    AND conname LIKE '%bill_no%';

-- Now you can:
-- - Have Bill #1 in both Karachi and Lahore (different cities)
-- - Have multiple deleted bills with the same number in the same city
-- - But only one active bill with any given number per city
