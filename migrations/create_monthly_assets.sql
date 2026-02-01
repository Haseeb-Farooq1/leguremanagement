-- Create monthly assets tracking tables

-- Table for loan entries (loan to others)
CREATE TABLE IF NOT EXISTS public.asset_loans (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL CHECK (year >= 2020 AND year <= 2100),
  description text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT asset_loans_pkey PRIMARY KEY (id)
);

-- Table for liability entries
CREATE TABLE IF NOT EXISTS public.asset_liabilities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL CHECK (year >= 2020 AND year <= 2100),
  description text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT asset_liabilities_pkey PRIMARY KEY (id)
);

-- Table for main monthly assets summary
CREATE TABLE IF NOT EXISTS public.monthly_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL CHECK (year >= 2020 AND year <= 2100),
  
  -- Fixed assets
  bank_balance numeric DEFAULT 0,
  outstandings numeric DEFAULT 0,
  shipping_security numeric DEFAULT 0,
  
  -- Calculated from loan entries
  total_loans numeric DEFAULT 0,
  
  -- Total assets
  total_assets numeric DEFAULT 0,
  
  -- Calculated from liabilities entries
  total_liabilities numeric DEFAULT 0,
  
  -- Net assets = Total Assets - Total Liabilities
  net_assets numeric DEFAULT 0,
  
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT monthly_assets_pkey PRIMARY KEY (id),
  CONSTRAINT monthly_assets_month_year_key UNIQUE (month, year)
);

-- Enable Row Level Security
ALTER TABLE public.asset_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_liabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_assets ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated users
CREATE POLICY "Enable read access for authenticated users" ON public.asset_loans
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Enable all access for authenticated users" ON public.asset_loans
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Enable read access for authenticated users" ON public.asset_liabilities
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Enable all access for authenticated users" ON public.asset_liabilities
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Enable read access for authenticated users" ON public.monthly_assets
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Enable all access for authenticated users" ON public.monthly_assets
  FOR ALL USING (auth.role() = 'authenticated');

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_asset_loans_month_year ON public.asset_loans(month, year);
CREATE INDEX IF NOT EXISTS idx_asset_liabilities_month_year ON public.asset_liabilities(month, year);
CREATE INDEX IF NOT EXISTS idx_monthly_assets_month_year ON public.monthly_assets(month, year);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers
DROP TRIGGER IF EXISTS update_asset_loans_updated_at ON public.asset_loans;
CREATE TRIGGER update_asset_loans_updated_at BEFORE UPDATE ON public.asset_loans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_asset_liabilities_updated_at ON public.asset_liabilities;
CREATE TRIGGER update_asset_liabilities_updated_at BEFORE UPDATE ON public.asset_liabilities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_monthly_assets_updated_at ON public.monthly_assets;
CREATE TRIGGER update_monthly_assets_updated_at BEFORE UPDATE ON public.monthly_assets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
