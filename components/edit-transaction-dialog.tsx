"use client"

import type React from "react"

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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Edit } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
}

interface Transaction {
  id: string
  serial_number: number
  transaction_date: string
  description: string
  receipt_amount: number
  payment_amount: number
  balance: number
  your_ref: string | null
}

interface EditTransactionDialogProps {
  transaction: Transaction
  company: Company
  onSuccess: () => void
  onClose: () => void
}

export function EditTransactionDialog({ transaction, company, onSuccess, onClose }: EditTransactionDialogProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    serial_number: "",
    transaction_date: "",
    description: "",
    receipt_amount: "",
    payment_amount: "",
    your_ref: "",
  })
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    setFormData({
      serial_number: transaction.serial_number.toString(),
      transaction_date: transaction.transaction_date,
      description: transaction.description,
      receipt_amount: transaction.receipt_amount.toString(),
      payment_amount: transaction.payment_amount.toString(),
      your_ref: transaction.your_ref || "",
    })
  }, [transaction])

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

    const receiptAmount = Number.parseFloat(formData.receipt_amount) || 0
    const paymentAmount = Number.parseFloat(formData.payment_amount) || 0

    if (receiptAmount === 0 && paymentAmount === 0) {
      toast({
        title: "Error",
        description: "Either receipt or payment amount must be greater than 0",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase
        .from("transactions")
        .update({
          serial_number: Number.parseInt(formData.serial_number),
          transaction_date: formData.transaction_date,
          description: formData.description.trim(),
          receipt_amount: receiptAmount,
          payment_amount: paymentAmount,
          your_ref: formData.your_ref.trim() || null,
        })
        .eq("id", transaction.id)

      if (error) {
        if (error.code === "23505") {
          toast({
            title: "Error",
            description: "A transaction with this serial number already exists for this company",
            variant: "destructive",
          })
        } else {
          toast({
            title: "Error",
            description: "Failed to update transaction. Please try again.",
            variant: "destructive",
          })
        }
        return
      }

      toast({
        title: "Success",
        description: "Transaction updated successfully",
      })

      onSuccess()
    } catch (error) {
      console.error("Error updating transaction:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogOverlay />
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="h-5 w-5" />
            Edit Transaction
          </DialogTitle>
          <DialogDescription>Update transaction record for {company.name}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="serial_number">Serial Number *</Label>
                <Input
                  id="serial_number"
                  type="number"
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  placeholder="1"
                  required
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
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter transaction description"
                required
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
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="receipt_amount">Bill Amount</Label>
                <Input
                  id="receipt_amount"
                  type="number"
                  step="0.01"
                  value={formData.receipt_amount}
                  onChange={(e) => setFormData({ ...formData, receipt_amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="payment_amount">Payment Received</Label>
                <Input
                  id="payment_amount"
                  type="number"
                  step="0.01"
                  value={formData.payment_amount}
                  onChange={(e) => setFormData({ ...formData, payment_amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Transaction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

