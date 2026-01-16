import { updateSession } from "@/lib/supabase/middleware"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { createServerClient } from "@supabase/ssr"

export async function middleware(request: NextRequest) {
  let response = await updateSession(request)
  
  // Create supabase client to check user
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        },
      },
    }
  )
  
  const { data: { user } } = await supabase.auth.getUser()
  
  // Job expense users: user2, userkar, userlah - restricted to only job-expenses and login
  const jobExpenseUsers = ["user2@whiteway.com", "userkar@whiteway.com", "userlah@whiteway.com"]
  
  // If job expense user is trying to access anything except job-expenses or login, redirect
  if (user && jobExpenseUsers.includes(user.email || "")) {
    const pathname = request.nextUrl.pathname
    // Only allow /job-expenses and /login paths
    if (!pathname.startsWith("/job-expenses") && !pathname.startsWith("/login")) {
      return NextResponse.redirect(new URL("/job-expenses", request.url))
    }
  }
  
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
