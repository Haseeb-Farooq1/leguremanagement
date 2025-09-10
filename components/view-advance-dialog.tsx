"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { DollarSign, Calendar, Building2, FileText } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
  email?: string | null
}

interface Advance {
  id: string
  company_id: string
  advance_no: string
  date: string
  amount: number
  description: string | null
  status: string
  created_at: string
  updated_at: string
  company: Company
}

interface ViewAdvanceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  advanceId: string
}

export function ViewAdvanceDialog({ open, onOpenChange, advanceId }: ViewAdvanceDialogProps) {
  const [advance, setAdvance] = useState<Advance | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const supabase = createClient()

  const formatDate = (dateString: string) => {
    // Parse the date string properly and format as DD/MM/YYYY
    const date = new Date(dateString + 'T00:00:00.000Z') // Ensure UTC interpretation
    
    // Fallback for browsers that might not support en-GB properly
    const day = date.getUTCDate().toString().padStart(2, '0')
    const month = (date.getUTCMonth() + 1).toString().padStart(2, '0')
    const year = date.getUTCFullYear()
    
    return `${day}/${month}/${year}`
  }

  useEffect(() => {
    if (open && advanceId) {
      fetchAdvance()
    }
  }, [open, advanceId])

  const fetchAdvance = async () => {
    try {
      setLoading(true)
      
      const { data, error } = await supabase
        .from("advances")
        .select(`
          *,
          company:companies(id, name, location, email)
        `)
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
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching advance",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "draft":
        return <Badge variant="secondary">Draft</Badge>
      case "pending_review":
        return <Badge variant="default">Pending Review</Badge>
      case "sent":
        return <Badge variant="outline">In Ledger</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Loading Advance...</DialogTitle>
          </DialogHeader>
          <div className="p-6">
            <div className="text-center">Loading advance details...</div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  if (!advance) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Advance Not Found</DialogTitle>
          </DialogHeader>
          <div className="p-6">
            <div className="text-center text-muted-foreground">
              The requested advance could not be found.
            </div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Advance Payment Details
          </DialogTitle>
          <DialogDescription>
            View advance payment information for {advance.company.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Header Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center justify-between">
                <span>Advance Payment</span>
                {getStatusBadge(advance.status)}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Advance No.</div>
                    <div className="font-mono font-medium">
                      {advance.advance_no || `ADV-${advance.id.substring(0, 8)}`}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Date</div>
                    <div className="font-medium">
                      {formatDate(advance.date)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">                
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Client</div>
                    <div className="font-medium">{advance.company.name}</div>
                    {advance.company.location && (
                      <div className="text-sm text-muted-foreground">
                        {advance.company.location}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Advance Amount</div>
                    <div className="text-2xl font-bold text-green-600">
                      Rs {advance.amount.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              {advance.description && (
                <>
                  <Separator />
                  <div className="flex items-start gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground mt-1" />
                    <div className="flex-1">
                      <div className="text-sm text-muted-foreground">Description</div>
                      <div className="whitespace-pre-wrap">{advance.description}</div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Metadata */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Record Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Created</div>
                  <div>{new Date(advance.created_at).toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Last Updated</div>
                  <div>{new Date(advance.updated_at).toLocaleString()}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  )
}
