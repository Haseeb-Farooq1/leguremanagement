import { createClient } from '@supabase/supabase-js'

// This script will create the bills tables in your Supabase database
async function createBillsTables() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Creating bills tables...')

  try {
    // Create bills table
    const { error: billsError } = await supabase.rpc('exec_sql', {
      sql: `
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
          date_lc DATE,
          description TEXT,
          mawb_no TEXT,
          hawb_no TEXT,
          
          -- Financial Summary
          total_amount DECIMAL(12,2) DEFAULT 0,
          advance_amount DECIMAL(12,2) DEFAULT 0,
          balance_amount DECIMAL(12,2) DEFAULT 0,
          
          -- Status and Metadata
          status TEXT DEFAULT 'draft',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        -- Create bill_expenses table to store individual expense line items
        CREATE TABLE IF NOT EXISTS public.bill_expenses (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
          
          -- Expense Details
          expense_type TEXT NOT NULL,
          paid_by_party DECIMAL(12,2) DEFAULT 0,
          paid_by_us DECIMAL(12,2) DEFAULT 0,
          
          -- Order for display
          sort_order INTEGER DEFAULT 0,
          
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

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
        DROP TRIGGER IF EXISTS update_bills_updated_at ON public.bills;
        CREATE TRIGGER update_bills_updated_at BEFORE UPDATE ON public.bills
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

        -- Create advances table to store advance payment information
        CREATE TABLE IF NOT EXISTS public.advances (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
          
          -- Advance Information
          advance_no TEXT NOT NULL UNIQUE,
          date DATE NOT NULL,
          amount DECIMAL(12,2) DEFAULT 0,
          description TEXT,
          
          -- Status and Metadata
          status TEXT DEFAULT 'draft',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        -- Create indexes for advances table
        CREATE INDEX IF NOT EXISTS idx_advances_company_id ON public.advances(company_id);
        CREATE INDEX IF NOT EXISTS idx_advances_advance_no ON public.advances(advance_no);
        CREATE INDEX IF NOT EXISTS idx_advances_date ON public.advances(date);

        -- Create trigger for auto-updating timestamps on advances
        DROP TRIGGER IF EXISTS update_advances_updated_at ON public.advances;
        CREATE TRIGGER update_advances_updated_at BEFORE UPDATE ON public.advances
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `
    })

    if (billsError) {
      console.error('Error creating tables with RPC:', billsError)
      console.log('Trying alternative method...')
      
      // Alternative method: Use direct SQL execution
      const sqlCommands = [
        `CREATE TABLE IF NOT EXISTS public.bills (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
          bill_no TEXT NOT NULL UNIQUE,
          date DATE NOT NULL,
          in_class TEXT,
          your_ref TEXT,
          pkgs INTEGER,
          gd_no TEXT,
          date_gd DATE,
          gw DECIMAL(10,2),
          lc_no TEXT,
          date_lc DATE,
          description TEXT,
          mawb_no TEXT,
          hawb_no TEXT,
          total_amount DECIMAL(12,2) DEFAULT 0,
          advance_amount DECIMAL(12,2) DEFAULT 0,
          balance_amount DECIMAL(12,2) DEFAULT 0,
          status TEXT DEFAULT 'draft',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,
        
        `CREATE TABLE IF NOT EXISTS public.bill_expenses (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
          expense_type TEXT NOT NULL,
          paid_by_party DECIMAL(12,2) DEFAULT 0,
          paid_by_us DECIMAL(12,2) DEFAULT 0,
          sort_order INTEGER DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`,

        `CREATE TABLE IF NOT EXISTS public.advances (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
          advance_no TEXT NOT NULL UNIQUE,
          date DATE NOT NULL,
          amount DECIMAL(12,2) DEFAULT 0,
          description TEXT,
          status TEXT DEFAULT 'draft',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )`
      ]

      for (const sql of sqlCommands) {
        const { error } = await supabase.from('_temp').select('*').limit(0) // This will fail, but we'll use the SQL in the browser
        console.log('Please run this SQL in your Supabase dashboard:')
        console.log(sql)
      }
    } else {
      console.log('✅ Bills tables created successfully!')
    }

    // Test if tables exist by trying to select from them
    const { data: billsTest, error: testError } = await supabase
      .from('bills')
      .select('id')
      .limit(1)

    if (testError) {
      console.error('❌ Tables not accessible:', testError.message)
      return false
    }

    console.log('✅ Bills tables are working correctly!')
    return true

  } catch (error) {
    console.error('Error setting up database:', error)
    return false
  }
}

export { createBillsTables }
