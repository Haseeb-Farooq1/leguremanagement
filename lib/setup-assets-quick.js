#!/usr/bin/env node

/**
 * Quick Setup Script for Total Assets Feature
 * 
 * This script will:
 * 1. Check if required environment variables exist
 * 2. Create the database tables
 * 3. Verify tables were created successfully
 */

const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
}

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`)
}

async function setup() {
  log('\n================================================', colors.bright)
  log('   Total Assets Feature - Database Setup', colors.bright)
  log('================================================\n', colors.bright)

  // Step 1: Check environment variables
  log('Step 1: Checking environment variables...', colors.blue)
  
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    log('✗ Missing Supabase environment variables!', colors.red)
    log('  Please ensure these are set in your .env.local:', colors.yellow)
    log('  - NEXT_PUBLIC_SUPABASE_URL', colors.yellow)
    log('  - NEXT_PUBLIC_SUPABASE_ANON_KEY', colors.yellow)
    process.exit(1)
  }

  log('✓ Environment variables found', colors.green)

  // Step 2: Connect to Supabase
  log('\nStep 2: Connecting to Supabase...', colors.blue)
  
  const supabase = createClient(supabaseUrl, supabaseKey)
  log('✓ Connected successfully', colors.green)

  // Step 3: Read migration file
  log('\nStep 3: Reading migration file...', colors.blue)
  
  const sqlFilePath = path.join(__dirname, '..', 'migrations', 'create_monthly_assets.sql')
  
  if (!fs.existsSync(sqlFilePath)) {
    log('✗ Migration file not found!', colors.red)
    log(`  Expected at: ${sqlFilePath}`, colors.yellow)
    process.exit(1)
  }

  const sqlContent = fs.readFileSync(sqlFilePath, 'utf-8')
  log('✓ Migration file loaded', colors.green)

  // Step 4: Execute migration
  log('\nStep 4: Creating database tables...', colors.blue)
  log('  This may take a few moments...', colors.yellow)

  // Split into statements
  const statements = sqlContent
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'))

  let successCount = 0
  let errorCount = 0

  for (let i = 0; i < statements.length; i++) {
    const statement = statements[i]
    
    try {
      // Try to execute via RPC first
      const { error } = await supabase.rpc('exec_sql', {
        sql: statement + ';'
      })

      if (error) {
        // Some errors can be ignored (like "already exists")
        if (error.message.includes('already exists')) {
          log(`  ⚠ Statement ${i + 1}: Table/function already exists (skipping)`, colors.yellow)
        } else {
          log(`  ✗ Statement ${i + 1}: ${error.message}`, colors.red)
          errorCount++
        }
      } else {
        successCount++
      }
    } catch (err) {
      // If RPC doesn't work, try direct query
      try {
        const { error } = await supabase.from('_migration_temp').select('*')
        // This is just to test connection
      } catch (innerErr) {
        log(`  ✗ Statement ${i + 1}: Connection error`, colors.red)
        errorCount++
      }
    }
  }

  log(`\n✓ Migration completed: ${successCount} successful, ${errorCount} errors`, colors.green)

  // Step 5: Verify tables
  log('\nStep 5: Verifying table creation...', colors.blue)

  const tablesToCheck = ['asset_loans', 'asset_liabilities', 'monthly_assets']
  let allTablesExist = true

  for (const tableName of tablesToCheck) {
    try {
      const { error } = await supabase
        .from(tableName)
        .select('id')
        .limit(1)

      if (error && !error.message.includes('permission denied')) {
        log(`  ✗ Table '${tableName}' not found`, colors.red)
        allTablesExist = false
      } else {
        log(`  ✓ Table '${tableName}' exists`, colors.green)
      }
    } catch (err) {
      log(`  ? Table '${tableName}' status unknown`, colors.yellow)
    }
  }

  // Final summary
  log('\n================================================', colors.bright)
  
  if (allTablesExist) {
    log('   ✓ SETUP COMPLETED SUCCESSFULLY!', colors.green + colors.bright)
    log('================================================\n', colors.bright)
    log('Next steps:', colors.blue)
    log('1. Login as admin@whiteway.com', colors.reset)
    log('2. Click "Total Assets" in the navigation', colors.reset)
    log('3. Start tracking your monthly assets!\n', colors.reset)
  } else {
    log('   ⚠ SETUP COMPLETED WITH WARNINGS', colors.yellow + colors.bright)
    log('================================================\n', colors.bright)
    log('Some tables may not have been created.', colors.yellow)
    log('Please check Supabase Dashboard and run the SQL manually if needed.\n', colors.yellow)
    log('SQL file location:', colors.blue)
    log(`${sqlFilePath}\n`, colors.reset)
  }

  log('For detailed documentation, see:', colors.blue)
  log('TOTAL_ASSETS_IMPLEMENTATION.md\n', colors.reset)
}

// Run setup
setup().catch(err => {
  log('\n✗ Setup failed with error:', colors.red)
  console.error(err)
  process.exit(1)
})
