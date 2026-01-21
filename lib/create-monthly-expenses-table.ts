import { createClient } from '@supabase/supabase-js'

// This script creates the monthly expenses table
async function createMonthlyExpensesTable() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Creating monthly expenses table...')

  try {
    // Create monthly expenses table
    const { error } = await supabase.rpc('exec_sql', {
      sql: `
        -- Create monthly expenses table
        CREATE TABLE IF NOT EXISTS public.monthly_expenses (
          id uuid NOT NULL DEFAULT gen_random_uuid(),
          month integer NOT NULL CHECK (month >= 1 AND month <= 12),
          year integer NOT NULL CHECK (year >= 2020 AND year <= 2100),
          city text NOT NULL CHECK (city = ANY (ARRAY['KAR'::text, 'LHR'::text])),
          -- Karachi expenses (single total)
          kar_total_expenses numeric DEFAULT 0,
          -- Lahore detailed expenses
          lhr_electricity numeric DEFAULT 0,
          lhr_telephone numeric DEFAULT 0,
          lhr_entertainment numeric DEFAULT 0,
          lhr_marketing numeric DEFAULT 0,
          lhr_conveyance numeric DEFAULT 0,
          lhr_salary numeric DEFAULT 0,
          lhr_house numeric DEFAULT 0,
          -- Calculated total expenses
          total_expenses numeric GENERATED ALWAYS AS (
            CASE
              WHEN city = 'KAR' THEN COALESCE(kar_total_expenses, 0)
              ELSE COALESCE(lhr_electricity, 0) + COALESCE(lhr_telephone, 0) + COALESCE(lhr_entertainment, 0) +
                   COALESCE(lhr_marketing, 0) + COALESCE(lhr_conveyance, 0) + COALESCE(lhr_salary, 0) + COALESCE(lhr_house, 0)
            END
          ) STORED,
          created_at timestamp with time zone DEFAULT now(),
          updated_at timestamp with time zone DEFAULT now(),
          CONSTRAINT monthly_expenses_pkey PRIMARY KEY (id),
          CONSTRAINT monthly_expenses_month_year_city_key UNIQUE (month, year, city)
        );

        -- Create index for efficient queries
        CREATE INDEX IF NOT EXISTS idx_monthly_expenses_month_year_city ON public.monthly_expenses(month, year, city);
      `
    })

    if (error) throw error

    console.log('✅ Monthly expenses table created successfully!')

    // Insert sample data for current month
    const currentMonth = new Date().getMonth() + 1
    const currentYear = new Date().getFullYear()

    // Insert Karachi data
    const { error: karError } = await supabase
      .from('monthly_expenses')
      .upsert({
        month: currentMonth,
        year: currentYear,
        city: 'KAR',
        kar_total_expenses: 0
      }, { onConflict: 'month,year,city' })

    if (karError) {
      console.warn('Warning inserting Karachi data:', karError.message)
    }

    // Insert Lahore data
    const { error: lhrError } = await supabase
      .from('monthly_expenses')
      .upsert({
        month: currentMonth,
        year: currentYear,
        city: 'LHR',
        lhr_electricity: 0,
        lhr_telephone: 0,
        lhr_entertainment: 0,
        lhr_marketing: 0,
        lhr_conveyance: 0,
        lhr_salary: 0,
        lhr_house: 0
      }, { onConflict: 'month,year,city' })

    if (lhrError) {
      console.warn('Warning inserting Lahore data:', lhrError.message)
    }

    console.log('✅ Sample data inserted for current month!')

  } catch (error) {
    console.error('❌ Error creating monthly expenses table:', error)
  }
}

createMonthlyExpensesTable()