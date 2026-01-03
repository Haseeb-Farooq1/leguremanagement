"use client"

import type React from "react"

import { useState } from "react"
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
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus, Building2, CheckCircle } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { formatDateForDB } from "@/lib/utils"

interface AddCompanyDialogProps {
  onSuccess?: (newCompany?: any) => void
}

export function AddCompanyDialog({ onSuccess }: AddCompanyDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    location: "",
    email: "",
    service_charges_kar: "",
    service_charges_lhr: "",
    opening_balance: "",
  })
  const { toast } = useToast()
  const supabase = createClient()

  const resetForm = () => {
    setFormData({ name: "", location: "", email: "", service_charges_kar: "", service_charges_lhr: "", opening_balance: "" })
    setSuccess(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Company name is required",
        variant: "destructive",
      })
      return
    }

    // Validate email format if provided
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      toast({
        title: "Error",
        description: "Please enter a valid email address",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      const insertData = {
        name: formData.name.trim(),
        location: formData.location.trim() || null,
        email: formData.email.trim() || null,
        service_charges_kar: formData.service_charges_kar ? parseFloat(formData.service_charges_kar) : 0,
        service_charges_lhr: formData.service_charges_lhr ? parseFloat(formData.service_charges_lhr) : 0,
        opening_balance: formData.opening_balance ? parseFloat(formData.opening_balance) : 0,
        gd_filing_kar: 500.00,
        gd_filing_lhr: 500.00,
        sales_tax_kar: 15.00,
        sales_tax_lhr: 16.00,
        created_at: new Date().toISOString(),
      }

      console.log("Creating company:", insertData)

      const { data, error } = await supabase
        .from("companies")
        .insert([insertData])
        .select()
        .single()

      if (error) {
        console.error("Supabase error:", error)
        
        if (error.code === "23505") {
          toast({
            title: "Error", 
            description: `A company named "${formData.name}" already exists. Please choose a different name.`,
            variant: "destructive",
          })
        } else if (error.code === "42P01") {
          toast({
            title: "Database Error",
            description: "Companies table does not exist. Please check your database setup.",
            variant: "destructive",
          })
        } else {
          toast({
            title: "Error",
            description: `Failed to add company: ${error.message}`,
            variant: "destructive",
          })
        }
        return
      }

      console.log("Company created successfully:", data)

      // Create initial transaction for opening balance if provided
      const openingBalanceValue = formData.opening_balance ? parseFloat(formData.opening_balance) : 0
      if (openingBalanceValue !== 0) {
        // Get the next serial number for this company
        const { data: lastTransaction } = await supabase
          .from("transactions")
          .select("serial_number")
          .eq("company_id", data.id)
          .order("serial_number", { ascending: false })
          .limit(1)
          .single()

        const nextSerialNumber = lastTransaction ? lastTransaction.serial_number + 1 : 1

        const transactionData = {
          company_id: data.id,
          serial_number: nextSerialNumber,
          transaction_date: formatDateForDB(new Date()),
          description: "Opening Balance",
          receipt_amount: openingBalanceValue > 0 ? openingBalanceValue : 0,
          payment_amount: openingBalanceValue < 0 ? Math.abs(openingBalanceValue) : 0,
          balance: openingBalanceValue,
        }

        const { error: transactionError } = await supabase
          .from("transactions")
          .insert([transactionData])

        if (transactionError) {
          console.error("Error creating opening balance transaction:", transactionError)
          toast({
            title: "Warning",
            description: "Company created but failed to create opening balance transaction.",
            variant: "destructive",
          })
        }
      }

      // Show success state briefly
      setSuccess(true)
      
      // Success toast
      toast({
        title: "Success!",
        description: `Company "${formData.name}" has been added successfully.`,
      })

      // Wait a moment to show success state, then close and reset
      setTimeout(() => {
        resetForm()
        setOpen(false)
        
        // Call the success callback to refresh the parent component
        if (onSuccess) {
          onSuccess(data)
        }
      }, 1500)

    } catch (error) {
      console.error("Error adding company:", error)
      toast({
        title: "Unexpected Error",
        description: "An unexpected error occurred. Please try again or check the console for details.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    resetForm()
    setOpen(false)
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!loading) {
      setOpen(newOpen)
      if (!newOpen) {
        resetForm()
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Company
        </Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {success ? (
              <>
                <CheckCircle className="h-5 w-5 text-green-600" />
                Company Added Successfully!
              </>
            ) : (
              <>
                <Building2 className="h-5 w-5" />
                Add New Company
              </>
            )}
          </DialogTitle>
          <DialogDescription>
            {success 
              ? "The company has been added to your clearing management system."
              : "Add a new company to manage their clearing transactions and financial records."
            }
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="py-6 text-center">
            <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
            <p className="text-lg font-semibold text-green-700">
              "{formData.name}" added successfully!
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Refreshing company list...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Company Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter company name"
                  required
                  disabled={loading}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Enter location (optional)"
                  disabled={loading}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter company email (optional)"
                  disabled={loading}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="service_charges_kar">Service Charges - Karachi (PKR)</Label>
                <Input
                  id="service_charges_kar"
                  type="number"
                  step="0.01"
                  value={formData.service_charges_kar}
                  onChange={(e) => setFormData({ ...formData, service_charges_kar: e.target.value })}
                  placeholder="Enter service charges for Karachi"
                  disabled={loading}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="service_charges_lhr">Service Charges - Lahore (PKR)</Label>
                <Input
                  id="service_charges_lhr"
                  type="number"
                  step="0.01"
                  value={formData.service_charges_lhr}
                  onChange={(e) => setFormData({ ...formData, service_charges_lhr: e.target.value })}
                  placeholder="Enter service charges for Lahore"
                  disabled={loading}
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="opening_balance">Opening Balance (PKR)</Label>
                <Input
                  id="opening_balance"
                  type="number"
                  step="0.01"
                  value={formData.opening_balance}
                  onChange={(e) => setFormData({ ...formData, opening_balance: e.target.value })}
                  placeholder="Enter opening balance (positive for bill amount, negative for payment)"
                  disabled={loading}
                />
                <p className="text-xs text-muted-foreground">
                  Positive values add to bill amount, negative values add to payments received
                </p>
              </div>
            </div>
            
            <DialogFooter className="flex flex-row justify-end gap-2 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleCancel} 
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Company
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}