-- Migration: Backfill your_ref for existing transactions from bills
-- Date: 2026-01-13
-- Description: Updates existing transaction records to include your_ref from their corresponding bills

-- This script finds transactions that reference bills and updates them with the bill's your_ref
DO $$
DECLARE
  updated_count INTEGER := 0;
  transaction_record RECORD;
  bill_number TEXT;
  bill_ref TEXT;
BEGIN
  -- Loop through all transactions that mention bills in their description
  FOR transaction_record IN 
    SELECT id, description, company_id
    FROM public.transactions
    WHERE description ILIKE 'Bill %'
      AND your_ref IS NULL  -- Only update transactions that don't already have a your_ref
  LOOP
    -- Extract bill number from description (format: "Bill [number] - [description]")
    -- This regex extracts everything between "Bill " and " - "
    bill_number := substring(transaction_record.description FROM 'Bill\s+(.+?)\s*-');
    
    IF bill_number IS NOT NULL THEN
      -- Find the corresponding bill and get its your_ref
      SELECT your_ref INTO bill_ref
      FROM public.bills
      WHERE bill_no = bill_number
        AND company_id = transaction_record.company_id
      LIMIT 1;
      
      -- If we found a bill with a your_ref, update the transaction
      IF bill_ref IS NOT NULL AND bill_ref != '' THEN
        UPDATE public.transactions
        SET your_ref = bill_ref
        WHERE id = transaction_record.id;
        
        updated_count := updated_count + 1;
      END IF;
    END IF;
  END LOOP;
  
  RAISE NOTICE 'Backfill complete: % transaction(s) updated with your_ref from bills', updated_count;
END $$;

-- Verify the results
SELECT 
  COUNT(*) as total_bill_transactions,
  COUNT(your_ref) as transactions_with_your_ref,
  COUNT(*) - COUNT(your_ref) as transactions_without_your_ref
FROM public.transactions
WHERE description ILIKE 'Bill %';
