"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"

interface JobExpense {
  id: string
  bill_number: string
  company_id: string
  city: string
  total_expenses: number
  duty_and_taxes: number | null
  job_card: number
  status: string
  created_at: string
  updated_at: string
  created_by: string | null
  company: {
    name: string
    location: string | null
  } | null
}

interface ViewJobExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  jobExpenseId: string
}

export function ViewJobExpenseDialog({ open, onOpenChange, jobExpenseId }: ViewJobExpenseDialogProps) {
  const [jobExpense, setJobExpense] = useState<JobExpense | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    if (open && jobExpenseId) {
      fetchJobExpense()
    }
  }, [open, jobExpenseId])

  const fetchJobExpense = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from("job_expenses")
        .select(`
          *,
          company:companies(name, location)
        `)
        .eq("id", jobExpenseId)
        .single()

      if (error) throw error

      setJobExpense(data)
    } catch (error: any) {
      console.error("Error fetching job expense:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to load job expense",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Loading...</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!jobExpense) {
    return null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Job Expense Details</DialogTitle>
        </DialogHeader>
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-muted-foreground">Job Number</Label>
              <p className="font-medium">{jobExpense.bill_number}</p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">City</Label>
              <div>
                <Badge variant="outline">{jobExpense.city}</Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Company</Label>
              <p className="font-medium">{jobExpense.company?.name || "Not assigned"}</p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Duty and Taxes</Label>
              <p className="font-medium text-lg">
                {jobExpense.duty_and_taxes !== null 
                  ? `Rs ${jobExpense.duty_and_taxes.toLocaleString()}` 
                  : '-'}
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Job Card</Label>
              <p className="font-medium text-lg">Rs {jobExpense.job_card.toLocaleString()}</p>
            </div>

            <div className="space-y-2 col-span-2">
              <Label className="text-muted-foreground">Total Expenses</Label>
              <p className="font-medium text-xl text-blue-600">
                Rs {((jobExpense.duty_and_taxes || 0) + jobExpense.job_card).toLocaleString()}
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Status</Label>
              <div>
                <Badge variant={jobExpense.status === 'draft' ? 'secondary' : 'default'}>
                  {jobExpense.status}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Created At</Label>
              <p>{new Date(jobExpense.created_at).toLocaleString()}</p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Updated At</Label>
              <p>{new Date(jobExpense.updated_at).toLocaleString()}</p>
            </div>

            {jobExpense.created_by && (
              <div className="space-y-2 col-span-2">
                <Label className="text-muted-foreground">Created By</Label>
                <p>{jobExpense.created_by}</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
