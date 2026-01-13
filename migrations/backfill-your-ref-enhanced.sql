-- Enhanced backfill script with better pattern matching and case handling
-- This handles edge cases like trimming, case sensitivity, and different formats

DO $$
DECLARE
  updated_count INTEGER := 0;
  skipped_count INTEGER := 0;
  transaction_record RECORD;
  bill_number TEXT;
  bill_ref TEXT;
  bill_id UUID;
BEGIN
  RAISE NOTICE 'Starting enhanced your_ref backfill...';
  
  -- Loop through all transactions that mention bills
  FOR transaction_record IN 
    SELECT id, description, company_id, serial_number
    FROM public.transactions
    WHERE description ILIKE 'Bill %'
      AND (your_ref IS NULL OR your_ref = '')
    ORDER BY company_id, serial_number
  LOOP
    bill_ref := NULL;
    bill_number := NULL;
    
    -- Try multiple extraction patterns
    -- Pattern 1: "Bill [number] - [description]"
    bill_number := TRIM(substring(transaction_record.description FROM 'Bill\s+(.+?)\s+-'));
    
    -- Pattern 2: If pattern 1 fails, try without the dash
    IF bill_number IS NULL OR bill_number = '' THEN
      bill_number := TRIM(substring(transaction_record.description FROM 'Bill\s+(\S+)'));
    END IF;
    
    IF bill_number IS NOT NULL AND bill_number != '' THEN
      -- Try exact match first
      SELECT b.your_ref, b.id INTO bill_ref, bill_id
      FROM public.bills b
      WHERE b.bill_no = bill_number
        AND b.company_id = transaction_record.company_id
      LIMIT 1;
      
      -- If no exact match, try case-insensitive match
      IF bill_ref IS NULL THEN
        SELECT b.your_ref, b.id INTO bill_ref, bill_id
        FROM public.bills b
        WHERE LOWER(TRIM(b.bill_no)) = LOWER(TRIM(bill_number))
          AND b.company_id = transaction_record.company_id
        LIMIT 1;
      END IF;
      
      -- If we found a bill with a your_ref, update the transaction
      IF bill_ref IS NOT NULL AND TRIM(bill_ref) != '' THEN
        UPDATE public.transactions
        SET your_ref = bill_ref
        WHERE id = transaction_record.id;
        
        updated_count := updated_count + 1;
        
        IF updated_count % 10 = 0 THEN
          RAISE NOTICE 'Progress: % transactions updated...', updated_count;
        END IF;
      ELSE
        skipped_count := skipped_count + 1;
        RAISE NOTICE 'Skipped transaction %: No your_ref found for bill "%" (company: %)', 
          transaction_record.serial_number, bill_number, transaction_record.company_id;
      END IF;
    ELSE
      skipped_count := skipped_count + 1;
      RAISE NOTICE 'Skipped transaction %: Could not extract bill number from "%"', 
        transaction_record.serial_number, transaction_record.description;
    END IF;
  END LOOP;
  
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Backfill complete!';
  RAISE NOTICE 'Updated: % transactions', updated_count;
  RAISE NOTICE 'Skipped: % transactions', skipped_count;
  RAISE NOTICE '========================================';
END $$;

-- Final verification
SELECT 
  'Total bill transactions' as metric,
  COUNT(*) as count
FROM public.transactions
WHERE description ILIKE 'Bill %'
UNION ALL
SELECT 
  'With your_ref populated' as metric,
  COUNT(*) as count
FROM public.transactions
WHERE description ILIKE 'Bill %'
  AND your_ref IS NOT NULL 
  AND your_ref != ''
UNION ALL
SELECT 
  'Still missing your_ref' as metric,
  COUNT(*) as count
FROM public.transactions
WHERE description ILIKE 'Bill %'
  AND (your_ref IS NULL OR your_ref = '');
