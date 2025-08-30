-- Add city column to bills table
ALTER TABLE bills 
ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'KAR';

-- Add a check constraint to ensure only valid cities
ALTER TABLE bills 
ADD CONSTRAINT check_valid_city CHECK (city IN ('KAR', 'LHR'));

-- Add comment to describe the column
COMMENT ON COLUMN bills.city IS 'City where the bill is processed - either KAR (Karachi) or LHR (Lahore)';
