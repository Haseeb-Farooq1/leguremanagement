-- Create bills table to store invoice/bill information
CREATE TABLE IF NOT EXISTS public.bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  
  -- Bill Header Information
  bill_no TEXT NOT NULL UNIQUE,
  date DATE NOT NULL,
  
  -- Shipment Details
  in_class TEXT,
  your_ref TEXT,
  pkgs INTEGER,
  gd_no TEXT,
  date_gd DATE,
  gw DECIMAL(10,2),
  lc_no TEXT,
  description TEXT,
  mawb_no TEXT,
  hawb_no TEXT,
  
  -- Financial Summary
  total_amount DECIMAL(12,2) DEFAULT 0,
  advance_amount DECIMAL(12,2) DEFAULT 0,
  balance_amount DECIMAL(12,2) DEFAULT 0,
  
  -- Status and Metadata
  status TEXT DEFAULT 'draft', -- draft, sent, paid, cancelled
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create bill_expenses table to store individual expense line items
CREATE TABLE IF NOT EXISTS public.bill_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
  
  -- Expense Details
  expense_type TEXT NOT NULL, -- e.g., "Custom duty as per GD Rs", "PRA duty as per receipt Rs", etc.
  paid_by_party DECIMAL(12,2) DEFAULT 0,
  paid_by_us DECIMAL(12,2) DEFAULT 0,
  
  -- Order for display
  sort_order INTEGER DEFAULT 0,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS for bills table
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_expenses ENABLE ROW LEVEL SECURITY;

-- Create policies for bills table
CREATE POLICY "bills_select_public" 
  ON public.bills FOR SELECT 
  USING (true);

CREATE POLICY "bills_insert_authenticated" 
  ON public.bills FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "bills_update_authenticated" 
  ON public.bills FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "bills_delete_authenticated" 
  ON public.bills FOR DELETE 
  USING (auth.uid() IS NOT NULL);

-- Create policies for bill_expenses table
CREATE POLICY "bill_expenses_select_public" 
  ON public.bill_expenses FOR SELECT 
  USING (true);

CREATE POLICY "bill_expenses_insert_authenticated" 
  ON public.bill_expenses FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "bill_expenses_update_authenticated" 
  ON public.bill_expenses FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "bill_expenses_delete_authenticated" 
  ON public.bill_expenses FOR DELETE 
  USING (auth.uid() IS NOT NULL);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_bills_company_id ON public.bills(company_id);
CREATE INDEX IF NOT EXISTS idx_bills_bill_no ON public.bills(bill_no);
CREATE INDEX IF NOT EXISTS idx_bills_date ON public.bills(date);
CREATE INDEX IF NOT EXISTS idx_bill_expenses_bill_id ON public.bill_expenses(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_expenses_sort_order ON public.bill_expenses(bill_id, sort_order);

-- Create function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for auto-updating timestamps
CREATE TRIGGER update_bills_updated_at BEFORE UPDATE ON public.bills
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
