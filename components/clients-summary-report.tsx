"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Loader2, Search, TrendingUp, TrendingDown, DollarSign, FileText, Trash2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { DeleteCompanyDialog } from "./delete-company-dialog"

interface CompanySummary {
  id: string
  name: string
  location: string | null
  billLocation: string | null
  totalBills: number
  totalBillAmount: number
  totalAdvances: number
  totalReceived: number
  totalBalance: number
  lastBillDate: string | null
  lastAdvanceDate: string | null
}

export function ClientsSummaryReport() {
  const [companies, setCompanies] = useState<CompanySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [deleteCompanyId, setDeleteCompanyId] = useState<string | null>(null)
  const [deleteCompanyName, setDeleteCompanyName] = useState("")
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const fetchCompanySummary = useCallback(async () => {
    try {
      setLoading(true)

      // Fetch all companies
      const { data: companiesData, error: companiesError } = await supabase
        .from("companies")
        .select("id, name, location")
        .order("name")

      if (companiesError) {
        throw companiesError
      }

      const summaries: CompanySummary[] = []

      for (const company of companiesData || []) {
        // Fetch transactions (ledger entries) for this company
        const { data: transactionsData, error: transactionsError } = await supabase
          .from("transactions")
          .select("description, receipt_amount, payment_amount, transaction_date, balance")
          .eq("company_id", company.id)
          .order("transaction_date", { ascending: false })

        if (transactionsError) {
          console.error("Error fetching transactions for company:", company.id, transactionsError)
          continue
        }

        // Try to fetch the most recent bill for location context (keep this non-blocking)
        let mostRecentBillLocation: string | null = null
        try {
          const { data: billsData, error: billsError } = await supabase
            .from("bills")
            .select("city, date")
            .eq("company_id", company.id)
            // We avoid filtering by status to reduce chances of RLS/policy mismatches
            .order("date", { ascending: false })
            .limit(1)

          if (!billsError && billsData && billsData.length > 0) {
            mostRecentBillLocation = billsData[0].city
          } else if (billsError) {
            // Downgrade to a warn and keep processing this company
            if (process.env.NODE_ENV === "development") {
              console.warn("Bills lookup skipped for company:", company.id, {
                message: (billsError as any)?.message,
                code: (billsError as any)?.code,
              })
            }
          }
        } catch (e) {
          // Fully non-blocking – carry on without bill location
          if (process.env.NODE_ENV === "development") {
            console.warn("Bills lookup threw for company:", company.id, e)
          }
        }

        // Calculate totals from actual ledger transactions
        const totalReceipts = transactionsData?.reduce((sum, transaction) => sum + (transaction.receipt_amount || 0), 0) || 0
        const totalPayments = transactionsData?.reduce((sum, transaction) => sum + (transaction.payment_amount || 0), 0) || 0
        
        // Get the final balance from the most recent transaction
        const finalBalance = transactionsData && transactionsData.length > 0 ? transactionsData[0].balance : 0

        // Count bills from transactions (transactions with receipt amounts are typically bills)
        const billTransactions = transactionsData?.filter(t => t.receipt_amount > 0) || []

        // Get latest dates and bill location from transactions
        const lastBillTransaction = billTransactions.length > 0 ? billTransactions[0] : null
        const lastBillDate = lastBillTransaction ? lastBillTransaction.transaction_date : null

        // mostRecentBillLocation was derived above; if still null, fall back to company.location
        if (!mostRecentBillLocation) {
          mostRecentBillLocation = company.location
        }

        // Calculate actual payments received (transactions with payment_amount where company owes us)
        // In the ledger, when a company pays us, it reduces their balance
        const actualPaymentsReceived = transactionsData?.reduce((sum, transaction) => {
          // Payments that reduce company debt (credits to their account)
          if (transaction.payment_amount > 0 && transaction.receipt_amount === 0) {
            return sum + transaction.payment_amount
          }
          return sum
        }, 0) || 0

        summaries.push({
          id: company.id,
          name: company.name,
          location: company.location,
          billLocation: mostRecentBillLocation,
          totalBills: billTransactions.length,
          totalBillAmount: totalReceipts, // Total bills issued
          totalAdvances: totalPayments, // Total advances/payments from ledger  
          totalReceived: actualPaymentsReceived, // Actual payment transactions received
          totalBalance: totalReceipts - actualPaymentsReceived, // Outstanding = Total Bills - Received
          lastBillDate,
          lastAdvanceDate: null // Not easily derivable from current transaction structure
        })
      }

      setCompanies(summaries)

      // Show success toast for automatic updates (only if not initial load)
      if (summaries.length > 0) {
        toast({
          title: "Client Summary Updated",
          description: "Data refreshed from ledger transactions",
          duration: 3000,
        })
      }

    } catch (error: any) {
      console.error("Error fetching company summary:", error)
      toast({
        title: "Error",
        description: "Failed to fetch client summary. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [supabase, toast])

  useEffect(() => {
    fetchCompanySummary()
  }, [fetchCompanySummary])

  // Real-time subscription to update client summary when ledger changes
  useEffect(() => {
    // Set up real-time subscription for bills table
    const billsSubscription = supabase
      .channel('bills-changes-summary')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'bills'
        },
        (payload) => {
          console.log('Bills table change detected in client summary:', payload)
          // Show a toast notification about the update
          toast({
            title: "Data Updated",
            description: "Client summary refreshed due to bill changes",
            duration: 2000,
          })
          // Refetch client summary when any bill changes occur
          setTimeout(() => {
            fetchCompanySummary()
          }, 500) // Small delay to ensure data is committed
        }
      )
      .subscribe()

    const advancesSubscription = supabase
      .channel('advances-changes-summary')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'advances'
        },
        (payload) => {
          console.log('Advances table change detected in client summary:', payload)
          // Show a toast notification about the update
          toast({
            title: "Data Updated",
            description: "Client summary refreshed due to advance changes",
            duration: 2000,
          })
          // Refetch client summary when any advance changes occur
          setTimeout(() => {
            fetchCompanySummary()
          }, 500) // Small delay to ensure data is committed
        }
      )
      .subscribe()

    const transactionsSubscription = supabase
      .channel('transactions-changes-summary')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'transactions'
        },
        (payload) => {
          console.log('Transactions table change detected in client summary:', payload)
          // Show a toast notification about the update
          toast({
            title: "Ledger Updated",
            description: "Client summary refreshed due to ledger changes",
            duration: 2000,
          })
          // Refetch client summary when ledger transactions change
          setTimeout(() => {
            fetchCompanySummary()
          }, 500) // Small delay to ensure data is committed
        }
      )
      .subscribe()

    // Cleanup subscriptions on unmount
    return () => {
      supabase.removeChannel(billsSubscription)
      supabase.removeChannel(advancesSubscription)
      supabase.removeChannel(transactionsSubscription)
    }
  }, [supabase, fetchCompanySummary, toast])

  const filteredCompanies = useMemo(() => {
    if (!searchTerm) return companies
    
    return companies.filter(company =>
      company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (company.location && company.location.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (company.billLocation && company.billLocation.toLowerCase().includes(searchTerm.toLowerCase()))
    )
  }, [companies, searchTerm])

  const totalSummary = useMemo(() => {
    return filteredCompanies.reduce(
      (acc, company) => ({
        totalBills: acc.totalBills + company.totalBills,
        totalBillAmount: acc.totalBillAmount + company.totalBillAmount,
        totalAdvances: acc.totalAdvances + company.totalAdvances,
        totalReceived: acc.totalReceived + company.totalReceived,
        totalBalance: acc.totalBalance + company.totalBalance,
      }),
      { totalBills: 0, totalBillAmount: 0, totalAdvances: 0, totalReceived: 0, totalBalance: 0 }
    )
  }, [filteredCompanies])

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString("en-IN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "-"
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit", 
      year: "numeric"
    })
  }

  const handleDeleteCompany = (companyId: string, companyName: string) => {
    setDeleteCompanyId(companyId)
    setDeleteCompanyName(companyName)
    setShowDeleteDialog(true)
  }

  const handleDeleteSuccess = () => {
    fetchCompanySummary()
    setDeleteCompanyId(null)
    setDeleteCompanyName("")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading client summary...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Print Styles */}
      <style dangerouslySetInnerHTML={{
        __html: `
          @media print {
            /* Hide navigation, headers, and other UI elements when printing */
            nav,
            .no-print,
            button,
            input,
            .print-hide,
            .account-info {
              display: none !important;
            }

            /* Remove margins and padding for print */
            body {
              margin: 0 !important;
              padding: 0 !important;
              font-size: 12px !important;
            }

            /* Make the main content take full width */
            .print-container {
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 10px !important;
            }

            /* Style the summary cards for print - VERTICAL LAYOUT */
            .print-summary-cards {
              display: block !important;
              width: 100% !important;
              margin-bottom: 20px !important;
            }

            .print-summary-card {
              border: 1px solid #333 !important;
              padding: 10px 12px !important;
              background: white !important;
              display: flex !important;
              justify-content: space-between !important;
              align-items: center !important;
              margin-bottom: 0 !important;
              border-bottom: none !important;
            }

            .print-summary-card:last-child {
              border-bottom: 1px solid #333 !important;
            }

            .print-summary-card > * {
              display: contents !important;
            }

            .print-summary-card h3 {
              font-size: 11px !important;
              margin: 0 !important;
              font-weight: bold !important;
              text-align: left !important;
              flex: 1 !important;
            }

            .print-summary-card .value {
              font-size: 12px !important;
              font-weight: bold !important;
              margin: 0 !important;
              text-align: right !important;
            }

            /* Style the table for print */
            .print-table {
              width: 100% !important;
              border-collapse: collapse !important;
              font-size: 10px !important;
              margin-top: 20px !important;
            }

            .print-table th,
            .print-table td {
              border: 1px solid #333 !important;
              padding: 6px 4px !important;
              text-align: left !important;
            }

            .print-table th {
              background-color: #f0f0f0 !important;
              font-weight: bold !important;
              font-size: 10px !important;
            }

            .print-table .text-right {
              text-align: right !important;
            }

            .print-table .text-center {
              text-align: center !important;
            }

            /* Hide icons and badges in print */
            svg,
            .badge {
              display: none !important;
            }

            /* Currency formatting for print */
            .font-mono {
              font-family: monospace !important;
            }

            /* Page breaks */
            .print-break {
              page-break-before: always !important;
            }

            /* Hide card borders and shadows for cleaner print */
            .card {
              border: none !important;
              box-shadow: none !important;
            }
          }
        `
      }} />
      <div className="flex justify-between items-center print-hide account-info">
        <div>
          <h2 className="text-2xl font-bold">Clients Summary Report</h2>
          <p className="text-muted-foreground">
            Overview of all clients based on finalized bills and advances (status: sent)
          </p>
        </div>
        <Button onClick={fetchCompanySummary} variant="outline">
          Refresh Data
        </Button>
      </div>        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 print-summary-cards">
          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium"><h3>Sent Bills</h3></CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold value">{totalSummary.totalBills}</div>
            </CardContent>
          </Card>

          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium"><h3>Total Bill Amount</h3></CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600 value">
                Rs {formatCurrency(totalSummary.totalBillAmount)}
              </div>
            </CardContent>
          </Card>

          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium"><h3>Total Advances</h3></CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600 value">
                Rs {formatCurrency(totalSummary.totalAdvances)}
              </div>
            </CardContent>
          </Card>

          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium"><h3>Total Received</h3></CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600 value">
                Rs {formatCurrency(totalSummary.totalReceived)}
              </div>
            </CardContent>
          </Card>

          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium"><h3>Total Outstanding</h3></CardTitle>
              <TrendingDown className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold value ${totalSummary.totalBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                Rs {formatCurrency(totalSummary.totalBalance)}
              </div>
            </CardContent>
          </Card>
        </div>      {/* Search */}
      <div className="relative print-hide">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search clients by name or bill location..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

        {/* Clients Table */}
        <Card>
          <CardHeader className="print-hide">
            <CardTitle>Client Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table className="print-table">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-center">S.NO</TableHead>
                    <TableHead>Client Name</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-center">Sent Bills</TableHead>
                    <TableHead className="text-right">Bill Amount</TableHead>
                    <TableHead className="text-right">Advances</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead className="text-center">Last Bill</TableHead>
                    <TableHead className="text-center print-hide">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCompanies.map((company, index) => (
                    <TableRow key={company.id}>
                      <TableCell className="text-center font-medium">{index + 1}</TableCell>
                      <TableCell className="font-medium">{company.name}</TableCell>
                      <TableCell>
                        {company.location && (
                          <Badge variant="outline" className="text-xs">
                            {company.location}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">{company.totalBills}</TableCell>
                      <TableCell className="text-right font-mono">
                        Rs {formatCurrency(company.totalBillAmount)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        Rs {formatCurrency(company.totalAdvances)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        Rs {formatCurrency(company.totalReceived)}
                      </TableCell>
                      <TableCell className={`text-right font-mono ${company.totalBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                        Rs {formatCurrency(company.totalBalance)}
                      </TableCell>
                      <TableCell className="text-center">
                        {formatDate(company.lastBillDate)}
                      </TableCell>
                      <TableCell className="text-center print-hide">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteCompany(company.id, company.name)}
                          className="h-8 w-8 p-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>          {filteredCompanies.length === 0 && (
            <div className="text-center py-8 print-hide">
              <p className="text-muted-foreground">No clients found matching your search.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <DeleteCompanyDialog
        companyId={deleteCompanyId}
        companyName={deleteCompanyName}
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        onSuccess={handleDeleteSuccess}
      />
    </div>
  )
}
