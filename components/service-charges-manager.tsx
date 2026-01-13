"use client"

import { useState, useEffect, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Building2, MapPin, Search } from "lucide-react"
import { EditServiceChargesDialog } from "./edit-service-charges-dialog"
import { GlobalSalesTaxDialog } from "./global-sales-tax-dialog"
import { GlobalGdFilingDialog } from "./global-gd-filing-dialog"
import { AddCompanyDialog } from "./add-company-dialog"

interface Company {
  id: string
  name: string
  location: string | null
  service_charges_kar: number
  service_charges_lhr: number
  sales_tax_kar: number
  sales_tax_lhr: number
  gd_filing_kar: number
  gd_filing_lhr: number
  opening_balance: number
}

export function ServiceChargesManager() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [supabase] = useState(() => createClient())

  const fetchCompanies = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, location, service_charges_kar, service_charges_lhr, sales_tax_kar, sales_tax_lhr, gd_filing_kar, gd_filing_lhr, opening_balance")
        .order("name")

      if (error) {
        console.error("Error fetching companies:", error)
        return
      }

      setCompanies(data || [])
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCompanies()
  }, [])

  const handleServiceChargesUpdate = () => {
    fetchCompanies() // Refresh the list after update
  }

  // Filter companies based on search query
  const filteredCompanies = useMemo(() => {
    if (!searchQuery.trim()) return companies
    
    const query = searchQuery.toLowerCase()
    return companies.filter((company) =>
      company.name.toLowerCase().includes(query) ||
      company.location?.toLowerCase().includes(query)
    )
  }, [companies, searchQuery])

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="w-6 h-6 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Management</h2>
          <p className="text-muted-foreground">
            Manage companies, service charges, GD filing coupon amounts, and sales tax rates across different cities
          </p>
        </div>
        <div className="flex gap-2">
          <AddCompanyDialog onSuccess={handleServiceChargesUpdate} />
          {companies.length > 0 && (
            <>
              <GlobalGdFilingDialog
                currentKarachiAmount={companies[0]?.gd_filing_kar || 500}
                currentLahoreAmount={companies[0]?.gd_filing_lhr || 500}
                onSuccess={handleServiceChargesUpdate}
              />
              <GlobalSalesTaxDialog
                currentKarachiRate={companies[0]?.sales_tax_kar || 15}
                currentLahoreRate={companies[0]?.sales_tax_lhr || 16}
                onSuccess={handleServiceChargesUpdate}
              />
            </>
          )}
        </div>
      </div>

      {/* Search Input */}
      {companies.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search companies by name or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredCompanies.map((company) => (
          <Card key={company.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  <CardTitle className="text-lg">{company.name}</CardTitle>
                </div>
                <EditServiceChargesDialog
                  company={company}
                  onSuccess={handleServiceChargesUpdate}
                />
              </div>
              {company.location && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  {company.location}
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Service Charges</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground">Karachi</div>
                    <Badge variant="secondary" className="w-full justify-center">
                      PKR {company.service_charges_kar.toLocaleString()}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground">Lahore</div>
                    <Badge variant="secondary" className="w-full justify-center">
                      PKR {company.service_charges_lhr.toLocaleString()}
                    </Badge>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">GD Filing Coupon</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground">Karachi</div>
                    <Badge variant="secondary" className="w-full justify-center">
                      PKR {company.gd_filing_kar.toLocaleString()}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground">Lahore</div>
                    <Badge variant="secondary" className="w-full justify-center">
                      PKR {company.gd_filing_lhr.toLocaleString()}
                    </Badge>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Sales Tax Rates</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground">Karachi</div>
                    <Badge variant="outline" className="w-full justify-center">
                      {company.sales_tax_kar}%
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground">Lahore</div>
                    <Badge variant="outline" className="w-full justify-center">
                      {company.sales_tax_lhr}%
                    </Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredCompanies.length === 0 && companies.length > 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Search className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Companies Found</h3>
            <p className="text-muted-foreground text-center">
              No companies match your search "{searchQuery}"
            </p>
          </CardContent>
        </Card>
      )}

      {companies.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Companies Found</h3>
            <p className="text-muted-foreground text-center">
              Add companies first to manage their service charges
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
