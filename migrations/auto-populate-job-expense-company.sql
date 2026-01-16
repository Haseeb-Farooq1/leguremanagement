-- First, make company_id nullable in job_expenses
ALTER TABLE job_expenses ALTER COLUMN company_id DROP NOT NULL;

-- TRIGGER 1: Auto-populate company_id when job expense is created/updated
CREATE OR REPLACE FUNCTION auto_populate_job_expense_company()
RETURNS TRIGGER AS $$
BEGIN
  -- Try to find matching bill and populate company_id
  SELECT company_id INTO NEW.company_id
  FROM bills
  WHERE bill_no = NEW.bill_number
    AND city = NEW.city
  LIMIT 1;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_auto_populate_job_expense_company ON job_expenses;

CREATE TRIGGER trigger_auto_populate_job_expense_company
  BEFORE INSERT OR UPDATE ON job_expenses
  FOR EACH ROW
  EXECUTE FUNCTION auto_populate_job_expense_company();

-- TRIGGER 2: Update job expenses when bill is created/updated
CREATE OR REPLACE FUNCTION update_job_expenses_from_bill()
RETURNS TRIGGER AS $$
BEGIN
  -- Update all matching job expenses with the bill's company_id
  UPDATE job_expenses
  SET company_id = NEW.company_id,
      updated_at = NOW()
  WHERE bill_number = NEW.bill_no
    AND city = NEW.city;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_job_expenses_from_bill ON bills;

CREATE TRIGGER trigger_update_job_expenses_from_bill
  AFTER INSERT OR UPDATE ON bills
  FOR EACH ROW
  EXECUTE FUNCTION update_job_expenses_from_bill();

-- Also run an update to populate existing records
UPDATE job_expenses je
SET company_id = b.company_id
FROM bills b
WHERE je.bill_number = b.bill_no
  AND je.city = b.city
  AND je.company_id IS NULL;
