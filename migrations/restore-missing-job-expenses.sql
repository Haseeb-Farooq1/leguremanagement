-- Restore missing job expenses for active bills
-- This creates job expenses for all bills that don't have a corresponding job expense

-- Insert job expenses for active bills that are missing them
INSERT INTO job_expenses (
  job_number,
  bill_number,
  company_id,
  city,
  duty_and_taxes,
  job_card,
  total_expenses,
  status,
  created_at,
  updated_at
)
SELECT 
  b.bill_no as job_number,
  b.bill_no as bill_number,
  b.company_id,
  b.city,
  NULL as duty_and_taxes,
  0 as job_card,
  0 as total_expenses,
  'draft' as status,
  NOW() as created_at,
  NOW() as updated_at
FROM bills b
LEFT JOIN job_expenses je ON je.bill_number = b.bill_no AND je.city = b.city
WHERE b.status != 'deleted'
  AND je.id IS NULL
ORDER BY b.bill_no, b.city;

-- Show summary of restored job expenses
SELECT 
  b.city,
  COUNT(*) as restored_count
FROM bills b
LEFT JOIN job_expenses je ON je.bill_number = b.bill_no AND je.city = b.city
WHERE b.status != 'deleted'
  AND je.id IS NULL
GROUP BY b.city;
