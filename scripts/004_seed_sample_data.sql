-- Insert sample companies based on the Excel sheets provided
INSERT INTO public.companies (name, location) VALUES
  ('ABZ LOGISTIC', 'LAHORE'),
  ('M/S ASIM ADIL CARGO', 'LAHORE'),
  ('ALLIANCE LOGISTICS', 'KARACHI'),
  ('AL-KAMAL GROUP', 'ISLAMABAD'),
  ('A.T.S CARGO', 'LAHORE')
ON CONFLICT (name) DO NOTHING;

-- Insert sample transactions for ABZ LOGISTIC (based on the Excel data)
WITH company_data AS (
  SELECT id FROM public.companies WHERE name = 'ABZ LOGISTIC' LIMIT 1
)
INSERT INTO public.transactions (company_id, serial_number, transaction_date, description, receipt_amount, payment_amount, balance)
SELECT 
  company_data.id,
  0,
  '2025-12-31'::date,
  'OPENING BALANCE',
  0,
  0,
  78535
FROM company_data
ON CONFLICT (company_id, serial_number) DO NOTHING;

-- Insert sample transactions for M/S ASIM ADIL CARGO
WITH company_data AS (
  SELECT id FROM public.companies WHERE name = 'M/S ASIM ADIL CARGO' LIMIT 1
)
INSERT INTO public.transactions (company_id, serial_number, transaction_date, description, receipt_amount, payment_amount, balance)
SELECT 
  company_data.id,
  0,
  '2024-12-31'::date,
  'OPENING BALANCE',
  0,
  0,
  16921
FROM company_data
ON CONFLICT (company_id, serial_number) DO NOTHING;
