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
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Plus, Receipt, Calculator } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
  email?: string | null
}

interface AddTransactionDialogProps {
  company: Company
  onSuccess: () => void
}

export function AddTransactionDialog({ company, onSuccess }: AddTransactionDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    serial_number: "",
    transaction_date: new Date().toISOString().split("T")[0],
    description: "",
    receipt_amount: "",
    payment_amount: "",
    transaction_type: "", // "receipt" or "payment" to help users
    your_ref: "",
  })
  const { toast } = useToast()
  const supabase = createClient()

  const resetForm = () => {
    setFormData({
      serial_number: "",
      transaction_date: new Date().toISOString().split("T")[0],
      description: "",
      receipt_amount: "",
      payment_amount: "",
      transaction_type: "",
      your_ref: "",
    })
  }

  const handleTransactionTypeChange = (type: string) => {
    setFormData({
      ...formData,
      transaction_type: type,
      receipt_amount: type === "receipt" ? formData.receipt_amount : "",
      payment_amount: type === "payment" ? formData.payment_amount : "",
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.serial_number || !formData.description) {
      toast({
        title: "Error",
        description: "Serial number and description are required",
        variant: "destructive",
      })
      return
    }

    // Ensure we have valid numbers, default to 0 if empty or invalid
    const receiptAmount = formData.receipt_amount ? Number.parseFloat(formData.receipt_amount) : 0
    const paymentAmount = formData.payment_amount ? Number.parseFloat(formData.payment_amount) : 0

    // Check for NaN values
    if (isNaN(receiptAmount) || isNaN(paymentAmount)) {
      toast({
        title: "Error",
        description: "Please enter valid numbers for amounts",
        variant: "destructive",
      })
      return
    }

    if (receiptAmount === 0 && paymentAmount === 0) {
      toast({
        title: "Error",
        description: "Either receipt or payment amount must be greater than 0",
        variant: "destructive",
      })
      return
    }

    if (receiptAmount > 0 && paymentAmount > 0) {
      toast({
        title: "Error",
        description: "A transaction cannot be both a receipt and a payment. Please specify only one amount.",
        variant: "destructive",
      })
      return
    }

    if (receiptAmount < 0 || paymentAmount < 0) {
      toast({
        title: "Error",
        description: "Amounts cannot be negative",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      const transactionData = {
        company_id: company.id,
        serial_number: Number.parseInt(formData.serial_number),
        transaction_date: formData.transaction_date,
        description: formData.description.trim(),
        receipt_amount: receiptAmount,
        payment_amount: paymentAmount,
        your_ref: formData.your_ref.trim() || null,
        created_at: new Date().toISOString(),
      }

      console.log("Inserting transaction data:", transactionData)

      const { data, error } = await supabase
        .from("transactions")
        .insert([transactionData])
        .select()
        .single()

      if (error) {
        console.error("Supabase error:", error)
        
        if (error.code === "23505") {
          toast({
            title: "Error",
            description: "A transaction with this serial number already exists for this company",
            variant: "destructive",
          })
        } else if (error.code === "42P01") {
          toast({
            title: "Error",
            description: "Transactions table does not exist. Please check your database setup.",
            variant: "destructive",
          })
        } else if (error.code === "23503") {
          toast({
            title: "Error",
            description: "Company not found. Please refresh the page and try again.",
            variant: "destructive",
          })
        } else {
          toast({
            title: "Error",
            description: `Failed to add transaction: ${error.message}`,
            variant: "destructive",
          })
        }
        return
      }

      console.log("Transaction created successfully:", data)

      const transactionType = receiptAmount > 0 ? "receipt" : "payment"
      const amount = receiptAmount > 0 ? receiptAmount : paymentAmount

      toast({
        title: "Success",
        description: `${transactionType.charAt(0).toUpperCase() + transactionType.slice(1)} of Rs ${amount.toFixed(2)} added successfully`,
      })

      resetForm()
      setOpen(false)
      onSuccess()

    } catch (error) {
      console.error("Error adding transaction:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please check the console for details.",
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

  // Calculate current balance with proper number handling
  const receiptAmount = formData.receipt_amount ? Number.parseFloat(formData.receipt_amount) : 0
  const paymentAmount = formData.payment_amount ? Number.parseFloat(formData.payment_amount) : 0
  const currentBalance = (isNaN(receiptAmount) ? 0 : receiptAmount) - (isNaN(paymentAmount) ? 0 : paymentAmount)

  return (
    <Dialog open={open} onOpenChange={(newOpen: boolean) => {
      setOpen(newOpen)
      if (!newOpen) {
        resetForm()
      }
    }}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Transaction
        </Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Add New Transaction
          </DialogTitle>
          <DialogDescription>
            Add a new transaction record for <strong>{company.name}</strong>.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="serial_number">Serial Number *</Label>
                <Input
                  id="serial_number"
                  type="number"
                  min="1"
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  placeholder="1"
                  required
                  disabled={loading}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="transaction_date">Date *</Label>
                <Input
                  id="transaction_date"
                  type="date"
                  value={formData.transaction_date}
                  onChange={(e) => setFormData({ ...formData, transaction_date: e.target.value })}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="transaction_type">Transaction Type *</Label>
              <Select onValueChange={handleTransactionTypeChange} value={formData.transaction_type}>
                <SelectTrigger>
                  <SelectValue placeholder="Select transaction type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="receipt">Receipt (Money In)</SelectItem>
                  <SelectItem value="payment">Payment (Money Out)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter transaction description"
                required
                disabled={loading}
                rows={3}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="your_ref">Your Reference</Label>
              <Input
                id="your_ref"
                type="text"
                value={formData.your_ref}
                onChange={(e) => setFormData({ ...formData, your_ref: e.target.value })}
                placeholder="Enter reference (optional)"
                disabled={loading}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="receipt_amount">Bill Amount</Label>
                <Input
                  id="receipt_amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.receipt_amount}
                  onChange={(e) => setFormData({ ...formData, receipt_amount: e.target.value })}
                  placeholder="0.00"
                  disabled={loading || (formData.transaction_type === "payment")}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="payment_amount">Payment Received</Label>
                <Input
                  id="payment_amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.payment_amount}
                  onChange={(e) => setFormData({ ...formData, payment_amount: e.target.value })}
                  placeholder="0.00"
                  disabled={loading || (formData.transaction_type === "receipt")}
                />
              </div>
            </div>

            {(formData.receipt_amount || formData.payment_amount) && !isNaN(currentBalance) && (
              <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                <Calculator className="h-4 w-4" />
                <span className="text-sm font-medium">
                  Transaction Impact: 
                  <span className={currentBalance >= 0 ? "text-green-600 ml-1" : "text-red-600 ml-1"}>
                    Rs {Math.abs(currentBalance).toFixed(2)} {currentBalance >= 0 ? "Credit" : "Debit"}
                  </span>
                </span>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleCancel} 
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Adding..." : "Add Transaction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}