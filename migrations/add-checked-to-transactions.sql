-- Migration: Add checked column to transactions table
-- Date: 2026-01-13
-- Description: Adds a checked column to mark transactions that have been reviewed with the company

-- Add checked column to transactions table if it doesn't exist
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
      AND table_name = 'transactions' 
      AND column_name = 'checked'
  ) THEN
    ALTER TABLE public.transactions ADD COLUMN checked boolean DEFAULT false NOT NULL;
    RAISE NOTICE 'Column checked added successfully to transactions table';
  ELSE
    RAISE NOTICE 'Column checked already exists in transactions table';
  END IF;
END $$;

-- Add comment to document the column
COMMENT ON COLUMN public.transactions.checked IS 'Indicates if this transaction has been reviewed/checked with the company';

-- Create an index for faster filtering
CREATE INDEX IF NOT EXISTS idx_transactions_checked ON public.transactions(checked);
