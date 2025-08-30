"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { createClient } from "@/lib/supabase/client"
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
import { useToast } from "@/hooks/use-toast"
import { Settings } from "lucide-react"

const salesTaxSchema = z.object({
  karachi_rate: z.string().min(1, "Karachi rate is required"),
  lahore_rate: z.string().min(1, "Lahore rate is required"),
})

type SalesTaxFormValues = z.infer<typeof salesTaxSchema>

interface GlobalSalesTaxDialogProps {
  currentKarachiRate: number
  currentLahoreRate: number
  onSuccess: () => void
}

export function GlobalSalesTaxDialog({ currentKarachiRate, currentLahoreRate, onSuccess }: GlobalSalesTaxDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const form = useForm<SalesTaxFormValues>({
    resolver: zodResolver(salesTaxSchema),
    defaultValues: {
      karachi_rate: currentKarachiRate.toString(),
      lahore_rate: currentLahoreRate.toString(),
    },
  })

  const onSubmit = async (data: SalesTaxFormValues) => {
    try {
      setLoading(true)

      const karachiRate = parseFloat(data.karachi_rate)
      const lahoreRate = parseFloat(data.lahore_rate)

      // Validate rates
      if (karachiRate < 0 || karachiRate > 100) {
        throw new Error("Karachi rate must be between 0 and 100")
      }
      if (lahoreRate < 0 || lahoreRate > 100) {
        throw new Error("Lahore rate must be between 0 and 100")
      }

      // Update all companies with the new sales tax rates
      const { error } = await supabase
        .from("companies")
        .update({
          sales_tax_kar: karachiRate,
          sales_tax_lhr: lahoreRate,
        })
        .gte('id', '00000000-0000-0000-0000-000000000000') // This will update all companies

      if (error) {
        console.error("Database error:", error)
        throw new Error(error.message || "Failed to update companies")
      }

      toast({
        title: "Success",
        description: "Sales tax rates updated for all companies",
      })

      setOpen(false)
      onSuccess()

    } catch (error: any) {
      console.error("Error updating sales tax rates:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to update sales tax rates",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Settings className="h-4 w-4 mr-2" />
          Global Sales Tax Settings
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Global Sales Tax Settings</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="karachi_rate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Karachi Sales Tax Rate (%)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        placeholder="15.00"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lahore_rate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lahore Sales Tax Rate (%)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        placeholder="16.00"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Updating..." : "Update All Companies"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
