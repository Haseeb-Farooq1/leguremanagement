-- Migration: Add your_ref column to transactions table
-- Date: 2026-01-13
-- Description: Adds a new your_ref column to store the "Your Reference" field from bills in the ledger

-- Add your_ref column to transactions table if it doesn't exist
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
      AND table_name = 'transactions' 
      AND column_name = 'your_ref'
  ) THEN
    ALTER TABLE public.transactions ADD COLUMN your_ref text;
    RAISE NOTICE 'Column your_ref added successfully to transactions table';
  ELSE
    RAISE NOTICE 'Column your_ref already exists in transactions table';
  END IF;
END $$;

-- Add comment to document the column
COMMENT ON COLUMN public.transactions.your_ref IS 'Your Reference field copied from the corresponding bill';
