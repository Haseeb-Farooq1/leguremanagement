-- Diagnostic query to find transactions missing your_ref
-- This will help identify why some bills aren't matching

-- Check transactions that should have your_ref but don't
SELECT 
  t.id,
  t.serial_number,
  t.description,
  t.company_id,
  t.your_ref as current_your_ref,
  -- Try to extract bill number using different patterns
  substring(t.description FROM 'Bill\s+(.+?)\s*-') as extracted_bill_no_v1,
  substring(t.description FROM 'Bill\s+(.+?)(?:\s*-|$)') as extracted_bill_no_v2,
  -- Check if a matching bill exists
  (SELECT b.bill_no FROM public.bills b 
   WHERE b.bill_no = substring(t.description FROM 'Bill\s+(.+?)\s*-')
   AND b.company_id = t.company_id 
   LIMIT 1) as matching_bill_no,
  (SELECT b.your_ref FROM public.bills b 
   WHERE b.bill_no = substring(t.description FROM 'Bill\s+(.+?)\s*-')
   AND b.company_id = t.company_id 
   LIMIT 1) as bill_your_ref
FROM public.transactions t
WHERE t.description ILIKE 'Bill %'
  AND (t.your_ref IS NULL OR t.your_ref = '')
ORDER BY t.company_id, t.serial_number;

-- Also check for bills that might have been referenced with different formatting
SELECT 
  t.description,
  COUNT(*) as count,
  MAX(t.your_ref) as has_your_ref
FROM public.transactions t
WHERE t.description ILIKE 'Bill %'
GROUP BY t.description
HAVING COUNT(*) > 0 AND MAX(t.your_ref) IS NULL;
