-- SQL commands to add service charges and city functionality

-- 1. Add service charges columns to companies table
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS service_charges_kar NUMERIC(12,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS service_charges_lhr NUMERIC(12,2) DEFAULT 0;

-- 2. Add city column to bills table
ALTER TABLE public.bills 
ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'KAR';

-- 3. Add check constraint to ensure only valid cities (drop first if exists, then create)
ALTER TABLE public.bills 
DROP CONSTRAINT IF EXISTS check_valid_city;

ALTER TABLE public.bills 
ADD CONSTRAINT check_valid_city CHECK (city IN ('KAR', 'LHR'));

-- 4. Add comments to describe the new columns
COMMENT ON COLUMN public.companies.service_charges_kar IS 'Service charges for Karachi operations';
COMMENT ON COLUMN public.companies.service_charges_lhr IS 'Service charges for Lahore operations';
COMMENT ON COLUMN public.bills.city IS 'City where the bill is processed - either KAR (Karachi) or LHR (Lahore)';
