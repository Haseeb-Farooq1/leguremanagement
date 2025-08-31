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
import { FileText } from "lucide-react"

const gdFilingSchema = z.object({
  karachi_amount: z.string().min(1, "Karachi amount is required"),
  lahore_amount: z.string().min(1, "Lahore amount is required"),
})

type GdFilingFormValues = z.infer<typeof gdFilingSchema>

interface GlobalGdFilingDialogProps {
  currentKarachiAmount: number
  currentLahoreAmount: number
  onSuccess: () => void
}

export function GlobalGdFilingDialog({ currentKarachiAmount, currentLahoreAmount, onSuccess }: GlobalGdFilingDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const form = useForm<GdFilingFormValues>({
    resolver: zodResolver(gdFilingSchema),
    defaultValues: {
      karachi_amount: currentKarachiAmount.toString(),
      lahore_amount: currentLahoreAmount.toString(),
    },
  })

  const onSubmit = async (data: GdFilingFormValues) => {
    try {
      setLoading(true)

      const karachiAmount = parseFloat(data.karachi_amount)
      const lahoreAmount = parseFloat(data.lahore_amount)

      // Validate amounts
      if (karachiAmount < 0) {
        throw new Error("Karachi amount must be positive")
      }
      if (lahoreAmount < 0) {
        throw new Error("Lahore amount must be positive")
      }

      // Update all companies with the new GD filing coupon amounts
      const { error } = await supabase
        .from("companies")
        .update({
          gd_filing_kar: karachiAmount,
          gd_filing_lhr: lahoreAmount,
        })
        .gte('id', '00000000-0000-0000-0000-000000000000') // This will update all companies

      if (error) {
        console.error("Database error:", error)
        throw new Error(error.message || "Failed to update companies")
      }

      toast({
        title: "Success",
        description: "GD filing coupon amounts updated for all companies",
      })

      setOpen(false)
      onSuccess()

    } catch (error: any) {
      console.error("Error updating GD filing amounts:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to update GD filing amounts",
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
          <FileText className="h-4 w-4 mr-2" />
          Global GD Filing Settings
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Global GD Filing Coupon Settings</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="karachi_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Karachi GD Filing Coupon Amount (PKR)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="500.00"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lahore_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lahore GD Filing Coupon Amount (PKR)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="500.00"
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
