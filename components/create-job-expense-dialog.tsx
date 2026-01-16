"use client"
// Create Job Expense Dialog Component
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/hooks/use-auth"

interface Company {
  id: string
  name: string
  location: string | null
}

interface CreateJobExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  companies: Company[]
}

export function CreateJobExpenseDialog({ open, onOpenChange, onSuccess, companies }: CreateJobExpenseDialogProps) {
  const [loading, setLoading] = useState(false)
  const [jobNumber, setJobNumber] = useState("")
  const [billNumber, setBillNumber] = useState("")
  const [city, setCity] = useState("KAR")
  const [totalExpenses, setTotalExpenses] = useState("")
  const { toast } = useToast()
  const { user } = useAuth()
  const supabase = createClient()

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
        .insert({
          job_number: jobNumber,
          bill_number: billNumber,
          company_id: null,
          city: city,
          total_expenses: expensesNum,
          status: "draft",
          created_by: user?.email || null,
        })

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
        description: "Job expense created successfully",
      })

      // Reset form
      setJobNumber("")
      setBillNumber("")
      setCity("KAR")
      setTotalExpenses("")

      onSuccess()
    } catch (error: any) {
      console.error("Error creating job expense:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to create job expense",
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
          <DialogTitle>Create Job Expense</DialogTitle>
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
              {loading ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
