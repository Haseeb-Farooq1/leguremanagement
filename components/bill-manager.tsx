"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, FileText, Eye, Edit, Trash2, Search, RefreshCw, Building2, CheckCircle } from "lucide-react"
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
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

// Helper function to normalize city codes
function normalizeCityCode(city: string): string {
  const normalized = city.toLowerCase().trim()
  // Map various city codes to standard format
  if (normalized === 'kar' || normalized === 'karachi' || normalized === 'khi') {
    return 'kar'
  }
  if (normalized === 'lhr' || normalized === 'lahore' || normalized === 'lah') {
    return 'lhr'
  }
  return normalized
}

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
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [viewBillId, setViewBillId] = useState<string | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [editBillId, setEditBillId] = useState<string | null>(null)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [billSearchQuery, setBillSearchQuery] = useState("")
  const [billsWithTransactions, setBillsWithTransactions] = useState<Set<string>>(new Set())
  const [jobExpensesMap, setJobExpensesMap] = useState<Map<string, number>>(new Map()) // bill_no+city -> expenses
  const { toast } = useToast()
  const { user } = useAuth()
  const supabase = createClient()

  // Check if user is admin
  const isAdmin = user && (user.email === "haseebf793@gmail.com" || user.email === "whitewayint@hotmail.com")

  const fetchCompanies = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .order("name")

      if (error) {
        console.error("Error fetching companies:", error)
        toast({
          title: "Error",
          description: error.message || "Failed to fetch companies. Please check your database connection.",
          variant: "destructive",
        })
        return
      }

      setCompanies(data || [])
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "Failed to fetch companies. Please check your database connection.",
        variant: "destructive",
      })
    }
  }, [supabase, toast])

  const fetchBills = useCallback(async () => {
    try {
      const wasRefreshing = refreshing
      if (!wasRefreshing) setLoading(true)
      setRefreshing(true)
      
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

      // Fetch all transactions once and check which bills have them
      const { data: allTransactions } = await supabase
        .from("transactions")
        .select("description, company_id")

      const billsWithTxns = new Set<string>()
      if (allTransactions) {
        for (const bill of data || []) {
          const hasTransaction = allTransactions.some(txn => 
            txn.company_id === bill.company_id && 
            txn.description?.toLowerCase().includes(`bill ${bill.bill_no} (${bill.city})`.toLowerCase())
          )
          if (hasTransaction) {
            billsWithTxns.add(bill.id)
          }
        }
      }
      setBillsWithTransactions(billsWithTxns)

      // Fetch all job expenses
      const { data: jobExpenses } = await supabase
        .from("job_expenses")
        .select("bill_number, city, total_expenses")

      const expensesMap = new Map<string, number>()
      if (jobExpenses) {
        jobExpenses.forEach(expense => {
          const normalizedCity = normalizeCityCode(expense.city)
          const key = `${expense.bill_number}-${normalizedCity}`
          expensesMap.set(key, expense.total_expenses)
        })
      }
      setJobExpensesMap(expensesMap)
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching bills",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [supabase, refreshing, toast])

  useEffect(() => {
    // Only fetch companies once on mount
    if (companies.length === 0) {
      fetchCompanies()
    }
    fetchBills()

    // Set up real-time subscription to listen for bill changes
    const billsSubscription = supabase
      .channel('bills-channel')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bills'
        },
        (payload) => {
          console.log('Bill change detected:', payload)
          // Refetch bills when any change occurs
          fetchBills()
        }
      )
      .subscribe()

    // Cleanup subscription on unmount
    return () => {
      supabase.removeChannel(billsSubscription)
    }
  }, [])

  // Filter bills globally by bill search query
  const filteredBills = useMemo(() => {
    return bills.filter(bill => {
      const matchesBillSearch = billSearchQuery === "" || 
        bill.bill_no.toLowerCase().includes(billSearchQuery.toLowerCase()) ||
        bill.description?.toLowerCase().includes(billSearchQuery.toLowerCase()) ||
        bill.gd_no?.toLowerCase().includes(billSearchQuery.toLowerCase())
      
      return matchesBillSearch
    })
  }, [bills, billSearchQuery])

  // Filter companies based on search query and filtered bills
  const filteredCompanies = useMemo(() => {
    return companies.filter((company) => {
      const hasMatchingName = company.name.toLowerCase().includes(searchQuery.toLowerCase())
      const hasMatchingLocation = company.location?.toLowerCase().includes(searchQuery.toLowerCase())
      const hasBills = filteredBills.some(bill => bill.company_id === company.id)
      
      return (hasMatchingName || hasMatchingLocation) && hasBills
    })
  }, [companies, searchQuery, filteredBills])

  // Auto-select company when searching by bill number
  useEffect(() => {
    if (billSearchQuery && filteredBills.length > 0) {
      // Get all companies with matching bills
      const uniqueCompanyIds = [...new Set(filteredBills.map(b => b.company_id))]
      
      if (uniqueCompanyIds.length === 1) {
        // If only one company has matching bills, auto-select it
        const company = companies.find(c => c.id === uniqueCompanyIds[0])
        if (company && (!selectedCompany || selectedCompany.id !== company.id)) {
          setSelectedCompany(company)
        }
      } else if (uniqueCompanyIds.length > 1) {
        // If multiple companies have matching bills
        if (selectedCompany && !uniqueCompanyIds.includes(selectedCompany.id)) {
          // Current selected company doesn't have the searched bill, switch to first match
          const company = companies.find(c => c.id === uniqueCompanyIds[0])
          if (company) {
            setSelectedCompany(company)
          }
        } else if (!selectedCompany) {
          // No company selected, select the first one with matching bills
          const company = companies.find(c => c.id === uniqueCompanyIds[0])
          if (company) {
            setSelectedCompany(company)
          }
        }
      }
    }
  }, [billSearchQuery, filteredBills, companies, selectedCompany])

  const handleBillCreated = () => {
    setShowCreateDialog(false)
    fetchBills()
    toast({
      title: "Success",
      description: "Bill created successfully!",
    })
  }

  const handleCompanySelect = (companyId: string) => {
    const company = companies.find((c) => c.id === companyId)
    setSelectedCompany(company || null)
    setBillSearchQuery("") // Reset bill search when changing company
  }

  const handleRefresh = () => {
    // Only refresh companies if none exist
    if (companies.length === 0) {
      fetchCompanies()
    }
    fetchBills()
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

  const handleApproveBill = async (billId: string) => {
    const bill = bills.find(b => b.id === billId)
    if (!bill) return

    // Check if bill has job expenses
    const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
    const jobExpense = jobExpensesMap.get(expenseKey) || 0
    
    if (jobExpense === 0) {
      toast({
        title: "Cannot Approve",
        description: `Bill ${bill.bill_no} does not have matching job expenses. Please add job expenses first.`,
        variant: "destructive",
      })
      return
    }

    if (!confirm(`Approve and add Bill ${bill.bill_no} to ledger?`)) {
      return
    }

    try {
      // Check if transaction already exists using the billsWithTransactions set
      const hasExistingTransaction = billsWithTransactions.has(billId)

      if (hasExistingTransaction) {
        // Update existing transaction
        const { data: existingTransaction } = await supabase
          .from("transactions")
          .select("id")
          .eq("company_id", bill.company_id)
          .ilike("description", `%Bill ${bill.bill_no} (${bill.city})%`)
          .limit(1)
          .single()

        if (existingTransaction) {
          const { error: updateError } = await supabase
            .from("transactions")
            .update({
              transaction_date: bill.date,
              description: `Bill ${bill.bill_no} (${bill.city}) - ${bill.description || 'Invoice charges'}`,
              receipt_amount: bill.total_amount,
              payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
            })
            .eq("id", existingTransaction.id)

          if (updateError) throw updateError
        }
      } else {
        // Create new transaction
        const { data: lastTransaction, error: serialError } = await supabase
          .from("transactions")
          .select("serial_number")
          .eq("company_id", bill.company_id)
          .order("serial_number", { ascending: false })
          .limit(1)

        if (serialError) throw serialError

        const nextSerial = lastTransaction && lastTransaction.length > 0 
          ? lastTransaction[0].serial_number + 1 
          : 1

        const transactionData = {
          company_id: bill.company_id,
          serial_number: nextSerial,
          transaction_date: bill.date,
          description: `Bill ${bill.bill_no} (${bill.city}) - ${bill.description || 'Invoice charges'}`,
          receipt_amount: bill.total_amount,
          payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
        }

        const { error: insertError } = await supabase
          .from("transactions")
          .insert(transactionData)

        if (insertError) throw insertError
      }

      // Update bill status to 'sent'
      const { error: updateError } = await supabase
        .from("bills")
        .update({ status: "sent" })
        .eq("id", billId)

      if (updateError) throw updateError

      // Update local state instead of refetching
      setBills(prevBills => 
        prevBills.map(b => b.id === billId ? { ...b, status: 'sent' } : b)
      )
      
      toast({
        title: "Success",
        description: "Bill approved and added to ledger successfully!",
      })
    } catch (error: any) {
      console.error("Error approving bill:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to approve bill. Please try again.",
        variant: "destructive",
      })
    }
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
    // Map database statuses to 3 simple display statuses
    let displayStatus = "Pending Review"
    let variant: "secondary" | "default" | "destructive" = "secondary"
    let colorClass = "bg-yellow-100 text-yellow-800"

    if (status === "sent" || status === "paid") {
      displayStatus = "Approved"
      variant = "default"
      colorClass = "bg-green-100 text-green-800"
    } else if (status === "cancelled" || status === "deleted") {
      displayStatus = "Not Approved"
      variant = "destructive"
      colorClass = "bg-red-100 text-red-800"
    } else {
      // draft or pending_review
      displayStatus = "Pending Review"
      variant = "secondary"
      colorClass = "bg-yellow-100 text-yellow-800"
    }

    return (
      <Badge variant={variant} className={colorClass}>
        {displayStatus}
      </Badge>
    )
  }

  // Get bills for selected company from already filtered bills
  const getCompanyBills = (companyId: string) => {
    return filteredBills.filter(bill => bill.company_id === companyId)
  }

  // Get bill count for a company from filtered bills
  const getCompanyBillCount = (companyId: string) => {
    return filteredBills.filter(bill => bill.company_id === companyId).length
  }

  // Calculate statistics
  const totalBills = bills.length
  const approvedBills = bills.filter(b => b.status === 'sent').length
  
  // New bills: all bills that are NOT sent (includes draft, pending_review, etc.)
  const newBills = bills.filter(b => b.status !== 'sent').length
  
  // Updated bills: pending_review bills WITH existing transactions
  const updatedBills = bills.filter(b => 
    b.status === 'pending_review' && 
    billsWithTransactions.has(b.id)
  ).length

  // Diagnostic function to check for orphaned bills
  const checkDataIntegrity = useCallback(async () => {
    try {
      const approvedBillsList = bills.filter(b => b.status === 'sent')
      
      let orphanedCount = 0
      for (const bill of approvedBillsList) {
        const { data: transactions, error } = await supabase
          .from("transactions")
          .select("id")
          .eq("company_id", bill.company_id)
          .ilike("description", `%Bill ${bill.bill_no} (${bill.city})%`)
          .limit(1)
        
        if (!error && (!transactions || transactions.length === 0)) {
          console.warn(`Orphaned bill found: ${bill.bill_no} (ID: ${bill.id}) - marked as sent but no transaction exists`)
          orphanedCount++
        }
      }
      
      if (orphanedCount > 0) {
        toast({
          title: "Data Integrity Issue",
          description: `Found ${orphanedCount} bill(s) marked as approved but missing from ledger. Check console for details.`,
          variant: "destructive",
          duration: 10000,
        })
      } else {
        toast({
          title: "Data Integrity Check",
          description: "All approved bills have corresponding transactions in ledger.",
        })
      }
    } catch (error) {
      console.error("Error checking data integrity:", error)
    }
  }, [bills, supabase, toast])

  if (loading && !refreshing) {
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
      {/* Statistics Card */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardContent className="pt-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{approvedBills}</div>
              <div className="text-sm text-muted-foreground">Approved (In Ledger)</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">{newBills}</div>
              <div className="text-sm text-muted-foreground">New</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{updatedBills}</div>
              <div className="text-sm text-muted-foreground">Updated</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Global Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by bill no., description, GD no..."
          value={billSearchQuery}
          onChange={(e) => setBillSearchQuery(e.target.value)}
          className="pl-9 h-12 text-base"
        />
      </div>

      {/* Company Selection Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2 flex-1">
          <label className="text-sm font-medium text-foreground">Select Company</label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search companies by name or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            
            <Select onValueChange={handleCompanySelect} value={selectedCompany?.id || ""}>
              <SelectTrigger className="w-[300px]">
                <SelectValue placeholder="Choose a company" />
              </SelectTrigger>
              <SelectContent>
                {filteredCompanies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4" />
                      <span>{company.name}</span>
                      {company.location && (
                        <span className="text-muted-foreground text-xs">({company.location})</span>
                      )}
                      <Badge variant="secondary" className="ml-2">
                        {getCompanyBillCount(company.id)}
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="gap-2"
              title="Refresh data"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Button>

            <Button 
              onClick={() => setShowCreateDialog(true)}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Create Bill
            </Button>
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          {companies.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {filteredCompanies.length} {filteredCompanies.length === 1 ? 'company' : 'companies'} with bills
            </div>
          )}
        </div>
      </div>

      {/* Selected Company Bills */}
      {selectedCompany && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedCompany(null)}
                  className="mr-2"
                >
                  ← Back
                </Button>
                <Building2 className="h-5 w-5 text-primary" />
                <div>
                  <div className="text-lg">{selectedCompany.name}</div>
                  {selectedCompany.location && (
                    <div className="text-sm font-normal text-muted-foreground">
                      {selectedCompany.location}
                    </div>
                  )}
                </div>
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="gap-2"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Refreshing...' : 'Refresh'}
                </Button>
                <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  New Bill
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {getCompanyBills(selectedCompany.id).length === 0 ? (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  {billSearchQuery ? "No bills found" : "No bills for this company"}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {billSearchQuery 
                    ? `No bills found matching "${billSearchQuery}"`
                    : "Create a bill to get started."
                  }
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bill No.</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>GD No.</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Bill Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getCompanyBills(selectedCompany.id).map((bill) => {
                    const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                    const jobExpense = jobExpensesMap.get(expenseKey) || 0
                    const difference = bill.total_amount - jobExpense
                    const hasJobExpense = jobExpense > 0
                    const canApprove = hasJobExpense // Only allow approval if job expenses exist

                    return (<TableRow key={bill.id}>
                      <TableCell className="font-medium">{bill.bill_no}</TableCell>
                      <TableCell>{formatDate(bill.date)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {bill.city}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {bill.gd_no || "-"}
                      </TableCell>
                      <TableCell>
                        <div className="max-w-[200px] truncate">
                          {bill.description || "No description"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="bg-red-50 border-2 border-red-200 rounded px-3 py-2 inline-block">
                          <span className="font-semibold text-red-700">
                            {formatCurrency(bill.total_amount)}
                          </span>
                        </div>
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
                              className="text-green-600 hover:text-green-700"
                              onClick={() => handleApproveBill(bill.id)}
                              title="Approve & Add to Ledger"
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                          )}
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
                    </TableRow>)
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {bills.length === 0 && !loading && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No Bills Found</h3>
            <p className="text-muted-foreground text-center mb-6 max-w-sm">
              No bills have been created yet. Create your first bill to get started.
            </p>
            <Button 
              onClick={() => setShowCreateDialog(true)}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Create New Bill
            </Button>
          </CardContent>
        </Card>
      )}
      
      {/* Company List Preview */}
      {bills.length > 0 && !selectedCompany && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">
              {searchQuery ? `Search Results (${filteredCompanies.length})` : `Companies with Bills (${filteredCompanies.length})`}
            </h3>
            {filteredCompanies.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery 
                  ? `No companies found matching "${searchQuery}"`
                  : "No companies with bills found"
                }
              </div>
            ) : (
              <div className="grid gap-3 max-h-[600px] overflow-y-auto">
                {filteredCompanies.map((company) => {
                  const companyBills = bills.filter(b => b.company_id === company.id)
                  const totalAmount = companyBills.reduce((sum, bill) => sum + bill.balance_amount, 0)
                  
                  return (
                    <div 
                      key={company.id} 
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                      onClick={() => handleCompanySelect(company.id)}
                    >
                      <div className="flex items-center gap-3">
                        <Building2 className="h-5 w-5 text-primary" />
                        <div>
                          <div className="font-medium">{company.name}</div>
                          {company.location && (
                            <div className="text-sm text-muted-foreground">{company.location}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-sm font-medium">
                            {companyBills.length} {companyBills.length === 1 ? 'Bill' : 'Bills'}
                          </div>
                          <div className={`text-sm ${totalAmount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {formatCurrency(totalAmount)}
                          </div>
                        </div>
                        <Button variant="ghost" size="sm">
                          View Bills
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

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
