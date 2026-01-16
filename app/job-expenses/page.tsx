"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { JobExpenseManager } from "@/components/job-expense-manager"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LogOut, Briefcase, BarChart2, User } from "lucide-react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"

export default function JobExpensesPage() {
  const { user, loading: authLoading, logout } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  
  const jobExpenseUsers = ["user2@whiteway.com", "userkar@whiteway.com", "userlah@whiteway.com"]
  const isJobExpenseUser = jobExpenseUsers.includes(user?.email || "")
  const isAdmin = user?.email === "admin@whiteway.com"

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login")
    }
  }, [user, authLoading, router])

  const handleLogout = async () => {
    try {
      await logout()
      
      toast({
        title: "Logged out successfully",
        description: "See you next time!",
      })
      
      router.push("/login")
    } catch (error) {
      console.error("Logout error:", error)
      toast({
        title: "Logout failed",
        description: "Please try again.",
        variant: "destructive",
      })
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Professional Header with Gradient */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <div className="h-14 w-14 rounded-xl bg-white flex items-center justify-center shadow-lg p-2">
                <img src="/logo.png" alt="White Way Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Job Expenses</h1>
                <p className="text-blue-100">Welcome, {user.email}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {!isJobExpenseUser && (
                <div className="flex items-center space-x-3">
                  <Link href="/bills">
                    <Button variant="secondary" className="bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/20" size="sm">
                      Bills
                    </Button>
                  </Link>
                  <Link href="/summary">
                    <Button variant="secondary" className="bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/20" size="sm">
                      Summary
                    </Button>
                  </Link>
                  {isAdmin && (
                    <Link href="/analytics">
                      <Button variant="secondary" className="bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/20 flex items-center gap-2" size="sm">
                        <BarChart2 className="h-4 w-4" />
                        Analytics
                      </Button>
                    </Link>
                  )}
                </div>
              )}
              <div className="flex items-center space-x-3 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-lg">
                <User className="h-4 w-4 text-white" />
                <span className="text-white font-medium">{user.email}</span>
              </div>
              <Button variant="secondary" className="bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/20" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className="bg-white shadow-elevated card-hover-effect">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Briefcase className="h-5 w-5 text-primary" />
              <span>Job Expenses Management</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <JobExpenseManager />
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
