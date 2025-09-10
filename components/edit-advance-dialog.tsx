"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
}

interface Advance {
  id: string
  company_id: string
  advance_no: string
  date: string
  amount: number
  description: string | null
  status: string
}

interface EditAdvanceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  advanceId: string
  onSuccess: () => void
}

export function EditAdvanceDialog({ open, onOpenChange, advanceId, onSuccess }: EditAdvanceDialogProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [advance, setAdvance] = useState<Advance | null>(null)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    company_id: "",
    date: "",
    amount: "",
    description: "",
  })
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    if (open && advanceId) {
      fetchCompanies()
      fetchAdvance()
    }
  }, [open, advanceId])

  const fetchCompanies = async () => {
    try {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, location")
        .order("name")

      if (error) {
        console.error("Error fetching companies:", error)
        toast({
          title: "Error",
          description: "Failed to load companies",
          variant: "destructive",
        })
        return
      }

      setCompanies(data || [])
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching companies",
        variant: "destructive",
      })
    }
  }

  const fetchAdvance = async () => {
    try {
      const { data, error } = await supabase
        .from("advances")
        .select("*")
        .eq("id", advanceId)
        .single()

      if (error) {
        console.error("Error fetching advance:", error)
        toast({
          title: "Error",
          description: `Failed to load advance: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      setAdvance(data)
      setFormData({
        company_id: data.company_id,
        date: data.date,
        amount: data.amount.toString(),
        description: data.description || "",
      })
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching advance",
        variant: "destructive",
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.company_id || !formData.amount || !formData.date) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)

      const advanceData = {
        company_id: formData.company_id,
        date: formData.date,
        amount: parseFloat(formData.amount),
        description: formData.description || null,
        status: "pending_review", // Updated advances go back to pending review
      }

      const { error } = await supabase
        .from("advances")
        .update(advanceData)
        .eq("id", advanceId)

      if (error) {
        console.error("Error updating advance:", error)
        toast({
          title: "Error",
          description: `Failed to update advance: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Success",
        description: "Advance payment updated successfully",
      })

      onSuccess()
      onOpenChange(false)
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while updating advance",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  if (!advance) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Loading...</DialogTitle>
          </DialogHeader>
          <div className="p-6">
            <div className="text-center">Loading advance details...</div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogOverlay />
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Advance Payment</DialogTitle>
          <DialogDescription>
            Update the advance payment details.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="date">Date *</Label>
            <Input
              id="date"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company">Client *</Label>
            <Select 
              value={formData.company_id} 
              onValueChange={(value) => setFormData(prev => ({ ...prev, company_id: value }))}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a client" />
              </SelectTrigger>
              <SelectContent>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                    {company.location && ` - ${company.location}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Advance Amount (Rs) *</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              min="0"
              value={formData.amount}
              onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
              placeholder="0.00"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Optional description or notes"
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Advance"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
