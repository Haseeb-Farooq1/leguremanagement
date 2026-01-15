"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, DollarSign, Eye, Edit, Trash2, Search, RefreshCw, Building2 } from "lucide-react"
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
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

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
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [viewAdvanceId, setViewAdvanceId] = useState<string | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [editAdvanceId, setEditAdvanceId] = useState<string | null>(null)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [advanceSearchQuery, setAdvanceSearchQuery] = useState("")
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
          description: error.message || "Failed to fetch companies",
          variant: "destructive",
        })
        return
      }

      setCompanies(data || [])
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "Failed to fetch companies",
        variant: "destructive",
      })
    }
  }, [supabase, toast])

  const fetchAdvances = useCallback(async () => {
    try {
      if (!refreshing) {
        setLoading(true)
      }
      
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
      setRefreshing(false)
    }
  }, [supabase, toast, refreshing])

  useEffect(() => {
    fetchCompanies()
    fetchAdvances()
  }, [fetchCompanies, fetchAdvances])

  // Filter companies based on search and those with advances
  const filteredCompanies = useMemo(() => {
    // Get unique company IDs from advances (both filtered and all)
    const companiesWithAdvances = new Set(advances.map(a => a.company_id))
    
    // Filter companies that have advances
    let filtered = companies.filter(c => companiesWithAdvances.has(c.id))
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(c => 
        c.name.toLowerCase().includes(query) ||
        (c.location && c.location.toLowerCase().includes(query))
      )
    }
    
    return filtered
  }, [companies, advances, searchQuery])

  // Filter advances based on search query
  const filteredAdvances = useMemo(() => {
    if (!advanceSearchQuery.trim()) {
      return advances
    }

    const query = advanceSearchQuery.toLowerCase()
    return advances.filter(advance => 
      (advance.advance_no && advance.advance_no.toLowerCase().includes(query)) ||
      (advance.description && advance.description.toLowerCase().includes(query)) ||
      advance.amount.toString().includes(query) ||
      advance.company.name.toLowerCase().includes(query)
    )
  }, [advances, advanceSearchQuery])

  // Auto-select company when searching for advances
  useEffect(() => {
    if (advanceSearchQuery && filteredAdvances.length > 0) {
      const uniqueCompanyIds = [...new Set(filteredAdvances.map(a => a.company_id))]
      
      if (uniqueCompanyIds.length === 1) {
        const company = companies.find(c => c.id === uniqueCompanyIds[0])
        if (company && (!selectedCompany || selectedCompany.id !== company.id)) {
          setSelectedCompany(company)
        }
      } else if (uniqueCompanyIds.length > 1) {
        if (selectedCompany && !uniqueCompanyIds.includes(selectedCompany.id)) {
          const company = companies.find(c => c.id === uniqueCompanyIds[0])
          if (company) {
            setSelectedCompany(company)
          }
        } else if (!selectedCompany) {
          const company = companies.find(c => c.id === uniqueCompanyIds[0])
          if (company) {
            setSelectedCompany(company)
          }
        }
      }
    }
  }, [advanceSearchQuery, filteredAdvances, companies, selectedCompany])

  const handleAdvanceCreated = () => {
    setShowCreateDialog(false)
    fetchAdvances()
    toast({
      title: "Success",
      description: "Advance payment created successfully!",
    })
  }

  const handleCompanySelect = (companyId: string) => {
    const company = companies.find((c) => c.id === companyId)
    setSelectedCompany(company || null)
    setAdvanceSearchQuery("") // Reset search when changing company
  }

  const handleRefresh = () => {
    setRefreshing(true)
    if (companies.length === 0) {
      fetchCompanies()
    }
    fetchAdvances()
  }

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

  const handleAdvanceUpdated = () => {
    setShowEditDialog(false)
    setEditAdvanceId(null)
    fetchAdvances()
    toast({
      title: "Success",
      description: "Advance payment updated successfully!",
    })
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

  // Get advances for selected company from filtered advances
  const getCompanyAdvances = (companyId: string) => {
    return filteredAdvances.filter(advance => advance.company_id === companyId)
  }

  // Get advance count for a company
  const getCompanyAdvanceCount = (companyId: string) => {
    return filteredAdvances.filter(advance => advance.company_id === companyId).length
  }

  // Calculate statistics
  const totalAdvances = advances.length
  const approvedAdvances = advances.filter(a => a.status === 'sent').length
  const newAdvances = advances.filter(a => a.status === 'draft').length
  const updatedAdvances = advances.filter(a => a.status === 'pending_review').length
  const totalApprovedAmount = advances
    .filter(a => a.status === 'sent')
    .reduce((sum, a) => sum + a.amount, 0)

  // Diagnostic function to check for orphaned advances
  const checkDataIntegrity = useCallback(async () => {
    try {
      const approvedAdvancesList = advances.filter(a => a.status === 'sent')
      
      let orphanedCount = 0
      for (const advance of approvedAdvancesList) {
        const { data: transactions, error } = await supabase
          .from("transactions")
          .select("id")
          .eq("company_id", advance.company_id)
          .ilike("description", `%Advance Payment%`)
          .limit(1)
        
        if (!error && (!transactions || transactions.length === 0)) {
          console.warn(`Orphaned advance found: ${advance.advance_no} (ID: ${advance.id}) - marked as sent but no transaction exists`)
          orphanedCount++
        }
      }
      
      if (orphanedCount > 0) {
        toast({
          title: "Data Integrity Issue",
          description: `Found ${orphanedCount} advance(s) marked as approved but missing from ledger. Check console for details.`,
          variant: "destructive",
          duration: 10000,
        })
      } else {
        toast({
          title: "Data Integrity Check",
          description: "All approved advances have corresponding transactions in ledger.",
        })
      }
    } catch (error) {
      console.error("Error checking data integrity:", error)
    }
  }, [advances, supabase, toast])

  if (loading && !refreshing) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading advances...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Statistics Card */}
      <Card className="bg-gradient-to-r from-purple-50 to-pink-50">
        <CardContent className="pt-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{approvedAdvances}</div>
              <div className="text-sm text-muted-foreground">Approved (In Ledger)</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">{newAdvances}</div>
              <div className="text-sm text-muted-foreground">New</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{updatedAdvances}</div>
              <div className="text-sm text-muted-foreground">Updated</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Global Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by advance no., description, amount, or company name..."
          value={advanceSearchQuery}
          onChange={(e) => setAdvanceSearchQuery(e.target.value)}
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
                        {getCompanyAdvanceCount(company.id)}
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
              Create Advance
            </Button>
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          {companies.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {filteredCompanies.length} {filteredCompanies.length === 1 ? 'company' : 'companies'} with advances
            </div>
          )}
        </div>
      </div>

      {/* Show company folder cards when no company selected and not searching */}
      {!selectedCompany && !advanceSearchQuery && filteredCompanies.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              Companies with Advances ({filteredCompanies.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {filteredCompanies.map((company) => {
                  const companyAdvances = getCompanyAdvances(company.id)
                  const totalAmount = companyAdvances.reduce((sum, adv) => sum + adv.amount, 0)
                  const advanceCount = companyAdvances.length
                  
                  return (
                    <div
                      key={company.id}
                      className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/5 transition-colors"
                    >
                      <div className="flex items-start gap-3 flex-1">
                        <div className="mt-1">
                          <Building2 className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-base mb-1">{company.name}</h3>
                          {company.location && (
                            <p className="text-sm text-muted-foreground">{company.location}</p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-6 ml-4">
                        <div className="text-right">
                          <div className="text-sm font-medium mb-1">
                            {advanceCount} {advanceCount === 1 ? 'Advance' : 'Advances'}
                          </div>
                          <div className="text-base font-semibold text-red-600">
                            Rs {totalAmount.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                        
                        <Button
                          onClick={() => setSelectedCompany(company)}
                          variant="default"
                          size="sm"
                        >
                          View Advances
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
          </CardContent>
        </Card>
      )}

      {/* Selected Company Advances */}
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
                  New Advance
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {getCompanyAdvances(selectedCompany.id).length === 0 ? (
              <div className="text-center py-12">
                <DollarSign className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  {advanceSearchQuery ? "No advances found" : "No advances for this company"}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {advanceSearchQuery 
                    ? `No advances found matching "${advanceSearchQuery}"`
                    : "Create an advance payment to get started."
                  }
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Advance No.</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getCompanyAdvances(selectedCompany.id).map((advance) => (
                    <TableRow key={advance.id}>
                      <TableCell className="font-mono text-sm">
                        {advance.advance_no || `ADV-${advance.id.substring(0, 8)}`}
                      </TableCell>
                      <TableCell>{formatDate(advance.date)}</TableCell>
                      <TableCell className="font-medium text-green-600">
                        Rs {advance.amount.toFixed(2)}
                      </TableCell>
                      <TableCell>{getStatusBadge(advance.status)}</TableCell>
                      <TableCell>
                        <div className="max-w-[200px] truncate">
                          {advance.description || "-"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleView(advance.id)}
                            title="View Advance"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(advance.id)}
                            title="Edit Advance"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(advance.id)}
                            className="text-destructive hover:text-destructive"
                            title="Delete Advance"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Show search results when searching */}
      {advanceSearchQuery && !selectedCompany && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Search Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filteredAdvances.length === 0 ? (
              <div className="text-center py-12">
                <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">No advances found</h3>
                <p className="text-muted-foreground">
                  No advances match "{advanceSearchQuery}"
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Group by company */}
                {Array.from(new Set(filteredAdvances.map(a => a.company_id))).map(companyId => {
                  const company = companies.find(c => c.id === companyId)
                  const companyAdvances = filteredAdvances.filter(a => a.company_id === companyId)
                  
                  if (!company) return null
                  
                  return (
                    <Card key={companyId} className="border-primary/20">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-primary" />
                            <span className="font-semibold">{company.name}</span>
                            <Badge variant="secondary">{companyAdvances.length}</Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedCompany(company)}
                          >
                            View All →
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Advance No.</TableHead>
                              <TableHead>Date</TableHead>
                              <TableHead>Amount</TableHead>
                              <TableHead>Description</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {companyAdvances.map((advance) => (
                              <TableRow key={advance.id}>
                                <TableCell className="font-mono text-sm">
                                  {advance.advance_no || `ADV-${advance.id.substring(0, 8)}`}
                                </TableCell>
                                <TableCell>{formatDate(advance.date)}</TableCell>
                                <TableCell className="font-medium text-green-600">
                                  Rs {advance.amount.toFixed(2)}
                                </TableCell>
                                <TableCell>
                                  <div className="max-w-[200px] truncate">
                                    {advance.description || "-"}
                                  </div>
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
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Advance Dialog */}
      <CreateAdvanceDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={handleAdvanceCreated}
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
          onSuccess={handleAdvanceUpdated}
        />
      )}
    </div>
  )
}
