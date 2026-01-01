"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface DeleteCompanyDialogProps {
  companyId: string | null
  companyName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function DeleteCompanyDialog({
  companyId,
  companyName,
  open,
  onOpenChange,
  onSuccess,
}: DeleteCompanyDialogProps) {
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const handleDelete = async () => {
    if (!companyId) return

    try {
      setLoading(true)

      // Simple confirmation without checking related records
      // Database cascade will handle deletion of related records
      const confirmMessage = `Are you sure you want to delete "${companyName}"? This will also delete all related bills, advances, and transactions. This action cannot be undone.`

      if (!confirm(confirmMessage)) {
        setLoading(false)
        return
      }

      // Delete the company - cascade will handle related records
      const { error: deleteError } = await supabase
        .from("companies")
        .delete()
        .eq("id", companyId)

      if (deleteError) {
        throw new Error(`Failed to delete company: ${deleteError.message}`)
      }

      toast({
        title: "Success",
        description: `Company "${companyName}" and all related data have been deleted successfully.`,
      })

      onSuccess()
      onOpenChange(false)
    } catch (error: unknown) {
      console.error("Error deleting company:", error)
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred"
      toast({
        title: "Error",
        description: `Failed to delete company: ${errorMessage}`,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogOverlay />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            Delete Company
          </DialogTitle>
        </DialogHeader>
        <div className="text-sm text-muted-foreground text-left">
          <p>Are you sure you want to delete <strong>"{companyName}"</strong>?</p>
          <p className="mt-4">This action will permanently delete:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>The company record</li>
            <li>All bills associated with this company</li>
            <li>All advances associated with this company</li>
            <li>All transactions associated with this company</li>
            <li>All related expense records</li>
          </ul>
          <p className="mt-4">
            <strong className="text-red-600">This action cannot be undone.</strong>
          </p>
        </div>
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete Company"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}