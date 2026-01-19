"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, Eye, Edit, Trash2, Search, RefreshCw, Briefcase } from "lucide-react"
import { CreateJobExpenseDialog } from "./create-job-expense-dialog"
import { ViewJobExpenseDialog } from "./view-job-expense-dialog"
import { EditJobExpenseDialog } from "./edit-job-expense-dialog"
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

interface Company {
  id: string
  name: string
  location: string | null
}

interface JobExpense {
  id: string
  job_number: string
  bill_number: string
  company_id: string
  city: string
  total_expenses: number
  duty_and_taxes: number | null
  job_card: number
  status: string
  created_at: string
  updated_at: string
  created_by: string | null
  company: Company
}

export function JobExpenseManager() {
  const [jobExpenses, setJobExpenses] = useState<JobExpense[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [viewJobExpenseId, setViewJobExpenseId] = useState<string | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [editJobExpenseId, setEditJobExpenseId] = useState<string | null>(null)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [jobSearchQuery, setJobSearchQuery] = useState("")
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
          description: error.message || "Failed to fetch companies.",
          variant: "destructive",
        })
        return
      }

      setCompanies(data || [])
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "Failed to fetch companies.",
        variant: "destructive",
      })
    }
  }, [supabase, toast])

  const fetchJobExpenses = useCallback(async () => {
    try {
      setRefreshing(true)
      
      // Fetch job expenses
      const { data: jobExpensesData, error } = await supabase
        .from("job_expenses")
        .select("*")
        .order("created_at", { ascending: false })

      if (error) {
        console.error("Error fetching job expenses:", error)
        toast({
          title: "Error",
          description: `Failed to load job expenses: ${error.message}`,
          variant: "destructive",
        })
        return
      }

      // Fetch active bills to get current company for each job expense
      const { data: activeBills } = await supabase
        .from("bills")
        .select(`
          bill_no,
          city,
          company_id,
          company:companies(id, name, location)
        `)
        .neq("status", "deleted")

      // Create a map of bill_no+city -> company for quick lookup
      const billCompanyMap = new Map()
      activeBills?.forEach(bill => {
        const key = `${bill.bill_no}_${bill.city}`
        billCompanyMap.set(key, bill.company)
      })

      // Map job expenses with current active bill's company
      const enrichedJobExpenses = (jobExpensesData || []).map(expense => {
        const key = `${expense.bill_number}_${expense.city}`
        const company = billCompanyMap.get(key) || null
        return {
          ...expense,
          company
        }
      })

      setJobExpenses(enrichedJobExpenses)
    } catch (error: any) {
      console.error("Error loading job expenses:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to load job expenses",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [supabase, toast])

  useEffect(() => {
    fetchCompanies()
    fetchJobExpenses()
  }, [fetchCompanies, fetchJobExpenses])

  const handleRefresh = () => {
    fetchJobExpenses()
  }

  const handleDelete = async (id: string) => {
    // Check if user is admin
    if (!isAdmin) {
      toast({
        title: "Access Denied",
        description: "Only administrators can delete job expenses.",
        variant: "destructive",
      })
      return
    }

    if (!confirm("Are you sure you want to delete this job expense?")) return

    try {
      const { error } = await supabase
        .from("job_expenses")
        .delete()
        .eq("id", id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Job expense deleted successfully",
      })

      fetchJobExpenses()
    } catch (error: any) {
      console.error("Error deleting job expense:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to delete job expense",
        variant: "destructive",
      })
    }
  }

  // Filter companies by search query
  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Filter job expenses by selected company and search query
  const filteredJobExpenses = jobExpenses.filter(expense => {
    const matchesCompany = !selectedCompany || expense.company_id === selectedCompany.id
    const matchesSearch = 
      expense.bill_number.toLowerCase().includes(jobSearchQuery.toLowerCase()) ||
      (expense.company?.name || "").toLowerCase().includes(jobSearchQuery.toLowerCase())
    return matchesCompany && matchesSearch
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Company Filter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5" />
            Select Company
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search companies..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="mb-4"
              />
              <Select
                value={selectedCompany?.id || "all"}
                onValueChange={(value) => {
                  if (value === "all") {
                    setSelectedCompany(null)
                  } else {
                    const company = companies.find(c => c.id === value)
                    setSelectedCompany(company || null)
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a company" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Companies</SelectItem>
                  {filteredCompanies.map((company) => (
                    <SelectItem key={company.id} value={company.id}>
                      {company.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Job Expenses List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>
              Job Expenses
              {selectedCompany && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  for {selectedCompany.name}
                </span>
              )}
            </CardTitle>
            <div className="flex gap-2">
              <Button
                onClick={async () => {
                  setRefreshing(true)
                  // Force reload from database
                  const { data } = await supabase
                    .from("job_expenses")
                    .select(`
                      *,
                      company:companies(id, name, location)
                    `)
                    .order("created_at", { ascending: false })
                  
                  if (data) setJobExpenses(data)
                  setRefreshing(false)
                  
                  toast({
                    title: "Refreshed",
                    description: "Job expenses reloaded from database",
                  })
                }}
                variant="outline"
                size="sm"
                disabled={refreshing}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button onClick={() => setShowCreateDialog(true)} size="sm">
                <Plus className="h-4 w-4 mr-2" />
                New Job Expense
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by job number, bill number, or company..."
                value={jobSearchQuery}
                onChange={(e) => setJobSearchQuery(e.target.value)}
                className="max-w-sm"
              />
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job Number</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="text-right">Duty and Taxes</TableHead>
                  <TableHead className="text-right">Job Card</TableHead>
                  <TableHead className="text-right">Total Expenses</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredJobExpenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No job expenses found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredJobExpenses.map((expense) => {
                    const dutyAndTaxes = expense.duty_and_taxes || 0
                    const jobCard = expense.job_card || 0
                    const totalExpenses = dutyAndTaxes + jobCard
                    
                    return (
                      <TableRow key={expense.id}>
                        <TableCell className="font-medium">{expense.bill_number}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{expense.city}</Badge>
                        </TableCell>
                        <TableCell>{expense.company?.name || "-"}</TableCell>
                        <TableCell className="text-right font-medium">
                          {expense.duty_and_taxes !== null ? `Rs ${dutyAndTaxes.toLocaleString()}` : '-'}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          Rs {jobCard.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          Rs {totalExpenses.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setViewJobExpenseId(expense.id)
                                setShowViewDialog(true)
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditJobExpenseId(expense.id)
                                setShowEditDialog(true)
                              }}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(expense.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <CreateJobExpenseDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={() => {
          fetchJobExpenses()
          setShowCreateDialog(false)
        }}
        companies={companies}
      />

      {viewJobExpenseId && (
        <ViewJobExpenseDialog
          open={showViewDialog}
          onOpenChange={setShowViewDialog}
          jobExpenseId={viewJobExpenseId}
        />
      )}

      {editJobExpenseId && (
        <EditJobExpenseDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          jobExpenseId={editJobExpenseId}
          onSuccess={() => {
            fetchJobExpenses()
            setShowEditDialog(false)
          }}
          companies={companies}
        />
      )}
    </div>
  )
}
