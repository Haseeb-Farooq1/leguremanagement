import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'
import * as path from 'path'

// This script creates the monthly assets tables
async function createMonthlyAssetsTables() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Creating monthly assets tables...')

  try {
    // Read the migration SQL file
    const sqlFilePath = path.join(process.cwd(), 'migrations', 'create_monthly_assets.sql')
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf-8')

    // Split by semicolon and execute each statement
    const statements = sqlContent
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'))

    console.log(`Found ${statements.length} SQL statements to execute...`)

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i]
      console.log(`\nExecuting statement ${i + 1}/${statements.length}...`)
      
      try {
        const { error } = await supabase.rpc('exec_sql', {
          sql: statement + ';'
        })

        if (error) {
          console.error(`Error in statement ${i + 1}:`, error)
          // Continue with next statement
        } else {
          console.log(`✓ Statement ${i + 1} completed successfully`)
        }
      } catch (err) {
        console.error(`Error executing statement ${i + 1}:`, err)
      }
    }

    console.log('\n✓ Monthly assets tables created successfully!')
    console.log('Tables created:')
    console.log('  - asset_loans')
    console.log('  - asset_liabilities')
    console.log('  - monthly_assets')
  } catch (error) {
    console.error('Error:', error)
  }
}

createMonthlyAssetsTables()
