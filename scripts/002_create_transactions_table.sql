-- Create transactions table to store financial transaction records
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  serial_number INTEGER NOT NULL,
  transaction_date DATE NOT NULL,
  description TEXT NOT NULL,
  receipt_amount DECIMAL(15,2) DEFAULT 0,
  payment_amount DECIMAL(15,2) DEFAULT 0,
  balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure serial numbers are unique per company
  UNIQUE(company_id, serial_number)
);

-- Enable RLS for transactions table
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Create policies for transactions table (allow all authenticated users to manage transactions)
CREATE POLICY "transactions_select_authenticated" 
  ON public.transactions FOR SELECT 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "transactions_insert_authenticated" 
  ON public.transactions FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "transactions_update_authenticated" 
  ON public.transactions FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "transactions_delete_authenticated" 
  ON public.transactions FOR DELETE 
  USING (auth.uid() IS NOT NULL);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_transactions_company_id ON public.transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_serial ON public.transactions(company_id, serial_number);
