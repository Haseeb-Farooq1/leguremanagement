"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function MigrationPage() {
  const [status, setStatus] = useState("")
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const supabase = createClient()

  // Block job expense users
  const isJobExpenseUser = user && (user.email === "user2@whiteway.com" || user.email === "userKar@whiteway.com" || user.email === "userLah@whiteway.com")

  useEffect(() => {
    if (!authLoading && isJobExpenseUser) {
      router.push("/job-expenses")
    }
  }, [authLoading, isJobExpenseUser, router])

  const runMigration = async () => {
    setLoading(true)
    setStatus("Starting migration...")

    try {
      // Check if sales tax columns exist by trying to fetch them
      const { data: testCompany, error: testError } = await supabase
        .from('companies')
        .select('sales_tax_kar, sales_tax_lhr')
        .limit(1)
        .single()

      if (!testError && testCompany && 'sales_tax_kar' in testCompany) {
        setStatus("Sales tax columns already exist! Migration not needed.")
        setLoading(false)
        return
      }

      setStatus("Sales tax columns don't exist. This migration needs to be run in Supabase SQL editor.")
      
      // Show the SQL that needs to be run
      const sqlScript = `
-- Add sales tax configuration to companies table
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS sales_tax_kar DECIMAL(5,2) DEFAULT 15.00,
ADD COLUMN IF NOT EXISTS sales_tax_lhr DECIMAL(5,2) DEFAULT 16.00;

-- Update existing companies with default values
UPDATE public.companies 
SET sales_tax_kar = 15.00, sales_tax_lhr = 16.00 
WHERE sales_tax_kar IS NULL OR sales_tax_lhr IS NULL;
      `
      
      setStatus(`Please run this SQL in your Supabase SQL editor:

${sqlScript}

After running the SQL, refresh this page and try again.`)

    } catch (error: any) {
      setStatus(`Error: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const testConnection = async () => {
    setLoading(true)
    setStatus("Testing database connection...")

    try {
      const { data, error } = await supabase
        .from('companies')
        .select('count')
        .limit(1)

      if (error) {
        setStatus(`Database connection failed: ${error.message}`)
      } else {
        setStatus("Database connection successful!")
      }
    } catch (error: any) {
      setStatus(`Error: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Database Migration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Button onClick={testConnection} disabled={loading}>
              Test Database Connection
            </Button>
            <Button onClick={runMigration} disabled={loading}>
              Check Sales Tax Migration
            </Button>
          </div>
          
          {status && (
            <div className="p-4 bg-gray-100 rounded-md">
              <pre className="whitespace-pre-wrap text-sm">{status}</pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
