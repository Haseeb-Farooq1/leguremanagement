// Script to create a test user for testing ledger restrictions
// Run this with: npm run create-test-user

const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase configuration in .env')
  console.log('Please ensure you have:')
  console.log('NEXT_PUBLIC_SUPABASE_URL=your_supabase_url')
  console.log('NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function createTestUser() {
  try {
    console.log('🔧 Creating test user...')
    
    const { data, error } = await supabase.auth.signUp({
      email: 'user@whiteway.com',
      password: 'user123',
      options: {
        data: {
          full_name: 'Test User',
          role: 'user'
        }
      }
    })

    if (error) {
      if (error.message.includes('already registered') || error.message.includes('already exists')) {
        console.log('✅ Test user already exists!')
        console.log('📧 Email: user@whiteway.com')
        console.log('🔑 Password: user123')
        console.log('🚫 This user will NOT have access to the Ledger tab')
      } else {
        console.error('❌ Error creating test user:', error.message)
      }
    } else {
      console.log('✅ Test user created successfully!')
      console.log('📧 Email: user@whiteway.com')
      console.log('🔑 Password: user123')
      console.log('🚫 This user will NOT have access to the Ledger tab')
    }

    console.log('\n📝 Testing Instructions:')
    console.log('1. Login with admin@whiteway.com / admin123 - You will see the Ledger tab')
    console.log('2. Logout and login with user@whiteway.com / user123 - You will NOT see the Ledger tab')
    console.log('3. Only admin@whiteway.com has access to the Ledger Management tab')

  } catch (error) {
    console.error('❌ Unexpected error:', error)
  }
}

createTestUser()
