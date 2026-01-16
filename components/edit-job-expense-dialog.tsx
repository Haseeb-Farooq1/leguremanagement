"use client"
// Edit Job Expense Dialog Component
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
  const [jobNumber, setJobNumber] = useState("")
  const [billNumber, setBillNumber] = useState("")
  const [city, setCity] = useState("KAR")
  const [totalExpenses, setTotalExpenses] = useState("")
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

      setJobNumber(data.job_number)
      setBillNumber(data.bill_number)
      setCity(data.city)
      setTotalExpenses(data.total_expenses.toString())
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

    if (!jobNumber || !billNumber || !totalExpenses) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    const expensesNum = parseFloat(totalExpenses)
    if (isNaN(expensesNum) || expensesNum < 0) {
      toast({
        title: "Error",
        description: "Please enter a valid expense amount",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase
        .from("job_expenses")
        .update({
          job_number: jobNumber,
          bill_number: billNumber,
          city: city,
          total_expenses: expensesNum,
          updated_at: new Date().toISOString(),
        })
        .eq("id", jobExpenseId)

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          toast({
            title: "Error",
            description: "A job expense with this bill number and city already exists",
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
              <Label htmlFor="jobNumber">Job Number *</Label>
              <Input
                id="jobNumber"
                value={jobNumber}
                onChange={(e) => setJobNumber(e.target.value)}
                placeholder="Enter job number"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="billNumber">Bill Number *</Label>
              <Input
                id="billNumber"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                placeholder="Enter bill number"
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
                  <SelectItem value="LAH">Lahore (LAH)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalExpenses">Total Expenses (Rs) *</Label>
              <Input
                id="totalExpenses"
                type="number"
                step="0.01"
                value={totalExpenses}
                onChange={(e) => setTotalExpenses(e.target.value)}
                placeholder="0.00"
                required
              />
            </div>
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
