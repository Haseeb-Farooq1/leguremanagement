"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { ProtectedLayout } from "@/components/protected-layout"
import { AssetsManager } from "@/components/assets-manager"
import { Card, CardContent } from "@/components/ui/card"
import { AlertCircle } from "lucide-react"

export default function AssetsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  const isAdmin = user && (user.email === "haseebf793@gmail.com" || user.email === "whitewayint@hotmail.com")

  useEffect(() => {
    if (!loading && !isAdmin) {
      router.push("/")
    }
  }, [user, loading, router, isAdmin])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Only admins can access this page
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
              <p className="text-muted-foreground mb-4">
                This page is only accessible to administrators.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <ProtectedLayout>
      <AssetsManager />
    </ProtectedLayout>
  )
}
