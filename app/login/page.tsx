"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Eye, EyeOff, LogIn } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createClient()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      // First try to sign in with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      })

      if (authError) {
        // If Supabase Auth fails, try simple authentication
        console.log("Supabase auth failed, trying simple auth:", authError.message)
        
        // Define hardcoded users
        const users = [
          { email: "whitewayint@hotmail.com", password: "legure1230", role: "admin", name: "Admin User" },
          { email: "haseebf793@gmail.com", password: "legure1230", role: "admin", name: "Haseeb Farooq" },
          { email: "user1@whiteway.com", password: "user1", role: "user", name: "User One" }
        ]

        const user = users.find(u => u.email === email.trim() && u.password === password)
        
        if (!user) {
          setError("Invalid email or password")
          return
        }

        // Store user info in localStorage for simple auth
        localStorage.setItem("user", JSON.stringify({
          email: user.email,
          role: user.role,
          name: user.name,
          isAuthenticated: true
        }))

        console.log("User logged in:", { email: user.email, role: user.role, name: user.name })

        toast({
          title: "Login Successful",
          description: `Welcome back, ${user.name}!`,
        })

        // Redirect all users to main page - tab visibility is handled there
        console.log("Redirecting user to main page")
        setTimeout(() => {
          router.replace("/")
        }, 200)
        return
      }

      // If Supabase Auth succeeds, redirect to main page
      if (authData.user) {
        toast({
          title: "Login Successful",
          description: `Welcome back!`,
        })

        // Redirect all users to main page - tab visibility is handled there
        setTimeout(() => {
          router.replace("/")
        }, 200)
      }

    } catch (err) {
      console.error("Login error:", err)
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <div className="h-12 w-12 rounded-full bg-blue-600 flex items-center justify-center">
              <LogIn className="h-6 w-6 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl text-center">Welcome Back</CardTitle>
          <CardDescription className="text-center">
            Sign in to your Clearing Management account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-gray-400" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-400" />
                  )}
                </Button>
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 text-sm text-gray-600 space-y-2">
            <div className="border-t pt-4">
              <p className="font-semibold mb-2">Demo Accounts:</p>
              <div className="space-y-1 text-xs">
                <div>
                  <strong>Admin:</strong> whitewayint@hotmail.com / legure1230
                </div>
                <div>
                  <strong>Admin:</strong> haseebf793@gmail.com / legure1230
                </div>
                <div>
                  <strong>User:</strong> user1@whiteway.com / user1
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
