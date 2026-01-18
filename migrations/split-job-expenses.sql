-- Add new columns to job_expenses table to split total_expenses into duty_and_taxes and job_card
-- The sum of these two will equal the current total_expenses

-- Add duty_and_taxes column (nullable, as mentioned in requirements)
ALTER TABLE public.job_expenses 
ADD COLUMN IF NOT EXISTS duty_and_taxes numeric DEFAULT NULL;

-- Add job_card column
ALTER TABLE public.job_expenses 
ADD COLUMN IF NOT EXISTS job_card numeric DEFAULT 0;

-- Add a comment to explain the columns
COMMENT ON COLUMN public.job_expenses.duty_and_taxes IS 'Duty and taxes expenses (can be null)';
COMMENT ON COLUMN public.job_expenses.job_card IS 'Job card expenses';
COMMENT ON COLUMN public.job_expenses.total_expenses IS 'Sum of duty_and_taxes and job_card (computed for backward compatibility)';

-- Migrate existing data: set all existing total_expenses to job_card
-- This ensures existing data is preserved and assigned to job_card
UPDATE public.job_expenses 
SET job_card = total_expenses, duty_and_taxes = NULL
WHERE job_card = 0 OR job_card IS NULL;
