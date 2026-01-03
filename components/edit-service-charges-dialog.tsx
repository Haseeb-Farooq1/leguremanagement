"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Settings, Pencil, Building2, MapPin } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { formatDateForDB } from "@/lib/utils"

const serviceChargesSchema = z.object({
  name: z.string().min(1, "Company name is required"),
  location: z.string().optional(),
  service_charges_kar: z.string().min(1, "Karachi service charge is required"),
  service_charges_lhr: z.string().min(1, "Lahore service charge is required"),
  gd_filing_kar: z.string().min(1, "Karachi GD filing coupon is required"),
  gd_filing_lhr: z.string().min(1, "Lahore GD filing coupon is required"),
  sales_tax_kar: z.string().min(1, "Karachi sales tax rate is required"),
  sales_tax_lhr: z.string().min(1, "Lahore sales tax rate is required"),
  opening_balance: z.string(),
})

type ServiceChargesFormValues = z.infer<typeof serviceChargesSchema>

interface Company {
  id: string
  name: string
  location: string | null
  service_charges_kar: number
  service_charges_lhr: number
  gd_filing_kar: number
  gd_filing_lhr: number
  sales_tax_kar: number
  sales_tax_lhr: number
  opening_balance: number
}

interface EditServiceChargesDialogProps {
  company: Company
  onSuccess: () => void
}

