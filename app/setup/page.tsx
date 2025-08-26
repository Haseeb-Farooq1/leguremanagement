"use client"

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CheckCircle, XCircle, Loader2 } from 'lucide-react'

export default function SetupPage() {
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<string[]>([])
  const [success, setSuccess] = useState(false)

  const createTables = async () => {
    setLoading(true)
    setResults([])
    setSuccess(false)
    
    const supabase = createClient()
    
    try {
      setResults(prev => [...prev, "🔄 Starting database setup..."])
      
      // Create bills table
      setResults(prev => [...prev, "📝 Creating bills table..."])
      const { error: billsError } = await supabase.rpc('exec', {
        sql: `
          CREATE TABLE IF NOT EXISTS public.bills (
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
            description TEXT,
            mawb_no TEXT,
            hawb_no TEXT,
            total_amount DECIMAL(12,2) DEFAULT 0,
            advance_amount DECIMAL(12,2) DEFAULT 0,
            balance_amount DECIMAL(12,2) DEFAULT 0,
            status TEXT DEFAULT 'draft',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `
      })

      if (billsError) {
        setResults(prev => [...prev, `❌ Error creating bills table: ${billsError.message}`])
        throw billsError
      }
      
      setResults(prev => [...prev, "✅ Bills table created"])

      // Create bill_expenses table
      setResults(prev => [...prev, "📝 Creating bill_expenses table..."])
      const { error: expensesError } = await supabase.rpc('exec', {
        sql: `
          CREATE TABLE IF NOT EXISTS public.bill_expenses (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
            expense_type TEXT NOT NULL,
            paid_by_party DECIMAL(12,2) DEFAULT 0,
            paid_by_us DECIMAL(12,2) DEFAULT 0,
            sort_order INTEGER DEFAULT 0,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `
      })

      if (expensesError) {
        setResults(prev => [...prev, `❌ Error creating bill_expenses table: ${expensesError.message}`])
        throw expensesError
      }
      
      setResults(prev => [...prev, "✅ Bill expenses table created"])

      // Add balance column to transactions table if missing
      setResults(prev => [...prev, "🔧 Checking transactions table for balance column..."])
      const { error: balanceError } = await supabase.rpc('exec', {
        sql: `
          DO $$ 
          BEGIN
              -- Check if balance column exists, if not add it
              IF NOT EXISTS (
                  SELECT 1 
                  FROM information_schema.columns 
                  WHERE table_name = 'transactions' 
                  AND column_name = 'balance'
                  AND table_schema = 'public'
              ) THEN
                  ALTER TABLE public.transactions 
                  ADD COLUMN balance DECIMAL(15,2) NOT NULL DEFAULT 0;
                  
                  -- Update existing records to calculate balance based on existing data
                  UPDATE public.transactions 
                  SET balance = COALESCE(receipt_amount, 0) - COALESCE(payment_amount, 0)
                  WHERE balance = 0;
                  
                  RAISE NOTICE 'Balance column added to transactions table successfully';
              ELSE
                  RAISE NOTICE 'Balance column already exists in transactions table';
              END IF;
          END $$;
        `
      })

      if (balanceError) {
        setResults(prev => [...prev, `❌ Error adding balance column: ${balanceError.message}`])
        throw balanceError
      }
      
      setResults(prev => [...prev, "✅ Transactions table balance column verified"])

      // Test the tables
      setResults(prev => [...prev, "🔍 Testing tables..."])
      const { error: testError } = await supabase
        .from('bills')
        .select('id')
        .limit(1)

      if (testError) {
        setResults(prev => [...prev, `❌ Error accessing bills table: ${testError.message}`])
        throw testError
      }

      setResults(prev => [...prev, "✅ Tables are working correctly!"])
      setResults(prev => [...prev, "🎉 Database setup completed successfully!"])
      setSuccess(true)

    } catch (error: any) {
      setResults(prev => [...prev, `❌ Setup failed: ${error.message || 'Unknown error'}`])
      setResults(prev => [...prev, "💡 Please run the SQL script manually in Supabase dashboard"])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Database Setup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            This will create the required bills and bill_expenses tables in your Supabase database.
          </p>
          
          <Button 
            onClick={createTables} 
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating Tables...
              </>
            ) : (
              'Create Bills Tables'
            )}
          </Button>

          {results.length > 0 && (
            <div className="mt-6 p-4 bg-muted rounded-lg">
              <h3 className="font-semibold mb-2">Setup Log:</h3>
              <div className="space-y-1 text-sm font-mono">
                {results.map((result, index) => (
                  <div key={index} className="flex items-center gap-2">
                    {result.includes('✅') && <CheckCircle className="h-4 w-4 text-green-500" />}
                    {result.includes('❌') && <XCircle className="h-4 w-4 text-red-500" />}
                    <span>{result}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {success && (
            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
              <h3 className="font-semibold text-green-800 mb-2">Setup Complete!</h3>
              <p className="text-green-700">
                You can now go back to the main app and create bills. The tables have been created successfully.
              </p>
            </div>
          )}

          {!success && results.some(r => r.includes('❌')) && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h3 className="font-semibold text-yellow-800 mb-2">Manual Setup Required</h3>
              <p className="text-yellow-700 mb-2">
                Please copy and run the following SQL in your Supabase dashboard → SQL Editor:
              </p>
              <pre className="text-xs bg-gray-100 p-2 rounded overflow-x-auto">
{`-- Create bills table
CREATE TABLE IF NOT EXISTS public.bills (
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
  description TEXT,
  mawb_no TEXT,
  hawb_no TEXT,
  total_amount DECIMAL(12,2) DEFAULT 0,
  advance_amount DECIMAL(12,2) DEFAULT 0,
  balance_amount DECIMAL(12,2) DEFAULT 0,
  status TEXT DEFAULT 'draft',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create bill_expenses table
CREATE TABLE IF NOT EXISTS public.bill_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE CASCADE,
  expense_type TEXT NOT NULL,
  paid_by_party DECIMAL(12,2) DEFAULT 0,
  paid_by_us DECIMAL(12,2) DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);`}
              </pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
