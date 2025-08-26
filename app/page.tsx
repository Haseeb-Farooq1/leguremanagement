"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { CompanySelector } from "@/components/company-selector"
import { AddCompanyDialog } from "@/components/add-company-dialog"
import { BillManager } from "@/components/bill-manager"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Receipt, Settings, CheckCircle, AlertCircle } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface PendingBill {
  id: string
  bill_no: string
  company_id: string
  company_name: string
  total_amount: number
  balance_amount: number
  date: string
  description: string | null
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState("ledger")
  const [pendingBills, setPendingBills] = useState<PendingBill[]>([])
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const fetchPendingBills = useCallback(async () => {
    try {
      console.log("Fetching pending bills...")
      
      // Fetch bills that haven't been added to ledger yet
      const { data: billsData, error: billsError } = await supabase
        .from("bills")
        .select(`
          id,
          bill_no,
          company_id,
          total_amount,
          balance_amount,
          date,
          description,
          company:companies(name)
        `)
        .eq("status", "draft")

      if (billsError) {
        console.error("Error fetching bills:", billsError)
        throw billsError
      }

      console.log("Found bills:", billsData)

      // Check which bills don't have corresponding transactions
      const pendingBillsList: PendingBill[] = []
      
      for (const bill of billsData || []) {
        const { data: existingTransaction, error: transactionError } = await supabase
          .from("transactions")
          .select("id")
          .eq("company_id", bill.company_id)
          .ilike("description", `%Bill ${bill.bill_no}%`)
          .limit(1)

        if (transactionError) {
          console.error("Error checking transaction:", transactionError)
          continue
        }

        // If no transaction found, this bill is pending
        if (!existingTransaction || existingTransaction.length === 0) {
          pendingBillsList.push({
            id: bill.id,
            bill_no: bill.bill_no,
            company_id: bill.company_id,
            company_name: (bill.company as any).name,
            total_amount: bill.total_amount,
            balance_amount: bill.balance_amount,
            date: bill.date,
            description: bill.description
          })
        }
      }

      console.log("Pending bills list:", pendingBillsList)
      setPendingBills(pendingBillsList)

    } catch (error: any) {
      console.error("Error fetching pending bills:", error)
    }
  }, [supabase])

  const addBillsToLedger = async () => {
    if (pendingBills.length === 0) {
      toast({
        title: "No Bills to Add",
        description: "All bills have been added to the ledger.",
      })
      return
    }

    try {
      setLoading(true)
      console.log("Starting to add bills to ledger. Pending bills:", pendingBills)

      for (const bill of pendingBills) {
        console.log("Processing bill:", bill)
        
        // Get the next serial number for this company
        const { data: lastTransaction, error: serialError } = await supabase
          .from("transactions")
          .select("serial_number")
          .eq("company_id", bill.company_id)
          .order("serial_number", { ascending: false })
          .limit(1)

        if (serialError) {
          console.error("Error getting serial number:", serialError)
          throw serialError
        }

        const nextSerial = lastTransaction && lastTransaction.length > 0 
          ? lastTransaction[0].serial_number + 1 
          : 1

        console.log("Next serial number:", nextSerial)

        // Add bill as a transaction to the ledger
        const transactionData = {
          company_id: bill.company_id,
          serial_number: nextSerial,
          transaction_date: bill.date,
          description: `Bill ${bill.bill_no} - ${bill.description || 'Invoice charges'}`,
          receipt_amount: bill.total_amount,
          payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
        }

        // Only add balance if it exists in the schema
        try {
          const { error: insertError } = await supabase
            .from("transactions")
            .insert({
              ...transactionData,
              balance: bill.balance_amount
            })

          if (insertError) {
            // If balance column doesn't exist, try without it
            if (insertError.message?.includes("balance") || insertError.message?.includes("column")) {
              console.log("Balance column not found, inserting without balance field...")
              const { error: insertError2 } = await supabase
                .from("transactions")
                .insert(transactionData)
              
              if (insertError2) {
                console.error("Error inserting transaction without balance:", insertError2)
                throw insertError2
              }
            } else {
              console.error("Error inserting transaction:", insertError)
              throw insertError
            }
          }
        } catch (error) {
          console.error("Error in transaction insert:", error)
          throw error
        }

        console.log("Successfully inserted transaction for bill:", bill.bill_no)

        // Update bill status to 'sent' since it's now in the ledger
        const { error: updateError } = await supabase
          .from("bills")
          .update({ status: "sent" })
          .eq("id", bill.id)

        if (updateError) {
          console.error("Error updating bill status:", updateError)
          throw updateError
        }

        console.log("Successfully updated bill status for:", bill.bill_no)
      }

      await fetchPendingBills()

      toast({
        title: "Success",
        description: `${pendingBills.length} bill(s) added to ledger successfully!`,
      })

    } catch (error: any) {
      console.error("Error adding bills to ledger:", error)
      
      // More detailed error logging
      if (error?.message) {
        console.error("Error message:", error.message)
      }
      if (error?.details) {
        console.error("Error details:", error.details)
      }
      if (error?.hint) {
        console.error("Error hint:", error.hint)
      }
      
      toast({
        title: "Error",
        description: error?.message || "Failed to add bills to ledger. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPendingBills()
  }, [fetchPendingBills])

  useEffect(() => {
    // When switching to ledger tab, refresh pending bills
    if (activeTab === "ledger") {
      fetchPendingBills()
    }
  }, [activeTab, fetchPendingBills])

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">White Way pvt ltd</h1>
            <p className="text-muted-foreground">Managing ledger and bills for companies</p>
          </div>
          <Link href="/setup">
            <Button variant="outline" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Database Setup
            </Button>
          </Link>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
            <TabsTrigger value="ledger" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Ledger Management
              {pendingBills.length > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {pendingBills.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="bills" className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              Bill Management
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ledger" className="space-y-6">
            {/* Pending Bills Notification */}
            {pendingBills.length > 0 && (
              <Card className="border-yellow-200 bg-yellow-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-yellow-800">
                    <AlertCircle className="h-5 w-5" />
                    Pending Bills
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <p className="text-yellow-700">
                      You have {pendingBills.length} bill(s) that haven't been added to the ledger yet.
                    </p>
                    
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {pendingBills.slice(0, 3).map((bill) => (
                        <div key={bill.id} className="flex justify-between items-center text-sm">
                          <span className="font-medium">Bill {bill.bill_no}</span>
                          <span className="text-muted-foreground">{bill.company_name}</span>
                          <span className="font-medium">Rs {bill.total_amount.toFixed(2)}</span>
                        </div>
                      ))}
                      {pendingBills.length > 3 && (
                        <div className="text-sm text-muted-foreground text-center">
                          ... and {pendingBills.length - 3} more
                        </div>
                      )}
                    </div>

                    <Button 
                      onClick={addBillsToLedger}
                      disabled={loading}
                      className="w-full flex items-center gap-2"
                    >
                      <CheckCircle className="h-4 w-4" />
                      {loading ? "Adding to Ledger..." : `Add ${pendingBills.length} Bill(s) to Ledger`}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Company Selection
                  <AddCompanyDialog />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CompanySelector />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bills" className="space-y-6">
            <BillManager />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
