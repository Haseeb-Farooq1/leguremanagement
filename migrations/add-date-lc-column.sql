-- Migration: Add date_lc column to bills table
-- Date: 2026-01-04
-- Description: Adds a new date_lc column to store L/C (Letter of Credit) date

-- Add date_lc column to bills table if it doesn't exist
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
      AND table_name = 'bills' 
      AND column_name = 'date_lc'
  ) THEN
    ALTER TABLE public.bills ADD COLUMN date_lc DATE;
    RAISE NOTICE 'Column date_lc added successfully to bills table';
  ELSE
    RAISE NOTICE 'Column date_lc already exists in bills table';
  END IF;
END $$;
