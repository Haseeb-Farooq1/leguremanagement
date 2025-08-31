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
import { Settings, Pencil } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

const serviceChargesSchema = z.object({
  service_charges_kar: z.string().min(1, "Karachi service charge is required"),
  service_charges_lhr: z.string().min(1, "Lahore service charge is required"),
  gd_filing_kar: z.string().min(1, "Karachi GD filing coupon is required"),
  gd_filing_lhr: z.string().min(1, "Lahore GD filing coupon is required"),
  sales_tax_kar: z.string().min(1, "Karachi sales tax rate is required"),
  sales_tax_lhr: z.string().min(1, "Lahore sales tax rate is required"),
})

type ServiceChargesFormValues = z.infer<typeof serviceChargesSchema>

interface Company {
  id: string
  name: string
  service_charges_kar: number
  service_charges_lhr: number
  gd_filing_kar: number
  gd_filing_lhr: number
  sales_tax_kar: number
  sales_tax_lhr: number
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
      service_charges_kar: company.service_charges_kar.toString(),
      service_charges_lhr: company.service_charges_lhr.toString(),
      gd_filing_kar: company.gd_filing_kar.toString(),
      gd_filing_lhr: company.gd_filing_lhr.toString(),
      sales_tax_kar: company.sales_tax_kar.toString(),
      sales_tax_lhr: company.sales_tax_lhr.toString(),
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({
        service_charges_kar: company.service_charges_kar.toString(),
        service_charges_lhr: company.service_charges_lhr.toString(),
        gd_filing_kar: company.gd_filing_kar.toString(),
        gd_filing_lhr: company.gd_filing_lhr.toString(),
        sales_tax_kar: company.sales_tax_kar.toString(),
        sales_tax_lhr: company.sales_tax_lhr.toString(),
      })
    }
  }, [open, company, form])

  const onSubmit = async (data: ServiceChargesFormValues) => {
    try {
      setLoading(true)

      const { error } = await supabase
        .from("companies")
        .update({
          service_charges_kar: parseFloat(data.service_charges_kar),
          service_charges_lhr: parseFloat(data.service_charges_lhr),
          gd_filing_kar: parseFloat(data.gd_filing_kar),
          gd_filing_lhr: parseFloat(data.gd_filing_lhr),
          sales_tax_kar: parseFloat(data.sales_tax_kar),
          sales_tax_lhr: parseFloat(data.sales_tax_lhr),
        })
        .eq("id", company.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Service charges, GD filing coupon, and sales tax rates updated successfully",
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
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Edit Configuration - {company.name}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium mb-3">Service Charges</h3>
                <div className="grid gap-4">
                  <FormField
                    control={form.control}
                    name="service_charges_kar"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Karachi Service Charges (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter service charges for Karachi"
                            {...field}
                            disabled={loading}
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
                        <FormLabel>Lahore Service Charges (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter service charges for Lahore"
                            {...field}
                            disabled={loading}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium mb-3">GD Filing Coupon</h3>
                <div className="grid gap-4">
                  <FormField
                    control={form.control}
                    name="gd_filing_kar"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Karachi GD Filing Coupon (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter GD filing coupon for Karachi"
                            {...field}
                            disabled={loading}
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
                        <FormLabel>Lahore GD Filing Coupon (PKR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter GD filing coupon for Lahore"
                            {...field}
                            disabled={loading}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium mb-3">Sales Tax Rates</h3>
                <div className="grid gap-4">
                  <FormField
                    control={form.control}
                    name="sales_tax_kar"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Karachi Sales Tax Rate (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter sales tax rate for Karachi"
                            {...field}
                            disabled={loading}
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
                        <FormLabel>Lahore Sales Tax Rate (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Enter sales tax rate for Lahore"
                            {...field}
                            disabled={loading}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Updating...
                  </>
                ) : (
                  "Update Configuration"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
