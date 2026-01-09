import { createBrowserClient } from "@supabase/ssr"

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Missing Supabase environment variables")
    console.error("NEXT_PUBLIC_SUPABASE_URL:", supabaseUrl)
    console.error("NEXT_PUBLIC_SUPABASE_ANON_KEY:", supabaseAnonKey ? "Present" : "Missing")
    throw new Error("Missing Supabase environment variables. Please check your .env.local file.")
  }

  // Validate URL format
  if (!supabaseUrl.startsWith('http://') && !supabaseUrl.startsWith('https://')) {
    console.error("Invalid Supabase URL format:", supabaseUrl)
    throw new Error(`Invalid Supabase URL format: ${supabaseUrl}. URL must start with http:// or https://`)
  }

  if (!supabaseUrl.includes('.supabase.co') && !supabaseUrl.includes('localhost')) {
    console.warn("Warning: Supabase URL does not contain '.supabase.co':", supabaseUrl)
  }

  console.log("Supabase client initialized with URL:", supabaseUrl.substring(0, 30) + "...")

  return createBrowserClient(supabaseUrl, supabaseAnonKey)
}
