"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, FileText, Eye, Edit, Trash2 } from "lucide-react"
import { CreateBillDialog } from "./create-bill-dialog"
import { ViewBillDialog } from "./view-bill-dialog"
import { EditBillDialog } from "./edit-bill-dialog"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/hooks/use-auth"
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

interface Bill {
  id: string
  company_id: string
  city: string
  bill_no: string
  date: string
  in_class: string | null
  your_ref: string | null
  pkgs: number | null
  gd_no: string | null
  date_gd: string | null
  gw: number | null
  lc_no: string | null
  date_lc: string | null
  description: string | null
  mawb_no: string | null
  hawb_no: string | null
  total_amount: number
  advance_amount: number
  balance_amount: number
  status: string
  created_at: string
  company: Company
}

export function BillManager() {
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [viewBillId, setViewBillId] = useState<string | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [editBillId, setEditBillId] = useState<string | null>(null)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const { toast } = useToast()
  const { user } = useAuth()
  const supabase = createClient()

  // Check if user is admin
  const isAdmin = user && (user.email === "haseebf793@gmail.com" || user.email === "whitewayint@hotmail.com")

  const fetchBills = useCallback(async () => {
    try {
      setLoading(true)
      
      const { data, error } = await supabase
        .from("bills")
        .select(`
          *,
          company:companies(id, name, location, email)
        `)
        .neq('status', 'deleted') // Exclude deleted bills
        .order("created_at", { ascending: false })

      if (error) {
        console.error("Error fetching bills:", error)
        toast({
          title: "Error",
          description: `Failed to load bills: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      setBills(data || [])
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching bills",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    fetchBills()
  }, [fetchBills])

  const handleBillCreated = () => {
    setShowCreateDialog(false)
    fetchBills()
    toast({
      title: "Success",
      description: "Bill created successfully!",
    })
  }

  const handleViewBill = (billId: string) => {
    setViewBillId(billId)
    setShowViewDialog(true)
  }

  const handleEditBill = (billId: string) => {
    setEditBillId(billId)
    setShowEditDialog(true)
  }

  const handleBillUpdated = () => {
    setShowEditDialog(false)
    setEditBillId(null)
    fetchBills()
    toast({
      title: "Success",
      description: "Bill updated successfully and sent for approval in ledger!",
    })
  }

  const handleDeleteBill = async (billId: string) => {
    if (!confirm("Are you sure you want to delete this bill? This will only remove it from this tab but keep it in the ledger.")) {
      return
    }

    try {
      // Instead of deleting, mark as deleted so it doesn't appear in this tab but remains in ledger
      const { error } = await supabase
        .from("bills")
        .update({ status: 'deleted' })
        .eq("id", billId)

      if (error) throw error

      await fetchBills()
      toast({
        title: "Success",
        description: "Bill removed from this tab but preserved in ledger!",
      })
    } catch (error: any) {
      console.error("Error removing bill:", error)
      toast({
        title: "Error",
        description: "Failed to remove bill. Please try again.",
        variant: "destructive",
      })
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 2,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit", 
      year: "numeric"
    })
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      draft: "secondary",
      sent: "default",
      paid: "default",
      cancelled: "destructive",
    } as const

    const colors = {
      draft: "bg-gray-100 text-gray-800",
      sent: "bg-blue-100 text-blue-800",
      paid: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    }

    return (
      <Badge 
        variant={variants[status as keyof typeof variants] || "secondary"}
        className={colors[status as keyof typeof colors]}
      >
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    )
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading bills...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Bills Management
            </span>
            <Button 
              onClick={() => setShowCreateDialog(true)}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Create New Bill
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {bills.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No bills found</h3>
              <p className="text-muted-foreground mb-4">Get started by creating your first bill.</p>
              <Button 
                onClick={() => setShowCreateDialog(true)}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Create New Bill
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill No.</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bills.map((bill) => (
                  <TableRow key={bill.id}>
                    <TableCell className="font-medium">{bill.bill_no}</TableCell>
                    <TableCell>{formatDate(bill.date)}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{bill.company.name}</div>
                        {bill.company.location && (
                          <div className="text-sm text-muted-foreground">
                            {bill.company.location}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {bill.city}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[200px] truncate">
                        {bill.description || "No description"}
                      </div>
                    </TableCell>
                    <TableCell>{formatCurrency(bill.total_amount)}</TableCell>
                    <TableCell>
                      <span className={bill.balance_amount > 0 ? "text-red-600" : "text-green-600"}>
                        {formatCurrency(bill.balance_amount)}
                      </span>
                    </TableCell>
                    <TableCell>{getStatusBadge(bill.status)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleViewBill(bill.id)}
                          title="View Bill"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleEditBill(bill.id)}
                          title="Edit Bill"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {isAdmin && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-red-600 hover:text-red-700"
                            onClick={() => handleDeleteBill(bill.id)}
                            title="Delete Bill"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateBillDialog 
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={handleBillCreated}
      />

      <ViewBillDialog
        billId={viewBillId}
        open={showViewDialog}
        onOpenChange={setShowViewDialog}
      />

      <EditBillDialog
        billId={editBillId}
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        onSuccess={handleBillUpdated}
      />
    </div>
  )
}
