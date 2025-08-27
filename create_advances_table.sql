-- Create advances table
CREATE TABLE IF NOT EXISTS public.advances (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  date date NOT NULL,
  amount numeric DEFAULT 0,
  description text,
  status text DEFAULT 'draft'::text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT advances_pkey PRIMARY KEY (id),
  CONSTRAINT advances_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_advances_company_id ON public.advances(company_id);
CREATE INDEX IF NOT EXISTS idx_advances_date ON public.advances(date);
CREATE INDEX IF NOT EXISTS idx_advances_status ON public.advances(status);

-- Create trigger for auto-updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_advances_updated_at ON public.advances;
CREATE TRIGGER update_advances_updated_at BEFORE UPDATE ON public.advances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
