import { createClient } from '@supabase/supabase-js'

// This script will set up authentication and create demo users
export async function setupAuthentication() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase configuration')
    return { success: false, error: 'Missing Supabase URL or key. Please check your .env.local file.' }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log('Setting up authentication...')

  try {
    // Try to create demo user via Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: 'admin@whiteway.com',
      password: 'admin123',
      options: {
        data: {
          full_name: 'System Administrator',
          role: 'admin'
        }
      }
    })

    if (authError) {
      // Check if user already exists
      if (authError.message.includes('already registered') || authError.message.includes('already exists')) {
        console.log('User already exists, testing login...')
        
        // Test if existing user can login
        const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
          email: 'admin@whiteway.com',
          password: 'admin123',
        })

        if (loginError) {
          return { 
            success: false, 
            error: `User exists but login failed: ${loginError.message}. You may need to reset the password in Supabase dashboard.`,
            needsManualSetup: true
          }
        }

        // Sign out after test
        await supabase.auth.signOut()

        return { 
          success: true, 
          message: 'Demo user already exists and login works!',
          credentials: {
            email: 'admin@whiteway.com',
            password: 'admin123'
          }
        }
      } else {
        return { 
          success: false, 
          error: `Failed to create user: ${authError.message}`,
          needsManualSetup: true
        }
      }
    }

    console.log('Demo user created successfully!')
    return { 
      success: true, 
      message: 'Authentication setup completed successfully',
      credentials: {
        email: 'admin@whiteway.com',
        password: 'admin123'
      }
    }

  } catch (error) {
    console.error('Error setting up authentication:', error)
    return { 
      success: false, 
      error: 'Failed to setup authentication. Please try manual setup.',
      needsManualSetup: true
    }
  }
}

// Function to create a regular user (without admin privileges)
export async function createRegularUser(email: string, password: string, fullName: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase configuration')
    return { success: false, error: 'Missing Supabase URL or key. Please check your .env.local file.' }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role: 'user'  // Regular user role
        }
      }
    })

    if (authError) {
      if (authError.message.includes('already registered') || authError.message.includes('already exists')) {
        return { 
          success: true, 
          message: 'User already exists!',
          credentials: { email, password }
        }
      } else {
        return { 
          success: false, 
          error: `Failed to create user: ${authError.message}`,
        }
      }
    }

    return { 
      success: true, 
      message: 'Regular user created successfully',
      credentials: { email, password }
    }

  } catch (error) {
    console.error('Error creating regular user:', error)
    return { 
      success: false, 
      error: 'Failed to create regular user.',
    }
  }
}

// Function to check if user can login
export async function testLogin(email: string, password: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return { success: false, error: 'Missing Supabase configuration' }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    // Sign out immediately after test
    await supabase.auth.signOut()

    return { success: true, message: 'Login test successful' }
  } catch (error) {
    return { success: false, error: 'Login test failed' }
  }
}

// Manual user creation instructions
export function getManualSetupInstructions() {
  return {
    title: "Manual Authentication Setup Required",
    instructions: [
      "1. Go to your Supabase Dashboard",
      "2. Navigate to Authentication → Users",
      "3. Click 'Add user' or 'Invite user'",
      "4. Enter email: admin@whiteway.com",
      "5. Enter password: admin123",
      "6. Set 'Auto Confirm User' to ON",
      "7. Click 'Send invitation' or 'Create user'",
      "8. The user should now be able to log in"
    ],
    alternativeMethod: [
      "Alternative: Use SQL Editor in Supabase Dashboard",
      "Run this SQL to create user directly:",
      `INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token,
        recovery_token
      ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        gen_random_uuid(),
        'authenticated',
        'authenticated',
        'admin@whiteway.com',
        crypt('admin123', gen_salt('bf')),
        NOW(),
        NOW(),
        NOW(),
        '',
        '',
        '',
        ''
      );`
    ]
  }
}
