-- Add SRO column to bills table
ALTER TABLE public.bills 
ADD COLUMN IF NOT EXISTS sro text;

-- Add comment to document the column
COMMENT ON COLUMN public.bills.sro IS 'SRO (Special Regulatory Order) reference number';
