"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
}

interface EditJobExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  jobExpenseId: string
  companies: Company[]
}

export function EditJobExpenseDialog({ open, onOpenChange, onSuccess, jobExpenseId, companies }: EditJobExpenseDialogProps) {
  const [loading, setLoading] = useState(false)
  const [billNumber, setBillNumber] = useState("")
  const [city, setCity] = useState("KAR")
  const [dutyAndTaxes, setDutyAndTaxes] = useState("")
  const [jobCard, setJobCard] = useState("")
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    if (open && jobExpenseId) {
      fetchJobExpense()
    }
  }, [open, jobExpenseId])

  const fetchJobExpense = async () => {
    try {
      const { data, error } = await supabase
        .from("job_expenses")
        .select("*")
        .eq("id", jobExpenseId)
        .single()

      if (error) throw error

      setBillNumber(data.bill_number)
      setCity(data.city)
      setDutyAndTaxes(data.duty_and_taxes !== null ? data.duty_and_taxes.toString() : "")
      setJobCard(data.job_card?.toString() || "0")
    } catch (error: any) {
      console.error("Error fetching job expense:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to load job expense",
        variant: "destructive",
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!billNumber) {
      toast({
        title: "Error",
        description: "Please fill in job number",
        variant: "destructive",
      })
      return
    }

    if (!jobCard) {
      toast({
        title: "Error",
        description: "Please fill in job card amount",
        variant: "destructive",
      })
      return
    }

    const dutyAndTaxesNum = dutyAndTaxes ? parseFloat(dutyAndTaxes) : null
    const jobCardNum = parseFloat(jobCard)
    
    if (dutyAndTaxes && (isNaN(dutyAndTaxesNum!) || dutyAndTaxesNum! < 0)) {
      toast({
        title: "Error",
        description: "Please enter a valid duty and taxes amount",
        variant: "destructive",
      })
      return
    }
    
    if (jobCard && (isNaN(jobCardNum) || jobCardNum < 0)) {
      toast({
        title: "Error",
        description: "Please enter a valid job card amount",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      const totalExpenses = (dutyAndTaxesNum || 0) + jobCardNum
      
      // Find the active bill with this bill number and city to get the company
      const { data: activeBill, error: billError } = await supabase
        .from("bills")
        .select("company_id")
        .eq("bill_no", billNumber)
        .eq("city", city)
        .neq("status", "deleted")
        .maybeSingle()

      if (billError) {
        console.error("Error checking for active bill:", billError)
      }
      
      const { error } = await supabase
        .from("job_expenses")
        .update({
          job_number: billNumber,
          bill_number: billNumber,
          company_id: activeBill?.company_id || null,
          city: city,
          duty_and_taxes: dutyAndTaxesNum,
          job_card: jobCardNum,
          total_expenses: totalExpenses,
          updated_at: new Date().toISOString(),
        })
        .eq("id", jobExpenseId)

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          toast({
            title: "Error",
            description: "A job expense with this job number and city already exists",
            variant: "destructive",
          })
        } else {
          throw error
        }
        return
      }

      toast({
        title: "Success",
        description: "Job expense updated successfully",
      })

      onSuccess()
    } catch (error: any) {
      console.error("Error updating job expense:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to update job expense",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Job Expense</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="billNumber">Job Number *</Label>
              <Input
                id="billNumber"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                placeholder="Enter job number"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="city">City *</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger id="city">
                  <SelectValue placeholder="Select city" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="KAR">Karachi (KAR)</SelectItem>
                  <SelectItem value="LHR">Lahore (LHR)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dutyAndTaxes">Duty and Taxes (Rs)</Label>
              <Input
                id="dutyAndTaxes"
                type="number"
                step="0.01"
                value={dutyAndTaxes}
                onChange={(e) => setDutyAndTaxes(e.target.value)}
                placeholder="0.00 (optional)"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="jobCard">Job Card (Rs) *</Label>
              <Input
                id="jobCard"
                type="number"
                step="0.01"
                value={jobCard}
                onChange={(e) => setJobCard(e.target.value)}
                placeholder="Enter job card amount"
                required
              />
            </div>
            
            {(dutyAndTaxes || jobCard) && (
              <div className="p-3 bg-blue-50 rounded-lg">
                <Label className="text-sm text-blue-900">Total Expenses</Label>
                <p className="text-lg font-bold text-blue-900">
                  Rs {((parseFloat(dutyAndTaxes) || 0) + (parseFloat(jobCard) || 0)).toLocaleString()}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
