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
})

type ServiceChargesFormValues = z.infer<typeof serviceChargesSchema>

interface Company {
  id: string
  name: string
  service_charges_kar: number
  service_charges_lhr: number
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
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({
        service_charges_kar: company.service_charges_kar.toString(),
        service_charges_lhr: company.service_charges_lhr.toString(),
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
        })
        .eq("id", company.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Service charges updated successfully",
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
          Edit Service Charges
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Edit Service Charges - {company.name}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                  "Update Service Charges"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
