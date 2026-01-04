import { createClient } from '@supabase/supabase-js'

// This script will add the date_lc column to the bills table
async function addDateLcColumn() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables')
    return
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Adding date_lc column to bills table...')

  try {
    const { error } = await supabase.rpc('exec_sql', {
      sql: `
        -- Add date_lc column to bills table if it doesn't exist
        DO $$ 
        BEGIN 
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'bills' AND column_name = 'date_lc'
          ) THEN
            ALTER TABLE public.bills ADD COLUMN date_lc DATE;
            RAISE NOTICE 'Column date_lc added successfully';
          ELSE
            RAISE NOTICE 'Column date_lc already exists';
          END IF;
        END $$;
      `
    })

    if (error) {
      console.error('Error adding date_lc column:', error)
      return
    }

    console.log('✅ Migration completed successfully!')
    console.log('date_lc column is now available in the bills table')

  } catch (error) {
    console.error('Migration failed:', error)
  }
}

// Run the migration
addDateLcColumn()
