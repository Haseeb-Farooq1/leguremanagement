-- Global Sales Tax Configuration Table
-- This table stores global sales tax rates that apply to all companies

CREATE TABLE IF NOT EXISTS public.global_sales_tax_config (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kar_rate numeric(5,2) NOT NULL DEFAULT 15.00,
  lhr_rate numeric(5,2) NOT NULL DEFAULT 16.00,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT global_sales_tax_config_pkey PRIMARY KEY (id),
  CONSTRAINT valid_kar_rate CHECK (kar_rate >= 0 AND kar_rate <= 100),
  CONSTRAINT valid_lhr_rate CHECK (lhr_rate >= 0 AND lhr_rate <= 100)
);

-- Insert default values
INSERT INTO public.global_sales_tax_config (kar_rate, lhr_rate) 
VALUES (15.00, 16.00)
ON CONFLICT DO NOTHING;

-- Add comments for clarity
COMMENT ON TABLE public.global_sales_tax_config IS 'Global sales tax rates for Karachi and Lahore that apply to all companies';
COMMENT ON COLUMN public.global_sales_tax_config.kar_rate IS 'Sales tax rate for Karachi operations (percentage)';
COMMENT ON COLUMN public.global_sales_tax_config.lhr_rate IS 'Sales tax rate for Lahore operations (percentage)';

-- Function to update company sales tax rates when global rates change
CREATE OR REPLACE FUNCTION update_company_sales_tax_rates()
RETURNS void AS $$
DECLARE
    global_config RECORD;
BEGIN
    -- Get the current global rates
    SELECT kar_rate, lhr_rate INTO global_config
    FROM global_sales_tax_config
    ORDER BY created_at DESC
    LIMIT 1;
    
    -- Update all companies with the global rates
    UPDATE companies 
    SET 
        sales_tax_kar = global_config.kar_rate,
        sales_tax_lhr = global_config.lhr_rate,
        updated_at = now()
    WHERE sales_tax_kar != global_config.kar_rate 
       OR sales_tax_lhr != global_config.lhr_rate;
       
    RAISE NOTICE 'Updated sales tax rates for all companies: KAR=%, LHR=%', global_config.kar_rate, global_config.lhr_rate;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update company rates when global config changes
CREATE OR REPLACE FUNCTION trigger_update_company_sales_tax()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM update_company_sales_tax_rates();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER global_sales_tax_update_trigger
    AFTER INSERT OR UPDATE ON global_sales_tax_config
    FOR EACH ROW
    EXECUTE FUNCTION trigger_update_company_sales_tax();
