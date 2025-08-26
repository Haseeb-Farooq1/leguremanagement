-- Create companies table to store client company information
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  location TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS for companies table
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- Create policies for companies table (allow all authenticated users to manage companies)
CREATE POLICY "companies_select_public" 
  ON public.companies FOR SELECT 
  USING (true);

CREATE POLICY "companies_insert_authenticated" 
  ON public.companies FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "companies_update_authenticated" 
  ON public.companies FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "companies_delete_authenticated" 
  ON public.companies FOR DELETE 
  USING (auth.uid() IS NOT NULL);

-- Create index for faster company name lookups
CREATE INDEX IF NOT EXISTS idx_companies_name ON public.companies(name);
