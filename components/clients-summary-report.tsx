"use client"

import { useState, useEffect, useMemo } from "react"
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

  useEffect(() => {
    fetchCompanySummary()
  }, [])

  const fetchCompanySummary = async () => {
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
        // Fetch bills for this company
        const { data: billsData, error: billsError } = await supabase
          .from("bills")
          .select("total_amount, balance_amount, advance_amount, date, city")
          .eq("company_id", company.id)
          .order("date", { ascending: false })

        if (billsError) {
          console.error("Error fetching bills for company:", company.id, billsError)
          continue
        }

        // Fetch advances for this company
        const { data: advancesData, error: advancesError } = await supabase
          .from("advances")
          .select("amount, date")
          .eq("company_id", company.id)

        if (advancesError) {
          console.error("Error fetching advances for company:", company.id, advancesError)
          continue
        }

        // Calculate totals
        const totalBillAmount = billsData?.reduce((sum, bill) => sum + bill.total_amount, 0) || 0
        const totalAdvanceAmount = billsData?.reduce((sum, bill) => sum + (bill.advance_amount || 0), 0) || 0
        const totalAdvancePayments = advancesData?.reduce((sum, advance) => sum + advance.amount, 0) || 0
        const totalAdvances = totalAdvanceAmount + totalAdvancePayments
        const totalBalance = billsData?.reduce((sum, bill) => sum + bill.balance_amount, 0) || 0
        const totalReceived = totalBillAmount - totalBalance

        // Get latest dates and bill location
        const lastBillDate = billsData && billsData.length > 0 
          ? billsData.reduce((latest, bill) => new Date(bill.date) > new Date(latest) ? bill.date : latest, billsData[0].date)
          : null

        // Get the most recent bill's city (since bills are ordered by date desc, first one is most recent)
        const mostRecentBillLocation = billsData && billsData.length > 0 ? billsData[0].city : null

        const lastAdvanceDate = advancesData && advancesData.length > 0
          ? advancesData.reduce((latest, advance) => new Date(advance.date) > new Date(latest) ? advance.date : latest, advancesData[0].date)
          : null

        summaries.push({
          id: company.id,
          name: company.name,
          location: company.location,
          billLocation: mostRecentBillLocation,
          totalBills: billsData?.length || 0,
          totalBillAmount,
          totalAdvances,
          totalReceived,
          totalBalance,
          lastBillDate,
          lastAdvanceDate
        })
      }

      setCompanies(summaries)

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
  }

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

            /* Style the summary cards for print */
            .print-summary-cards {
              display: grid !important;
              grid-template-columns: repeat(5, 1fr) !important;
              gap: 10px !important;
              margin-bottom: 20px !important;
            }

            .print-summary-card {
              border: 1px solid #ccc !important;
              padding: 8px !important;
              text-align: center !important;
              background: white !important;
            }

            .print-summary-card h3 {
              font-size: 10px !important;
              margin: 0 0 5px 0 !important;
              font-weight: bold !important;
            }

            .print-summary-card .value {
              font-size: 12px !important;
              font-weight: bold !important;
              margin: 0 !important;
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
            Overview of all clients with their bills, advances, and balances
          </p>
        </div>
        <Button onClick={fetchCompanySummary} variant="outline">
          Refresh Data
        </Button>
      </div>        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 print-summary-cards">
          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Bills</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold value">{totalSummary.totalBills}</div>
            </CardContent>
          </Card>

          <Card className="print-summary-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Bill Amount</CardTitle>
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
              <CardTitle className="text-sm font-medium">Total Advances</CardTitle>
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
              <CardTitle className="text-sm font-medium">Total Received</CardTitle>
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
              <CardTitle className="text-sm font-medium">Total Outstanding</CardTitle>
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
                    <TableHead className="text-center">Bills</TableHead>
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
