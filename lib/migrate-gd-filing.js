import { createClient } from '@supabase/supabase-js'

// This script will add GD filing coupon fields to the companies table
async function addGdFilingFields() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Adding GD filing coupon fields to companies table...')

  try {
    // Add GD filing coupon fields to companies table
    const { error } = await supabase.rpc('exec_sql', {
      sql: `
        -- Add GD filing coupon fields to companies table
        ALTER TABLE public.companies 
        ADD COLUMN IF NOT EXISTS gd_filing_kar DECIMAL(10,2) DEFAULT 750.00,
        ADD COLUMN IF NOT EXISTS gd_filing_lhr DECIMAL(10,2) DEFAULT 750.00;

        -- Update existing companies with default GD filing coupon values if they don't have them
        UPDATE public.companies 
        SET 
          gd_filing_kar = COALESCE(gd_filing_kar, 750.00),
          gd_filing_lhr = COALESCE(gd_filing_lhr, 750.00)
        WHERE gd_filing_kar IS NULL OR gd_filing_lhr IS NULL;
      `
    })

    if (error) {
      console.error('Error adding GD filing fields:', error)
      return
    }

    console.log('✅ Successfully added GD filing coupon fields to companies table')

  } catch (error) {
    console.error('Error:', error)
  }
}

// Run the migration
addGdFilingFields()
