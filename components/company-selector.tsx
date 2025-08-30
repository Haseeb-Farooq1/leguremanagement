"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Building2, RefreshCw, Plus } from "lucide-react"
import { TransactionTable } from "./transaction-table"
import { AddCompanyDialog } from "./add-company-dialog"
import { useToast } from "@/hooks/use-toast"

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
  }, [supabase])

  // Handle cleanup of selected company when companies list changes
  useEffect(() => {
    if (selectedCompany && companies.length > 0 && !companies.find(c => c.id === selectedCompany.id)) {
      setSelectedCompany(null)
    }
  }, [companies, selectedCompany])

  useEffect(() => {
    fetchCompanies()
  }, [fetchCompanies])

  const handleCompanySelect = (companyId: string) => {
    const company = companies.find((c) => c.id === companyId)
    setSelectedCompany(company || null)
  }

  const handleCompanyAdded = useCallback(async () => {
    console.log("Company added successfully, refreshing list...")
    
    // Show immediate feedback
    toast({
      title: "Success",
      description: "Company added! Refreshing list...",
    })
    
    // Refresh the companies list
    await fetchCompanies()
    
    // Optionally select the newly added company
    // We could implement this by passing the new company ID back from the dialog
  }, [fetchCompanies, toast])

  const handleRefresh = () => {
    fetchCompanies()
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
            <Select onValueChange={handleCompanySelect} value={selectedCompany?.id || ""}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Choose a company to manage" />
              </SelectTrigger>
              <SelectContent>
                {companies.map((company) => (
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
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          <AddCompanyDialog onSuccess={handleCompanyAdded} />
          {companies.length > 0 && (
            <div className="text-xs text-muted-foreground">
              {companies.length} companies registered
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
              Get started by adding your first company to manage their clearing transactions and financial records.
            </p>
            <AddCompanyDialog onSuccess={handleCompanyAdded} />
          </CardContent>
        </Card>
      )}
      
      {/* Company List Preview */}
      {companies.length > 0 && !selectedCompany && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">Registered Companies ({companies.length})</h3>
            <div className="grid gap-3">
              {companies.slice(0, 5).map((company) => (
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
              
              {companies.length > 5 && (
                <div className="text-center text-sm text-muted-foreground mt-2">
                  and {companies.length - 5} more companies...
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}