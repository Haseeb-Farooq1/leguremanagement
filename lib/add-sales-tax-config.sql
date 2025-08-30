-- Add sales tax configuration to companies table
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS sales_tax_kar DECIMAL(5,2) DEFAULT 15.00,
ADD COLUMN IF NOT EXISTS sales_tax_lhr DECIMAL(5,2) DEFAULT 16.00;

-- Update existing companies with default values
UPDATE public.companies 
SET sales_tax_kar = 15.00, sales_tax_lhr = 16.00 
WHERE sales_tax_kar IS NULL OR sales_tax_lhr IS NULL;
