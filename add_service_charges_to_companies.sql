-- Add service charges columns to companies table
ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS service_charges_kar DECIMAL(12,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS service_charges_lhr DECIMAL(12,2) DEFAULT 0;

-- Add comments to describe the columns
COMMENT ON COLUMN companies.service_charges_kar IS 'Service charges for Karachi operations';
COMMENT ON COLUMN companies.service_charges_lhr IS 'Service charges for Lahore operations';
