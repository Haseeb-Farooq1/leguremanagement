const { createClient } = require('@supabase/supabase-js')

async function migrateSalesTax() {
  // Create Supabase client using environment variables
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Adding sales tax columns to companies table...')

  try {
    // Check if columns already exist
    const { data: columns, error: columnsError } = await supabase
      .from('companies')
      .select('*')
      .limit(1)

    if (columnsError) {
      console.error('Error checking existing columns:', columnsError)
      return
    }

    const firstCompany = columns[0]
    if (firstCompany && ('sales_tax_kar' in firstCompany) && ('sales_tax_lhr' in firstCompany)) {
      console.log('Sales tax columns already exist!')
      return
    }

    // Add default sales tax values to all existing companies
    const { data: companies, error: fetchError } = await supabase
      .from('companies')
      .select('id')

    if (fetchError) {
      console.error('Error fetching companies:', fetchError)
      return
    }

    // Update all companies with default sales tax values
    for (const company of companies) {
      const { error: updateError } = await supabase
        .from('companies')
        .update({
          sales_tax_kar: 15.00,
          sales_tax_lhr: 16.00
        })
        .eq('id', company.id)

      if (updateError) {
        console.error(`Error updating company ${company.id}:`, updateError)
      }
    }

    console.log('Successfully migrated sales tax configuration!')
    console.log(`Updated ${companies.length} companies with default sales tax rates`)

  } catch (error) {
    console.error('Migration failed:', error)
  }
}

migrateSalesTax()