export function EditServiceChargesDialog({ company, onSuccess }: EditServiceChargesDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const form = useForm<ServiceChargesFormValues>({
    resolver: zodResolver(serviceChargesSchema),
    defaultValues: {
      name: company.name,
      location: company.location || "",
      service_charges_kar: company.service_charges_kar.toString(),
      service_charges_lhr: company.service_charges_lhr.toString(),
      gd_filing_kar: company.gd_filing_kar.toString(),
      gd_filing_lhr: company.gd_filing_lhr.toString(),
      sales_tax_kar: company.sales_tax_kar.toString(),
      sales_tax_lhr: company.sales_tax_lhr.toString(),
      opening_balance: company.opening_balance?.toString() || "0",
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({
        name: company.name,
        location: company.location || "",
        service_charges_kar: company.service_charges_kar.toString(),
        service_charges_lhr: company.service_charges_lhr.toString(),
        gd_filing_kar: company.gd_filing_kar.toString(),
        gd_filing_lhr: company.gd_filing_lhr.toString(),
        sales_tax_kar: company.sales_tax_kar.toString(),
        sales_tax_lhr: company.sales_tax_lhr.toString(),
        opening_balance: company.opening_balance?.toString() || "0",
      })
    }
  }, [open, company, form])

  const onSubmit = async (data: ServiceChargesFormValues) => {
    try {
      setLoading(true)

      const newOpeningBalance = parseFloat(data.opening_balance || "0")
      const oldOpeningBalance = company.opening_balance || 0

      const { error } = await supabase
        .from("companies")
        .update({
          name: data.name,
          location: data.location || null,
          service_charges_kar: parseFloat(data.service_charges_kar),
          service_charges_lhr: parseFloat(data.service_charges_lhr),
          gd_filing_kar: parseFloat(data.gd_filing_kar),
          gd_filing_lhr: parseFloat(data.gd_filing_lhr),
          sales_tax_kar: parseFloat(data.sales_tax_kar),
          sales_tax_lhr: parseFloat(data.sales_tax_lhr),
          opening_balance: newOpeningBalance,
        })
        .eq("id", company.id)

      if (error) throw error

      // Update or create the opening balance transaction if changed
      if (newOpeningBalance !== oldOpeningBalance) {
        // Check if there's an existing opening balance transaction
        const { data: existingTransaction } = await supabase
          .from("transactions")
          .select("*")
          .eq("company_id", company.id)
          .eq("description", "Opening Balance")
          .order("serial_number", { ascending: true })
          .limit(1)
          .single()

        if (existingTransaction) {
          // Update existing opening balance transaction
          const { error: updateError } = await supabase
            .from("transactions")
            .update({
              receipt_amount: newOpeningBalance > 0 ? newOpeningBalance : 0,
              payment_amount: newOpeningBalance < 0 ? Math.abs(newOpeningBalance) : 0,
              balance: newOpeningBalance,
            })
            .eq("id", existingTransaction.id)

          if (updateError) {
            console.error("Error updating opening balance transaction:", updateError)
            throw updateError
          }

          // Recalculate all subsequent balances
          const { data: allTransactions, error: fetchError } = await supabase
            .from("transactions")
            .select("*")
            .eq("company_id", company.id)
            .order("serial_number", { ascending: true })

          if (!fetchError && allTransactions) {
            let runningBalance = 0
            for (const txn of allTransactions) {
              const receiptAmount = parseFloat(txn.receipt_amount?.toString() || "0")
              const paymentAmount = parseFloat(txn.payment_amount?.toString() || "0")
              runningBalance = runningBalance + receiptAmount - paymentAmount

              await supabase
                .from("transactions")
                .update({ balance: runningBalance })
                .eq("id", txn.id)
            }
          }
        } else if (newOpeningBalance !== 0) {
          // Create new opening balance transaction
          const { data: lastTransaction } = await supabase
            .from("transactions")
            .select("serial_number")
            .eq("company_id", company.id)
            .order("serial_number", { ascending: false })
            .limit(1)
            .single()

          const nextSerialNumber = lastTransaction ? lastTransaction.serial_number + 1 : 1

          const transactionData = {
            company_id: company.id,
            serial_number: nextSerialNumber,
            transaction_date: formatDateForDB(new Date()),
            description: "Opening Balance",
            receipt_amount: newOpeningBalance > 0 ? newOpeningBalance : 0,
            payment_amount: newOpeningBalance < 0 ? Math.abs(newOpeningBalance) : 0,
            balance: newOpeningBalance,
          }

          const { error: insertError } = await supabase
            .from("transactions")
            .insert([transactionData])

          if (insertError) {
            console.error("Error creating opening balance transaction:", insertError)
            throw insertError
          }
        }
      }

      toast({
        title: "Success",
        description: "Company details and service charges updated successfully",
      })

      setOpen(false)
      onSuccess()

    } catch (error: any) {
      console.error("Error updating service charges:", error)
      toast({
        title: "Error",
        description: `Failed to update service charges: ${error.message}`,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Pencil className="h-4 w-4" />
          Edit Configuration
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Edit Configuration - {company.name}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="space-y-6">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <h3 className="text-lg font-semibold mb-4 text-blue-800 flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  Company Information
                </h3>
                <div className="grid gap-6">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Company Name *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter company name"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <MapPin className="h-4 w-4" />
                          Location (Optional)
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter company location"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                <h3 className="text-lg font-semibold mb-4 text-yellow-800">Initial Balance</h3>
                <FormField
                  control={form.control}
                  name="opening_balance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium">Opening Balance (PKR)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="Enter opening balance"
                          {...field}
                          disabled={loading}
                          className="h-11"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground mt-1">
                        Positive values add to bill amount, negative values add to payments received. This will update the Opening Balance transaction.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                <h3 className="text-lg font-semibold mb-4 text-green-800">Service Charges</h3>
                <div className="grid md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="service_charges_kar"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Karachi Service Charges (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter Karachi charges"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="service_charges_lhr"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Lahore Service Charges (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter Lahore charges"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                <h3 className="text-lg font-semibold mb-4 text-orange-800">GD Filing Coupon</h3>
                <div className="grid md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="gd_filing_kar"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Karachi GD Filing Coupon (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter Karachi GD filing"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="gd_filing_lhr"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Lahore GD Filing Coupon (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter Lahore GD filing"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                <h3 className="text-lg font-semibold mb-4 text-purple-800">Sales Tax Rates</h3>
                <div className="grid md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="sales_tax_kar"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Karachi Sales Tax Rate (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter Karachi tax rate"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sales_tax_lhr"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Lahore Sales Tax Rate (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter Lahore tax rate"
                            {...field}
                            disabled={loading}
                            className="h-11"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t border-gray-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={loading}
                className="px-6 py-2 h-11"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={loading}
                className="px-6 py-2 h-11 bg-blue-600 hover:bg-blue-700"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Settings className="w-4 h-4 mr-2" />
                    Update Configuration
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
