"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, DollarSign, Eye, Edit, Trash2 } from "lucide-react"
import { CreateAdvanceDialog } from "./create-advance-dialog"
import { ViewAdvanceDialog } from "./view-advance-dialog"
import { EditAdvanceDialog } from "./edit-advance-dialog"
import { useToast } from "@/hooks/use-toast"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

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
  company: Company
}

export function AdvanceManager() {
  const [advances, setAdvances] = useState<Advance[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [viewAdvanceId, setViewAdvanceId] = useState<string | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [editAdvanceId, setEditAdvanceId] = useState<string | null>(null)
  const [showEditDialog, setShowEditDialog] = useState(false)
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

  const fetchAdvances = useCallback(async () => {
    try {
      setLoading(true)
      
      const { data, error } = await supabase
        .from("advances")
        .select(`
          *,
          company:companies(id, name, location, email)
        `)
        .neq('status', 'deleted') // Exclude deleted advances
        .order("created_at", { ascending: false })

      if (error) {
        console.error("Error fetching advances:", error)
        toast({
          title: "Error",
          description: `Failed to load advances: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      setAdvances(data || [])
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching advances",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [supabase, toast])

  useEffect(() => {
    fetchAdvances()
  }, [fetchAdvances])

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this advance payment? This will only remove it from this tab but keep it in the ledger.")) {
      return
    }

    try {
      // Instead of deleting, mark as deleted so it doesn't appear in this tab but remains in ledger
      const { error } = await supabase
        .from("advances")
        .update({ status: 'deleted' })
        .eq("id", id)

      if (error) {
        console.error("Error removing advance:", error)
        toast({
          title: "Error",
          description: `Failed to remove advance: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Success",
        description: "Advance payment removed from this tab but preserved in ledger",
      })

      fetchAdvances()
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while removing advance",
        variant: "destructive",
      })
    }
  }

  const handleView = (id: string) => {
    setViewAdvanceId(id)
    setShowViewDialog(true)
  }

  const handleEdit = (id: string) => {
    setEditAdvanceId(id)
    setShowEditDialog(true)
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
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading advances...</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Advance Payments Management
            </CardTitle>
            <Button onClick={() => setShowCreateDialog(true)} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              New Advance
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {advances.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <DollarSign className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No advance payments found</p>
              <p className="text-sm mt-2">Click "New Advance" to create your first advance payment</p>
            </div>
          ) : (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Advance No.</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {advances.map((advance) => (
                    <TableRow key={advance.id}>
                      <TableCell className="font-mono text-sm">
                        {advance.advance_no || `ADV-${advance.id.substring(0, 8)}`}
                      </TableCell>
                      <TableCell className="font-medium">{advance.company.name}</TableCell>
                      <TableCell>{formatDate(advance.date)}</TableCell>
                      <TableCell className="font-medium">Rs {advance.amount.toFixed(2)}</TableCell>
                      <TableCell>{getStatusBadge(advance.status)}</TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {advance.description || "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleView(advance.id)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(advance.id)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(advance.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Advance Dialog */}
      <CreateAdvanceDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={fetchAdvances}
      />

      {/* View Advance Dialog */}
      {viewAdvanceId && (
        <ViewAdvanceDialog
          open={showViewDialog}
          onOpenChange={setShowViewDialog}
          advanceId={viewAdvanceId}
        />
      )}

      {/* Edit Advance Dialog */}
      {editAdvanceId && (
        <EditAdvanceDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          advanceId={editAdvanceId}
          onSuccess={fetchAdvances}
        />
      )}
    </div>
  )
}
