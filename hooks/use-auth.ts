"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"

interface User {
  email: string
  role: "admin" | "user"
  name: string
  isAuthenticated: boolean
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    checkAuth()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log("Auth state change:", event, session?.user?.email)
        if (event === 'SIGNED_OUT' || !session) {
          setUser(null)
          localStorage.removeItem("user")
        } else if (session?.user) {
          const userData = {
            email: session.user.email!,
            role: session.user.user_metadata?.role || "user",
            name: session.user.user_metadata?.full_name || session.user.email!,
            isAuthenticated: true
          }
          console.log("Setting user from Supabase session:", userData)
          setUser(userData)
        }
        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const checkAuth = async () => {
    try {
      // Check Supabase auth first
      const { data: { user: supabaseUser } } = await supabase.auth.getUser()
      
      if (supabaseUser) {
        const userData = {
          email: supabaseUser.email!,
          role: supabaseUser.user_metadata?.role || "user",
          name: supabaseUser.user_metadata?.full_name || supabaseUser.email!,
          isAuthenticated: true
        }
        console.log("Supabase user found:", userData)
        setUser(userData)
      } else {
        // Check localStorage for simple auth
        const userData = localStorage.getItem("user")
        if (userData) {
          const parsedUser = JSON.parse(userData)
          if (parsedUser.isAuthenticated) {
            console.log("localStorage user found:", parsedUser)
            setUser(parsedUser)
          }
        } else {
          console.log("No user found in localStorage or Supabase")
        }
      }
    } catch (error) {
      console.error("Auth check error:", error)
    } finally {
      setLoading(false)
    }
  }

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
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
          { email: "whitewayint@hotmail.com", password: "legure1230", role: "admin" as const, name: "Admin User" },
          { email: "haseebf793@gmail.com", password: "legure1230", role: "admin" as const, name: "Haseeb Farooq" },
          { email: "user1@whiteway.com", password: "user1", role: "user" as const, name: "User One" }
        ]

        const foundUser = users.find(u => u.email === email.trim() && u.password === password)
        
        if (!foundUser) {
          return { success: false, error: "Invalid email or password" }
        }

        // Store user info in localStorage for simple auth
        const userData = {
          email: foundUser.email,
          role: foundUser.role,
          name: foundUser.name,
          isAuthenticated: true
        }
        
        localStorage.setItem("user", JSON.stringify(userData))
        setUser(userData)

        return { success: true }
      }

      // If Supabase Auth succeeds
      if (authData.user) {
        const userData = {
          email: authData.user.email!,
          role: (authData.user.user_metadata?.role || "user") as "admin" | "user",
          name: authData.user.user_metadata?.full_name || authData.user.email!,
          isAuthenticated: true
        }
        setUser(userData)
        return { success: true }
      }

      return { success: false, error: "Authentication failed" }

    } catch (err) {
      console.error("Login error:", err)
      return { success: false, error: "An unexpected error occurred. Please try again." }
    }
  }

  const logout = async () => {
    try {
      // Sign out from Supabase
      await supabase.auth.signOut()
      
      // Clear localStorage
      localStorage.removeItem("user")
      
      setUser(null)
    } catch (error) {
      console.error("Logout error:", error)
      throw error
    }
  }

  return { user, loading, login, logout, checkAuth }
}
