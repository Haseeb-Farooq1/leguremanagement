-- Allow reusing bill numbers after bills are deleted
-- This removes the simple unique constraint and replaces it with a partial unique index
-- that only enforces uniqueness on non-deleted bills

-- Step 1: Drop ALL existing unique constraints and indexes on bill_no
-- Try multiple variations since the constraint name might vary
ALTER TABLE public.bills DROP CONSTRAINT IF EXISTS bills_bill_no_key;
ALTER TABLE public.bills DROP CONSTRAINT IF EXISTS bills_bill_no_unique;
DROP INDEX IF EXISTS bills_bill_no_key;
DROP INDEX IF EXISTS bills_bill_no_unique;
DROP INDEX IF EXISTS bills_bill_no_idx;

-- Step 2: Create a partial unique index that only applies to non-deleted bills
-- This allows deleted bills to have duplicate bill numbers
CREATE UNIQUE INDEX IF NOT EXISTS bills_bill_no_unique_active 
ON public.bills (bill_no) 
WHERE (status != 'deleted');

-- Verify the changes
SELECT 
    conname AS constraint_name,
    contype AS constraint_type
FROM pg_constraint
WHERE conrelid = 'public.bills'::regclass
    AND conname LIKE '%bill_no%';

-- Now you can:
-- - Have multiple deleted bills with the same bill number
-- - But only one active (non-deleted) bill with any given number
