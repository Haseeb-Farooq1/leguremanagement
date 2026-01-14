"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Building2, RefreshCw, Plus, Search, Download } from "lucide-react"
import { TransactionTable } from "./transaction-table"
import { useToast } from "@/hooks/use-toast"
import { convertLedgerToExcel, downloadExcel, filterTransactionsByDateRange } from "@/lib/csv-export"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

interface Company {
  id: string
  name: string
  location: string | null
  email?: string | null
  created_at: string
}

export function CompanySelector() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)
  const [exportFilterType, setExportFilterType] = useState<"overall" | "yearly" | "monthly">("overall")
  const [exportYear, setExportYear] = useState(new Date().getFullYear())
  const [exportMonth, setExportMonth] = useState(new Date().getMonth() + 1)
  const { toast } = useToast()
  const supabase = createClient()

  const fetchCompanies = useCallback(async () => {
    try {
      const wasRefreshing = refreshing
      if (!wasRefreshing) setLoading(true)
      setRefreshing(true)
      
      console.log("Fetching companies...")
      
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .order("name")

      if (error) {
        console.error("Error fetching companies:", error)
        toast({
          title: "Error",
          description: `Failed to load companies: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      console.log(`Fetched ${data?.length || 0} companies`)
      setCompanies(data || [])
      
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching companies",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [supabase, refreshing, toast])

  // Handle cleanup of selected company when companies list changes
  useEffect(() => {
    if (selectedCompany && companies.length > 0 && !companies.find(c => c.id === selectedCompany.id)) {
      setSelectedCompany(null)
    }
  }, [companies, selectedCompany])

  useEffect(() => {
    // Only fetch companies once on mount
    fetchCompanies()
  }, [])

  const handleCompanySelect = (companyId: string) => {
    const company = companies.find((c) => c.id === companyId)
    setSelectedCompany(company || null)
  }

  const handleRefresh = () => {
    fetchCompanies()
  }

  // Filter companies based on search query
  const filteredCompanies = companies.filter((company) =>
    company.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    company.location?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Export ledger to Excel
  const handleExportLedger = async () => {
    try {
      setExportLoading(true)

      // Fetch all companies with their transactions
      const { data: companiesData, error: companiesError } = await supabase
        .from("companies")
        .select("id, name, location")
        .order("name")

      if (companiesError) throw companiesError

      const ledgerData = []

      for (const company of companiesData || []) {
        // Fetch all transactions for this company
        const { data: transactionsData, error: transactionsError } = await supabase
          .from("transactions")
          .select("serial_number, transaction_date, description, receipt_amount, payment_amount, your_ref")
          .eq("company_id", company.id)
          .order("serial_number")

        if (transactionsError) {
          console.error(`Error fetching transactions for ${company.name}:`, transactionsError)
          continue
        }

        // Filter transactions based on selected filter type
        const filteredTransactions = filterTransactionsByDateRange(
          transactionsData || [],
          exportFilterType,
          exportYear,
          exportMonth
        )

        ledgerData.push({
          company_name: company.name,
          company_location: company.location,
          transactions: filteredTransactions
        })
      }

      // Convert to Excel workbook
      const workbook = convertLedgerToExcel(ledgerData)

      // Generate filename based on filter type
      let filterLabel = "overall"
      if (exportFilterType === "yearly") {
        filterLabel = `${exportYear}`
      } else if (exportFilterType === "monthly") {
        filterLabel = `${exportYear}_${exportMonth.toString().padStart(2, '0')}`
      }

      const now = new Date()
      const dateStr = now.toISOString().split("T")[0]
      const filename = `ledger_${filterLabel}_${dateStr}.xlsx`

      // Download the file
      downloadExcel(workbook, filename)

      toast({
        title: "Export Successful",
        description: `Ledger exported to ${filename}`,
      })

      setShowExportDialog(false)
    } catch (error: any) {
      console.error("Error exporting ledger:", error)
      toast({
        title: "Export Failed",
        description: error.message || "Failed to export ledger. Please try again.",
        variant: "destructive",
      })
    } finally {
      setExportLoading(false)
    }
  }

  if (loading && !refreshing) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Loading companies...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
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
              title="Refresh companies list"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Button>

            {/* Export Excel Dialog */}
            <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
              <DialogTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  className="gap-2 bg-green-600 hover:bg-green-700"
                  title="Export ledger to Excel"
                >
                  <Download className="h-4 w-4" />
                  Export Excel
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>Export Ledger to Excel</DialogTitle>
                  <DialogDescription>
                    Download an Excel file with a summary sheet and individual sheets for each company's transactions.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="filter-type">Filter Type</Label>
                    <Select 
                      value={exportFilterType} 
                      onValueChange={(value: any) => setExportFilterType(value)}
                    >
                      <SelectTrigger id="filter-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="overall">Overall (All Time)</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {exportFilterType === "yearly" && (
                    <div className="space-y-2">
                      <Label htmlFor="year">Select Year</Label>
                      <Select 
                        value={exportYear.toString()} 
                        onValueChange={(value) => setExportYear(parseInt(value))}
                      >
                        <SelectTrigger id="year">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                            <SelectItem key={year} value={year.toString()}>
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {exportFilterType === "monthly" && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="month-year">Select Year</Label>
                        <Select 
                          value={exportYear.toString()} 
                          onValueChange={(value) => setExportYear(parseInt(value))}
                        >
                          <SelectTrigger id="month-year">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                              <SelectItem key={year} value={year.toString()}>
                                {year}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="month">Select Month</Label>
                        <Select 
                          value={exportMonth.toString()} 
                          onValueChange={(value) => setExportMonth(parseInt(value))}
                        >
                          <SelectTrigger id="month">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[
                              { value: 1, label: "January" },
                              { value: 2, label: "February" },
                              { value: 3, label: "March" },
                              { value: 4, label: "April" },
                              { value: 5, label: "May" },
                              { value: 6, label: "June" },
                              { value: 7, label: "July" },
                              { value: 8, label: "August" },
                              { value: 9, label: "September" },
                              { value: 10, label: "October" },
                              { value: 11, label: "November" },
                              { value: 12, label: "December" },
                            ].map((month) => (
                              <SelectItem key={month.value} value={month.value.toString()}>
                                {month.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}

                  <div className="pt-4 border-t">
                    <Button 
                      onClick={handleExportLedger} 
                      disabled={exportLoading}
                      className="w-full gap-2"
                    >
                      <Download className="h-4 w-4" />
                      {exportLoading ? "Exporting..." : "Download Excel File"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          {companies.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {filteredCompanies.length} {filteredCompanies.length === 1 ? 'company' : 'companies'} {searchQuery ? 'found' : 'registered'}
            </div>
          )}
        </div>
      </div>

      {/* Selected Company Details and Transactions */}
      {selectedCompany && (
        <div className="space-y-4">
          <TransactionTable company={selectedCompany} />
        </div>
      )}

      {/* Empty State */}
      {companies.length === 0 && !loading && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No Companies Found</h3>
            <p className="text-muted-foreground text-center mb-6 max-w-sm">
              No companies have been added yet. Please add companies from the Management tab.
            </p>
          </CardContent>
        </Card>
      )}
      
      {/* Company List Preview */}
      {companies.length > 0 && !selectedCompany && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">
              {searchQuery ? `Search Results (${filteredCompanies.length})` : `Registered Companies (${companies.length})`}
            </h3>
            {filteredCompanies.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No companies found matching "{searchQuery}"
              </div>
            ) : (
              <div className="grid gap-3 max-h-[600px] overflow-y-auto">
                {filteredCompanies.map((company) => (
                  <div 
                    key={company.id} 
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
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
                    <Button variant="ghost" size="sm">
                      View Transactions
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}