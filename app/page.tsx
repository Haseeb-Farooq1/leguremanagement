"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { useAuth } from "@/hooks/use-auth"
import { CompanySelector } from "@/components/company-selector"
import { AddCompanyDialog } from "@/components/add-company-dialog"
import { BillManager } from "@/components/bill-manager"
import { AdvanceManager } from "@/components/advance-manager"
import { ServiceChargesManager } from "@/components/service-charges-manager"
import { ClientsSummaryReport } from "@/components/clients-summary-report"
import { JobExpenseManager } from "@/components/job-expense-manager"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FileText, Receipt, CheckCircle, AlertCircle, LogOut, User, DollarSign, Settings, Users, Eye, X, TrendingUp, RefreshCw } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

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

interface PendingBill {
  id: string
  bill_no: string
  company_id: string
  company_name: string
  total_amount: number
  balance_amount: number
  date: string
  description: string | null
  status: string
  action_type: 'new' | 'updated'
  your_ref: string | null
  city: string
}

interface PendingAdvance {
  id: string
  company_id: string
  company_name: string
  amount: number
  date: string
  description: string | null
  status: string
  action_type: 'new' | 'updated'
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState("bills")
  const [pendingBills, setPendingBills] = useState<PendingBill[]>([])
  const [reviewBills, setReviewBills] = useState<PendingBill[]>([])
  const [pendingAdvances, setPendingAdvances] = useState<PendingAdvance[]>([])
  const [reviewAdvances, setReviewAdvances] = useState<PendingAdvance[]>([])
  const [loading, setLoading] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [viewingAdvance, setViewingAdvance] = useState<PendingAdvance | null>(null)
  const [viewingBill, setViewingBill] = useState<PendingBill | null>(null)
  const [jobExpensesMap, setJobExpensesMap] = useState<Map<string, number>>(new Map()) // bill_no+city -> expenses
  const { toast } = useToast()
  const { user, loading: authLoading, logout } = useAuth()
  const router = useRouter()
  const supabase = createClient()

  // Check if user is admin based on email
  const isAdmin = user && (user.email === "haseebf793@gmail.com" || user.email === "whitewayint@hotmail.com")
  
  // Job expense users should be redirected to job-expenses page
  const jobExpenseUsers = ["user2@whiteway.com", "userkar@whiteway.com", "userlah@whiteway.com"]
  
  useEffect(() => {
    if (!authLoading && user && jobExpenseUsers.includes(user.email || "")) {
      router.push("/job-expenses")
    }
  }, [user, authLoading, router])

  const fetchPendingBills = useCallback(async () => {
    try {
      console.log("Fetching pending bills...")
      
      // Fetch bills that haven't been added to ledger yet (draft status)
      const { data: billsData, error: billsError } = await supabase
        .from("bills")
        .select(`
          id,
          bill_no,
          company_id,
          city,
          total_amount,
          balance_amount,
          date,
          description,
          status,
          your_ref,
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
        try {
          const { data: existingTransaction, error: transactionError } = await supabase
            .from("transactions")
            .select("id")
            .eq("company_id", bill.company_id)
            .ilike("description", `%Bill ${bill.bill_no} (${bill.city})%`)
            .limit(1)

          // If no transaction found OR error checking transaction, treat as pending
          if (transactionError || !existingTransaction || existingTransaction.length === 0) {
            if (transactionError) {
              console.error("Error checking transaction for bill", bill.bill_no, "- treating as pending:", transactionError)
            }
            
            pendingBillsList.push({
              id: bill.id,
              bill_no: bill.bill_no,
              company_id: bill.company_id,
              company_name: (bill.company as any)?.name || '- (No Company)',
              total_amount: bill.total_amount,
              balance_amount: bill.balance_amount,
              date: bill.date,
              description: bill.description,
              status: bill.status,
              action_type: 'new',
              your_ref: bill.your_ref,
              city: bill.city
            })
          }
        } catch (err) {
          console.error("Error processing bill:", err)
          // Still add the bill even if there's an error
          pendingBillsList.push({
            id: bill.id,
            bill_no: bill.bill_no,
            company_id: bill.company_id,
            company_name: (bill.company as any)?.name || '- (No Company)',
            total_amount: bill.total_amount,
            balance_amount: bill.balance_amount,
            date: bill.date,
            description: bill.description,
            status: bill.status,
            action_type: 'new',
            your_ref: bill.your_ref,
            city: bill.city
          })
        }
      }

      console.log("Pending bills list:", pendingBillsList)
      setPendingBills(pendingBillsList)

    } catch (error: any) {
      console.error("Error fetching pending bills:", error)
    }
  }, [supabase])

  const fetchReviewBills = useCallback(async () => {
    try {
      console.log("Fetching bills pending review...")
      
      // Fetch bills that are pending review
      const { data: billsData, error: billsError } = await supabase
        .from("bills")
        .select(`
          id,
          bill_no,
          company_id,
          city,
          total_amount,
          balance_amount,
          date,
          description,
          status,
          your_ref,
          company:companies(name)
        `)
        .eq("status", "pending_review")

      if (billsError) {
        console.error("Error fetching review bills:", billsError)
        throw billsError
      }

      console.log("Found review bills:", billsData)

      const reviewBillsList: PendingBill[] = []
      
      for (const bill of billsData || []) {
        try {
          // Check if this bill already has a transaction (updated bill)
          const { data: existingTransaction, error: transactionError } = await supabase
            .from("transactions")
            .select("id")
            .eq("company_id", bill.company_id)
            .ilike("description", `%Bill ${bill.bill_no} (${bill.city})%`)
            .limit(1)

          if (transactionError) {
            console.error("Error checking transaction:", transactionError)
            continue
          }

          const actionType = existingTransaction && existingTransaction.length > 0 ? 'updated' : 'new'

          reviewBillsList.push({
            id: bill.id,
            bill_no: bill.bill_no,
            company_id: bill.company_id,
            company_name: (bill.company as any)?.name || '- (No Company)',
            total_amount: bill.total_amount,
            balance_amount: bill.balance_amount,
            date: bill.date,
            description: bill.description,
            status: bill.status,
            action_type: actionType,
            your_ref: bill.your_ref,
            city: bill.city
          })
        } catch (err) {
          console.error("Error processing review bill:", err)
          continue
        }
      }

      setReviewBills(reviewBillsList)
      console.log("Review bills state updated:", reviewBillsList)

    } catch (error) {
      console.error("Error fetching review bills:", error)
      toast({
        title: "Error",
        description: "Failed to fetch bills pending review",
        variant: "destructive",
      })
    }
  }, [supabase])

  const fetchPendingAdvances = useCallback(async () => {
    try {
      console.log("Fetching pending advances...")
      
      // Fetch advances that haven't been added to ledger yet (draft status)
      const { data: advancesData, error: advancesError } = await supabase
        .from("advances")
        .select(`
          id,
          company_id,
          amount,
          date,
          description,
          status,
          company:companies(id, name, location)
        `)
        .eq("status", "draft")
        .order("created_at", { ascending: false })

      if (advancesError) {
        console.error("Error fetching pending advances:", advancesError)
        toast({
          title: "Error",
          description: "Failed to fetch pending advances",
          variant: "destructive",
        })
        return
      }

      const pendingAdvancesList: PendingAdvance[] = []

      for (const advance of advancesData || []) {
        pendingAdvancesList.push({
          id: advance.id,
          company_id: advance.company_id,
          company_name: (advance.company as any).name,
          amount: advance.amount,
          date: advance.date,
          description: advance.description,
          status: advance.status,
          action_type: 'new'
        })
      }

      setPendingAdvances(pendingAdvancesList)
      console.log("Pending advances state updated:", pendingAdvancesList)

    } catch (error) {
      console.error("Error fetching pending advances:", error)
      toast({
        title: "Error",
        description: "Failed to fetch pending advances",
        variant: "destructive",
      })
    }
  }, [supabase])

  const fetchReviewAdvances = useCallback(async () => {
    try {
      console.log("Fetching review advances...")
      
      // Fetch advances that are pending review
      const { data: advancesData, error: advancesError } = await supabase
        .from("advances")
        .select(`
          id,
          company_id,
          amount,
          date,
          description,
          status,
          company:companies(id, name, location)
        `)
        .eq("status", "pending_review")
        .order("updated_at", { ascending: false })

      if (advancesError) {
        console.error("Error fetching review advances:", advancesError)
        toast({
          title: "Error",
          description: "Failed to fetch advances pending review",
          variant: "destructive",
        })
        return
      }

      const reviewAdvancesList: PendingAdvance[] = []

      for (const advance of advancesData || []) {
        // Check if this advance already exists in transactions (updated) or is new
        const { data: existingTransaction } = await supabase
          .from("transactions")
          .select("id")
          .eq("company_id", advance.company_id)
          .ilike("description", `%Advance Payment%`)

        const actionType = existingTransaction && existingTransaction.length > 0 ? 'updated' : 'new'

        reviewAdvancesList.push({
          id: advance.id,
          company_id: advance.company_id,
          company_name: (advance.company as any).name,
          amount: advance.amount,
          date: advance.date,
          description: advance.description,
          status: advance.status,
          action_type: actionType
        })
      }

      setReviewAdvances(reviewAdvancesList)
      console.log("Review advances state updated:", reviewAdvancesList)

    } catch (error) {
      console.error("Error fetching review advances:", error)
      toast({
        title: "Error",
        description: "Failed to fetch advances pending review",
        variant: "destructive",
      })
    }
  }, [supabase])

  const fetchJobExpenses = useCallback(async () => {
    try {
      const { data: jobExpenses } = await supabase
        .from("job_expenses")
        .select("bill_number, city, total_expenses")

      const expensesMap = new Map<string, number>()
      if (jobExpenses) {
        jobExpenses.forEach(expense => {
          // Normalize city name to match bill city format
          const normalizedCity = normalizeCityCode(expense.city)
          const key = `${expense.bill_number}-${normalizedCity}`
          expensesMap.set(key, expense.total_expenses)
        })
      }
      setJobExpensesMap(expensesMap)
    } catch (error) {
      console.error("Error fetching job expenses:", error)
    }
  }, [supabase])

  const addBillsToLedger = async () => {
    // Filter bills to only include those with job expenses
    const billsWithExpenses = pendingBills.filter(bill => {
      const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
      const jobExpense = jobExpensesMap.get(expenseKey) || 0
      return jobExpense > 0
    })

    if (billsWithExpenses.length === 0) {
      toast({
        title: "No Bills to Add",
        description: "No bills with job expenses are available to add to the ledger.",
      })
      return
    }

    try {
      setLoading(true)
      console.log("Starting to add bills to ledger. Bills with expenses:", billsWithExpenses)

      for (const bill of billsWithExpenses) {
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
          description: `Bill ${bill.bill_no} (${bill.city}) - ${bill.description || 'Invoice charges'}`,
          receipt_amount: bill.total_amount,
          payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
          your_ref: bill.your_ref || null,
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

      // Update state directly
      const approvedBillIds = new Set(billsWithExpenses.map(b => b.id))
      setPendingBills(prev => prev.filter(b => !approvedBillIds.has(b.id)))

      toast({
        title: "Success",
        description: `${billsWithExpenses.length} bill(s) with job expenses added to ledger successfully!`,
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

  const approveReviewBills = async (actionType?: 'new' | 'updated') => {
    const billsToApprove = actionType 
      ? reviewBills.filter(b => b.action_type === actionType)
      : reviewBills
    
    if (billsToApprove.length === 0) {
      toast({
        title: "No Bills to Review",
        description: "No bills are pending review.",
      })
      return
    }

    try {
      setLoading(true)
      console.log(`Starting to approve ${actionType || 'all'} review bills. Bills:`, billsToApprove)

      for (const bill of billsToApprove) {
        // Only approve if it has job expenses
        const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
        const jobExpense = jobExpensesMap.get(expenseKey) || 0
        if (jobExpense > 0) {
          await approveSingleReviewBill(bill)
        }
      }

      // Update state directly
      const approvedBillIds = new Set(
        billsToApprove
          .filter(bill => {
            const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
            const jobExpense = jobExpensesMap.get(expenseKey) || 0
            return jobExpense > 0
          })
          .map(b => b.id)
      )
      setReviewBills(prev => prev.filter(b => !approvedBillIds.has(b.id)))

      const approvedCount = approvedBillIds.size

      toast({
        title: "Success",
        description: `${approvedCount} bill(s) approved and added to ledger successfully!`,
      })

    } catch (error: any) {
      console.error("Error approving review bills:", error)
      
      toast({
        title: "Error",
        description: error?.message || "Failed to approve bills. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const approveSingleReviewBill = async (bill: any) => {
    console.log("Processing review bill:", bill)
    
    if (bill.action_type === 'updated') {
      // Update existing transaction
      const { data: existingTransaction, error: findError } = await supabase
        .from("transactions")
        .select("*")
        .eq("company_id", bill.company_id)
        .ilike("description", `%Bill ${bill.bill_no} (${bill.city})%`)
        .single()

      if (findError) {
        console.error("Error finding existing transaction:", findError)
        throw findError
      }

      const { error: updateError } = await supabase
        .from("transactions")
        .update({
          transaction_date: bill.date,
          description: `Bill ${bill.bill_no} (${bill.city}) - ${bill.description || 'Invoice charges'}`,
          receipt_amount: bill.total_amount,
          payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
          your_ref: bill.your_ref || null,
        })
        .eq("id", existingTransaction.id)

      if (updateError) {
        console.error("Error updating transaction:", updateError)
        throw updateError
      }

      console.log("Successfully updated transaction for bill:", bill.bill_no)
    } else {
      // Create new transaction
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

      const transactionData = {
        company_id: bill.company_id,
        serial_number: nextSerial,
        transaction_date: bill.date,
        description: `Bill ${bill.bill_no} (${bill.city}) - ${bill.description || 'Invoice charges'}`,
        receipt_amount: bill.total_amount,
        payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
        your_ref: bill.your_ref || null,
      }

      const { error: insertError } = await supabase
        .from("transactions")
        .insert(transactionData)

      if (insertError) {
        console.error("Error inserting transaction:", insertError)
        throw insertError
      }

      console.log("Successfully created transaction for bill:", bill.bill_no)
    }

    // Update bill status to 'sent' since it's now approved and in the ledger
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

  const approveSpecificReviewBill = async (billId: string) => {
    const bill = reviewBills.find(b => b.id === billId)
    if (!bill) return

    try {
      setLoading(true)
      await approveSingleReviewBill(bill)
      
      // Update state directly instead of refetching
      setReviewBills(prev => prev.filter(b => b.id !== billId))

      toast({
        title: "Success",
        description: `Bill ${bill.bill_no} approved and added to ledger!`,
      })
    } catch (error: any) {
      console.error("Error approving bill:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to approve bill. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const approveSpecificPendingBill = async (billId: string) => {
    const bill = pendingBills.find(b => b.id === billId)
    if (!bill) return

    try {
      setLoading(true)
      console.log("Processing pending bill:", bill)
      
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
        description: `Bill ${bill.bill_no} (${bill.city}) - ${bill.description || 'Invoice charges'}`,
        receipt_amount: bill.total_amount,
        payment_amount: bill.balance_amount > 0 ? bill.total_amount - bill.balance_amount : 0,
        your_ref: bill.your_ref || null,
      }

      // Try to insert transaction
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
      
      // Update state directly instead of refetching
      setPendingBills(prev => prev.filter(b => b.id !== billId))

      toast({
        title: "Success",
        description: `Bill ${bill.bill_no} added to ledger successfully!`,
      })
    } catch (error: any) {
      console.error("Error approving pending bill:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to add bill to ledger. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const approveSpecificReviewAdvance = async (advanceId: string) => {
    const advance = reviewAdvances.find(a => a.id === advanceId)
    if (!advance) return

    try {
      setLoading(true)
      console.log("Processing review advance:", advance)
      
      if (advance.action_type === 'updated') {
        // Update existing transaction
        const { data: existingTransaction, error: findError } = await supabase
          .from("transactions")
          .select("*")
          .eq("company_id", advance.company_id)
          .ilike("description", `%Advance Payment%`)
          .single()

        if (findError) {
          console.error("Error finding existing transaction:", findError)
          throw findError
        }

        const { error: updateError } = await supabase
          .from("transactions")
          .update({
            transaction_date: advance.date,
            description: `Advance Payment - ${advance.description || 'Advance payment received'}`,
            receipt_amount: 0,
            payment_amount: advance.amount,
          })
          .eq("id", existingTransaction.id)

        if (updateError) {
          console.error("Error updating transaction:", updateError)
          throw updateError
        }
      } else {
        // Create new transaction
        const { data: lastTransaction, error: serialError } = await supabase
          .from("transactions")
          .select("serial_number")
          .eq("company_id", advance.company_id)
          .order("serial_number", { ascending: false })
          .limit(1)

        if (serialError) {
          console.error("Error getting serial number:", serialError)
          throw serialError
        }

        const nextSerial = lastTransaction && lastTransaction.length > 0 
          ? lastTransaction[0].serial_number + 1 
          : 1

        const transactionData = {
          company_id: advance.company_id,
          serial_number: nextSerial,
          transaction_date: advance.date,
          description: `Advance Payment - ${advance.description || 'Advance payment received'}`,
          receipt_amount: 0,
          payment_amount: advance.amount,
        }

        const { error: insertError } = await supabase
          .from("transactions")
          .insert(transactionData)

        if (insertError) {
          console.error("Error inserting transaction:", insertError)
          throw insertError
        }
      }

      // Update advance status to 'sent'
      const { error: updateError } = await supabase
        .from("advances")
        .update({ status: "sent" })
        .eq("id", advance.id)

      if (updateError) {
        console.error("Error updating advance status:", updateError)
        throw updateError
      }

      await fetchReviewAdvances()
      await fetchPendingAdvances()

      toast({
        title: "Success",
        description: `Advance approved and added to ledger!`,
      })
    } catch (error: any) {
      console.error("Error approving advance:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to approve advance. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const approveSpecificPendingAdvance = async (advanceId: string) => {
    const advance = pendingAdvances.find(a => a.id === advanceId)
    if (!advance) return

    try {
      setLoading(true)
      console.log("Processing pending advance:", advance)
      
      // Get the next serial number for this company
      const { data: lastTransaction, error: serialError } = await supabase
        .from("transactions")
        .select("serial_number")
        .eq("company_id", advance.company_id)
        .order("serial_number", { ascending: false })
        .limit(1)

      if (serialError) {
        console.error("Error getting serial number:", serialError)
        throw serialError
      }

      const nextSerial = lastTransaction && lastTransaction.length > 0 
        ? lastTransaction[0].serial_number + 1 
        : 1

      // Add advance as a transaction to the ledger
      const transactionData = {
        company_id: advance.company_id,
        serial_number: nextSerial,
        transaction_date: advance.date,
        description: `Advance Payment - ${advance.description || 'Advance payment received'}`,
        receipt_amount: 0,
        payment_amount: advance.amount,
      }

      const { error: insertError } = await supabase
        .from("transactions")
        .insert(transactionData)

      if (insertError) {
        console.error("Error inserting transaction:", insertError)
        throw insertError
      }

      // Update advance status to 'sent'
      const { error: updateError } = await supabase
        .from("advances")
        .update({ status: "sent" })
        .eq("id", advance.id)

      if (updateError) {
        console.error("Error updating advance status:", updateError)
        throw updateError
      }
      
      await fetchPendingAdvances()

      toast({
        title: "Success",
        description: `Advance added to ledger successfully!`,
      })
    } catch (error: any) {
      console.error("Error approving pending advance:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to add advance to ledger. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const addAdvancesToLedger = async () => {
    if (pendingAdvances.length === 0) {
      toast({
        title: "No Advances to Add",
        description: "All advances have been added to the ledger.",
      })
      return
    }

    try {
      setLoading(true)
      console.log("Starting to add advances to ledger. Pending advances:", pendingAdvances)

      for (const advance of pendingAdvances) {
        console.log("Processing advance:", advance)
        
        // Get the next serial number for this company
        const { data: lastTransaction, error: serialError } = await supabase
          .from("transactions")
          .select("serial_number")
          .eq("company_id", advance.company_id)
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

        // Add advance as a transaction to the ledger
        const transactionData = {
          company_id: advance.company_id,
          serial_number: nextSerial,
          transaction_date: advance.date,
          description: `Advance Payment - ${advance.description || 'Advance payment received'}`,
          receipt_amount: 0, // Advances are payments received, so no receipt
          payment_amount: advance.amount, // This is a payment from client
        }

        const { error: insertError } = await supabase
          .from("transactions")
          .insert(transactionData)

        if (insertError) {
          console.error("Error inserting transaction:", insertError)
          throw insertError
        }

        console.log("Successfully inserted transaction for advance ID:", advance.id)

        // Update advance status to 'sent' since it's now in the ledger
        const { error: updateError } = await supabase
          .from("advances")
          .update({ status: "sent" })
          .eq("id", advance.id)

        if (updateError) {
          console.error("Error updating advance status:", updateError)
          throw updateError
        }

        console.log("Successfully updated advance status for ID:", advance.id)
      }

      await fetchPendingAdvances()

      toast({
        title: "Success",
        description: `${pendingAdvances.length} advance(s) added to ledger successfully!`,
      })

    } catch (error: any) {
      console.error("Error adding advances to ledger:", error)
      
      toast({
        title: "Error",
        description: error?.message || "Failed to add advances to ledger. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const approveReviewAdvances = async () => {
    if (reviewAdvances.length === 0) {
      toast({
        title: "No Advances to Review",
        description: "No advances are pending review.",
      })
      return
    }

    try {
      setLoading(true)
      console.log("Starting to approve review advances. Advances:", reviewAdvances)

      for (const advance of reviewAdvances) {
        console.log("Processing review advance:", advance)
        
        if (advance.action_type === 'updated') {
          // Update existing transaction
          const { data: existingTransaction, error: findError } = await supabase
            .from("transactions")
            .select("*")
            .eq("company_id", advance.company_id)
            .ilike("description", `%Advance Payment%`)
            .single()

          if (findError) {
            console.error("Error finding existing transaction:", findError)
            throw findError
          }

          const { error: updateError } = await supabase
            .from("transactions")
            .update({
              transaction_date: advance.date,
              description: `Advance Payment - ${advance.description || 'Advance payment received'}`,
              receipt_amount: 0,
              payment_amount: advance.amount,
            })
            .eq("id", existingTransaction.id)

          if (updateError) {
            console.error("Error updating transaction:", updateError)
            throw updateError
          }

          console.log("Successfully updated transaction for advance ID:", advance.id)
        } else {
          // Create new transaction
          const { data: lastTransaction, error: serialError } = await supabase
            .from("transactions")
            .select("serial_number")
            .eq("company_id", advance.company_id)
            .order("serial_number", { ascending: false })
            .limit(1)

          if (serialError) {
            console.error("Error getting serial number:", serialError)
            throw serialError
          }

          const nextSerial = lastTransaction && lastTransaction.length > 0 
            ? lastTransaction[0].serial_number + 1 
            : 1

          const transactionData = {
            company_id: advance.company_id,
            serial_number: nextSerial,
            transaction_date: advance.date,
            description: `Advance Payment - ${advance.description || 'Advance payment received'}`,
            receipt_amount: 0,
            payment_amount: advance.amount,
          }

          const { error: insertError } = await supabase
            .from("transactions")
            .insert(transactionData)

          if (insertError) {
            console.error("Error inserting transaction:", insertError)
            throw insertError
          }

          console.log("Successfully created transaction for advance ID:", advance.id)
        }

        // Update advance status to 'sent' since it's now approved and in the ledger
        const { error: updateError } = await supabase
          .from("advances")
          .update({ status: "sent" })
          .eq("id", advance.id)

        if (updateError) {
          console.error("Error updating advance status:", updateError)
          throw updateError
        }

        console.log("Successfully updated advance status for ID:", advance.id)
      }

      await fetchReviewAdvances()
      await fetchPendingAdvances()

      toast({
        title: "Success",
        description: `${reviewAdvances.length} advance(s) approved and added to ledger successfully!`,
      })

    } catch (error: any) {
      console.error("Error approving review advances:", error)
      
      toast({
        title: "Error",
        description: error?.message || "Failed to approve advances. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
      toast({
        title: "Logged out successfully",
        description: "See you next time!",
      })
      router.push("/login")
    } catch (error) {
      console.error("Logout error:", error)
      toast({
        title: "Logout failed",
        description: "Please try again.",
        variant: "destructive",
      })
    }
  }

  // Individual discard functions
  const discardSpecificAdvance = async (advanceId: string) => {
    try {
      setLoading(true)
      console.log("Discarding specific advance:", advanceId)

      // Update advance status to 'deleted' to remove it from pending
      const { error: updateError } = await supabase
        .from("advances")
        .update({ status: "deleted" })
        .eq("id", advanceId)

      if (updateError) {
        console.error("Error updating advance status:", updateError)
        throw updateError
      }

      console.log("Successfully discarded advance ID:", advanceId)

      await fetchPendingAdvances()

      toast({
        title: "Success",
        description: "Advance discarded successfully",
      })
    } catch (error: any) {
      console.error("Error discarding advance:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to discard advance. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const discardSpecificBill = async (billId: string) => {
    try {
      setLoading(true)
      console.log("Discarding specific bill:", billId)

      // Update bill status to 'deleted' to remove it from pending
      const { error: updateError } = await supabase
        .from("bills")
        .update({ status: "deleted" })
        .eq("id", billId)

      if (updateError) {
        console.error("Error updating bill status:", updateError)
        throw updateError
      }

      console.log("Successfully discarded bill ID:", billId)

      await fetchPendingBills()

      toast({
        title: "Success",
        description: "Bill discarded successfully",
      })
    } catch (error: any) {
      console.error("Error discarding bill:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to discard bill. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Batch discard functions
  const discardReviewBills = async () => {
    try {
      setLoading(true)
      console.log("Discarding all review bills")

      // Update all review bills status to 'deleted'
      const { error: updateError } = await supabase
        .from("bills")
        .update({ status: "deleted" })
        .eq("status", "pending_review")

      if (updateError) {
        console.error("Error discarding review bills:", updateError)
        throw updateError
      }

      await fetchReviewBills()

      toast({
        title: "Success",
        description: "All review bills discarded successfully",
      })
    } catch (error: any) {
      console.error("Error discarding review bills:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to discard review bills. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const discardPendingBills = async () => {
    try {
      setLoading(true)
      console.log("Discarding all pending bills")

      // Update all pending bills status to 'deleted'
      const { error: updateError } = await supabase
        .from("bills")
        .update({ status: "deleted" })
        .eq("status", "draft")

      if (updateError) {
        console.error("Error discarding pending bills:", updateError)
        throw updateError
      }

      await fetchPendingBills()

      toast({
        title: "Success",
        description: "All pending bills discarded successfully",
      })
    } catch (error: any) {
      console.error("Error discarding pending bills:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to discard pending bills. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const discardReviewAdvances = async () => {
    try {
      setLoading(true)
      console.log("Discarding all review advances")

      // Update all review advances status to 'deleted'
      const { error: updateError } = await supabase
        .from("advances")
        .update({ status: "deleted" })
        .eq("status", "pending_review")

      if (updateError) {
        console.error("Error discarding review advances:", updateError)
        throw updateError
      }

      await fetchReviewAdvances()

      toast({
        title: "Success",
        description: "All review advances discarded successfully",
      })
    } catch (error: any) {
      console.error("Error discarding review advances:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to discard review advances. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const discardPendingAdvances = async () => {
    try {
      setLoading(true)
      console.log("Discarding all pending advances")

      // Update all pending advances status to 'deleted'
      const { error: updateError } = await supabase
        .from("advances")
        .update({ status: "deleted" })
        .eq("status", "draft")

      if (updateError) {
        console.error("Error discarding pending advances:", updateError)
        throw updateError
      }

      await fetchPendingAdvances()

      toast({
        title: "Success",
        description: "All pending advances discarded successfully",
      })
    } catch (error: any) {
      console.error("Error discarding pending advances:", error)
      toast({
        title: "Error",
        description: error?.message || "Failed to discard pending advances. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Authentication check - must be first useEffect to maintain hook order
  useEffect(() => {
    if (!authLoading && !authChecked) {
      setAuthChecked(true)
      if (!user) {
        router.replace("/login")
        return
      }
      // Set default tab based on admin status
      if (isAdmin) {
        setActiveTab("ledger")
      }
    }
  }, [user, authLoading, router, authChecked, isAdmin])

  useEffect(() => {
    // Only fetch for admin users
    if (isAdmin) {
      fetchPendingBills()
      fetchReviewBills()
      fetchPendingAdvances()
      fetchReviewAdvances()
      fetchJobExpenses()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin])

  useEffect(() => {

    // Set up real-time subscription for bills table (only for admin)
    if (isAdmin) {
      const billsSubscription = supabase
        .channel('bills-changes')
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
            schema: 'public',
            table: 'bills'
          },
          (payload) => {
            console.log('Bills table change detected:', payload)
            // Show a toast notification about the update
            toast({
              title: "Bill Activity",
              description: "A bill has been created or updated",
              duration: 3000,
            })
            // Refetch pending bills when any change occurs
            setTimeout(() => {
              fetchPendingBills()
              fetchReviewBills()
              fetchJobExpenses()
            }, 500) // Small delay to ensure data is committed
          }
        )
        .subscribe()

      const advancesSubscription = supabase
        .channel('advances-changes')
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
            schema: 'public',
            table: 'advances'
          },
          (payload) => {
            console.log('Advances table change detected:', payload)
            // Show a toast notification about the update
            toast({
              title: "Advance Activity",
              description: "An advance payment has been created or updated",
              duration: 3000,
            })
            // Refetch pending advances when any change occurs
            setTimeout(() => {
              fetchPendingAdvances()
              fetchReviewAdvances()
            }, 500) // Small delay to ensure data is committed
          }
        )
        .subscribe()

      // Cleanup subscription on unmount
      return () => {
        supabase.removeChannel(billsSubscription)
        supabase.removeChannel(advancesSubscription)
      }
    }
  }, [fetchPendingBills, fetchReviewBills, fetchPendingAdvances, fetchReviewAdvances, supabase, toast, isAdmin])

  useEffect(() => {
    // When switching to ledger tab, refresh pending bills (only for admin)
    if (activeTab === "ledger" && isAdmin) {
      fetchPendingBills()
      fetchReviewBills()
      fetchPendingAdvances()
      fetchReviewAdvances()
      fetchJobExpenses()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isAdmin])

  // Show loading spinner while checking auth
  if (authLoading || !authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // Don't render anything if not authenticated
  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Professional Header with Gradient */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shadow-lg">
        <div className="container mx-auto px-6 py-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <div className="h-14 w-14 rounded-xl bg-white flex items-center justify-center shadow-lg p-2">
                <img src="/logo.png" alt="White Way Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white mb-1">White Way</h1>
                <p className="text-blue-100">Professional Clearing & Logistics Management</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-lg">
                <User className="h-4 w-4 text-white" />
                <span className="text-white font-medium">{user.name}</span>
                <Badge className="bg-white/20 text-white border-white/30">{user.role}</Badge>
              </div>
              <Button variant="secondary" className="bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/20" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="container mx-auto px-6 py-8">

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className={`grid w-full ${isAdmin ? 'grid-cols-7' : 'grid-cols-5'} bg-white shadow-md rounded-xl p-1.5`}>
            {isAdmin && (
              <TabsTrigger value="ledger" className="flex items-center gap-1 px-2">
                <FileText className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">Ledger</span>
                {(pendingBills.length > 0 || reviewBills.length > 0 || pendingAdvances.length > 0 || reviewAdvances.length > 0) && (
                  <div className="flex gap-0.5 flex-shrink-0">
                    {/* Blue badge for updated bills/advances */}
                    {(reviewBills.filter(bill => bill.action_type === 'updated').length > 0 || reviewAdvances.filter(adv => adv.action_type === 'updated').length > 0) && (
                      <Badge variant="default" className="bg-blue-600 h-4 min-w-[18px] px-1 text-[10px] leading-none py-0.5">
                        {reviewBills.filter(bill => bill.action_type === 'updated').length + reviewAdvances.filter(adv => adv.action_type === 'updated').length}
                      </Badge>
                    )}
                    {/* Yellow badge for new bills/advances */}
                    {(pendingBills.length > 0 || reviewBills.length > 0 || pendingAdvances.length > 0 || reviewAdvances.filter(adv => adv.action_type === 'new').length > 0) && (
                      <Badge variant="destructive" className="bg-yellow-600 h-4 min-w-[18px] px-1 text-[10px] leading-none py-0.5">
                        {pendingBills.length + reviewBills.length + pendingAdvances.length + reviewAdvances.filter(adv => adv.action_type === 'new').length}
                      </Badge>
                    )}
                  </div>
                )}
              </TabsTrigger>
            )}
            <TabsTrigger value="bills" className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              Bill Management
            </TabsTrigger>
            <TabsTrigger value="advances" className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Advance Payments
            </TabsTrigger>
            <TabsTrigger value="service-charges" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Management
            </TabsTrigger>
            <TabsTrigger value="job-expenses" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Job Expenses
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="clients-summary" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Clients Summary
              </TabsTrigger>
            )}
            {isAdmin && (
              <Button 
                variant="ghost" 
                className="flex items-center gap-2 h-10 px-4 py-2 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                onClick={() => router.push("/analytics")}
              >
                <TrendingUp className="h-4 w-4" />
                Analytics
              </Button>
            )}
            {isAdmin && (
              <Button 
                variant="ghost" 
                className="flex items-center gap-2 h-10 px-4 py-2 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                onClick={() => router.push("/assets")}
              >
                <DollarSign className="h-4 w-4" />
                Total Assets
              </Button>
            )}
          </TabsList>

          {isAdmin && (
            <TabsContent value="ledger" className="space-y-6">
            {/* Refresh Button */}
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  fetchPendingBills()
                  fetchReviewBills()
                  fetchPendingAdvances()
                  fetchReviewAdvances()
                  fetchJobExpenses()
                  toast({
                    title: "Refreshed",
                    description: "Ledger data has been refreshed",
                  })
                }}
                className="flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            </div>

            {/* Updated Bills Section - Only bills that were edited */}
            {reviewBills.filter(bill => bill.action_type === 'updated').length > 0 && (
              <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 shadow-professional card-hover-effect">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-blue-800">
                    <CheckCircle className="h-5 w-5" />
                    Updated Bills Pending Review
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <p className="text-blue-700">
                      You have {reviewBills.filter(bill => bill.action_type === 'updated').length} updated bill(s) pending review before adding to the ledger.
                    </p>
                    
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {/* Column Headers */}
                      <div className="flex justify-between items-center gap-2 px-3 text-xs font-bold sticky top-0 bg-gradient-to-br from-blue-50 to-indigo-50 py-2">
                        <div className="flex-1"></div>
                        <div className="flex items-center gap-2">
                          <div className="text-center text-red-700" style={{width: '100px'}}>Bill Amount</div>
                          <div className="text-center text-orange-700" style={{width: '100px'}}>Job Expense</div>
                          <div className="text-center text-green-700" style={{width: '100px'}}>Difference</div>
                          <div style={{width: '52px'}}></div>
                        </div>
                      </div>
                      {reviewBills.filter(bill => bill.action_type === 'updated').map((bill) => {
                        const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                        const jobExpense = jobExpensesMap.get(expenseKey) || 0
                        const difference = bill.total_amount - jobExpense
                        const hasJobExpense = jobExpense > 0
                        
                        return (
                        <div key={bill.id} className="flex justify-between items-center text-sm bg-white p-3 rounded border">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Bill {bill.bill_no}</span>
                            <Badge variant="secondary" className="text-xs">
                              Updated
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingBill(bill)}
                              className="h-6 w-6 p-0"
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                            <span className="text-muted-foreground ml-2">{bill.company_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="bg-red-50 border-2 border-red-200 rounded px-2 py-1" style={{width: '100px'}}>
                              <div className="text-xs text-red-600 font-semibold text-center">Rs {bill.total_amount.toLocaleString()}</div>
                            </div>
                            {hasJobExpense ? (
                              <div className="bg-orange-50 border-2 border-orange-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-orange-600 font-semibold text-center">Rs {jobExpense.toLocaleString()}</div>
                              </div>
                            ) : (
                              <div className="bg-gray-50 border-2 border-gray-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-gray-500 text-center">No Job Exp</div>
                              </div>
                            )}
                            {hasJobExpense ? (
                              <div className={`${difference >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border-2 rounded px-2 py-1`} style={{width: '100px'}}>
                                <div className={`text-xs font-semibold text-center ${difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  Rs {Math.abs(difference).toLocaleString()}
                                </div>
                              </div>
                            ) : (
                              <div className="bg-gray-50 border-2 border-gray-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-gray-500 text-center">-</div>
                              </div>
                            )}
                            {hasJobExpense && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => approveSpecificReviewBill(bill.id)}
                                disabled={loading}
                                className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                                title="Approve this bill"
                              >
                                <CheckCircle className="h-3 w-3" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardSpecificBill(bill.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        )
                      })}
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        onClick={() => {
                          // Approve only updated bills with job expenses
                          const updatedBillsWithExpenses = reviewBills.filter(bill => {
                            if (bill.action_type !== 'updated') return false
                            const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                            const jobExpense = jobExpensesMap.get(expenseKey) || 0
                            return jobExpense > 0
                          })
                          if (updatedBillsWithExpenses.length === 0) return
                          approveReviewBills('updated')
                        }}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2"
                      >
                        <CheckCircle className="h-4 w-4" />
                        {loading ? "Approving..." : `Approve & Add ${reviewBills.filter(bill => {
                          if (bill.action_type !== 'updated') return false
                          const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                          const jobExpense = jobExpensesMap.get(expenseKey) || 0
                          return jobExpense > 0
                        }).length} Updated Bill(s) to Ledger`}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          // Discard only updated bills
                          const updatedBillIds = reviewBills.filter(bill => bill.action_type === 'updated').map(b => b.id)
                          if (updatedBillIds.length === 0) return
                          discardReviewBills()
                        }}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                      >
                        <X className="h-4 w-4" />
                        {loading ? "Discarding..." : `Discard ${reviewBills.filter(bill => bill.action_type === 'updated').length} Updated Bill(s)`}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* New Bills Section - Combines draft bills and new review bills */}
            {(pendingBills.length > 0 || reviewBills.filter(bill => bill.action_type === 'new').length > 0) && (
              <Card className="border-yellow-200 bg-gradient-to-br from-yellow-50 to-amber-50 shadow-professional card-hover-effect">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-yellow-800">
                    <AlertCircle className="h-5 w-5" />
                    New Bills
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <p className="text-yellow-700">
                      You have {pendingBills.length + reviewBills.length} new bill(s) that haven't been added to the ledger yet.
                    </p>
                    
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {/* Column Headers */}
                      <div className="flex justify-between items-center gap-2 px-3 text-xs font-bold sticky top-0 bg-gradient-to-br from-yellow-50 to-amber-50 py-2">
                        <div className="flex-1"></div>
                        <div className="flex items-center gap-2">
                          <div className="text-center text-red-700" style={{width: '100px'}}>Bill Amount</div>
                          <div className="text-center text-orange-700" style={{width: '100px'}}>Job Expense</div>
                          <div className="text-center text-green-700" style={{width: '100px'}}>Difference</div>
                          <div style={{width: '52px'}}></div>
                        </div>
                      </div>
                      {/* Show new bills from review section first */}
                      {reviewBills.filter(bill => bill.action_type === 'new').map((bill) => {
                        const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                        const jobExpense = jobExpensesMap.get(expenseKey) || 0
                        const difference = bill.total_amount - jobExpense
                        const hasJobExpense = jobExpense > 0
                        
                        return (
                        <div key={bill.id} className="flex justify-between items-center text-sm bg-white p-3 rounded border">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Bill {bill.bill_no}</span>
                            <Badge variant="outline" className="text-xs">
                              {bill.city}
                            </Badge>
                            <Badge variant="default" className="text-xs">
                              New
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingBill(bill)}
                              className="h-6 w-6 p-0"
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                            <span className="text-muted-foreground ml-2">{bill.company_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="bg-red-50 border-2 border-red-200 rounded px-2 py-1" style={{width: '100px'}}>
                              <div className="text-xs text-red-600 font-semibold text-center">Rs {bill.total_amount.toLocaleString()}</div>
                            </div>
                            {hasJobExpense ? (
                              <div className="bg-orange-50 border-2 border-orange-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-orange-600 font-semibold text-center">Rs {jobExpense.toLocaleString()}</div>
                              </div>
                            ) : (
                              <div className="bg-gray-50 border-2 border-gray-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-gray-500 text-center">No Job Exp</div>
                              </div>
                            )}
                            {hasJobExpense ? (
                              <div className={`${difference >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border-2 rounded px-2 py-1`} style={{width: '100px'}}>
                                <div className={`text-xs font-semibold text-center ${difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  Rs {Math.abs(difference).toLocaleString()}
                                </div>
                              </div>
                            ) : (
                              <div className="bg-gray-50 border-2 border-gray-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-gray-500 text-center">-</div>
                              </div>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => approveSpecificReviewBill(bill.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Add this bill to ledger"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardSpecificBill(bill.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        )
                      })}
                      {/* Then show draft bills */}
                      {pendingBills.map((bill) => {
                        const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                        const jobExpense = jobExpensesMap.get(expenseKey) || 0
                        const difference = bill.total_amount - jobExpense
                        const hasJobExpense = jobExpense > 0
                        
                        return (
                        <div key={bill.id} className="flex justify-between items-center text-sm bg-white p-3 rounded border">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Bill {bill.bill_no}</span>
                            <Badge variant="outline" className="text-xs">
                              {bill.city}
                            </Badge>
                            <Badge variant="default" className="text-xs">
                              New
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingBill(bill)}
                              className="h-6 w-6 p-0"
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                            <span className="text-muted-foreground ml-2">{bill.company_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="bg-red-50 border-2 border-red-200 rounded px-2 py-1" style={{width: '100px'}}>
                              <div className="text-xs text-red-600 font-semibold text-center">Rs {bill.total_amount.toLocaleString()}</div>
                            </div>
                            {hasJobExpense ? (
                              <div className="bg-orange-50 border-2 border-orange-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-orange-600 font-semibold text-center">Rs {jobExpense.toLocaleString()}</div>
                              </div>
                            ) : (
                              <div className="bg-gray-50 border-2 border-gray-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-gray-500 text-center">No Job Exp</div>
                              </div>
                            )}
                            {hasJobExpense ? (
                              <div className={`${difference >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border-2 rounded px-2 py-1`} style={{width: '100px'}}>
                                <div className={`text-xs font-semibold text-center ${difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  Rs {Math.abs(difference).toLocaleString()}
                                </div>
                              </div>
                            ) : (
                              <div className="bg-gray-50 border-2 border-gray-200 rounded px-2 py-1" style={{width: '100px'}}>
                                <div className="text-xs text-gray-500 text-center">-</div>
                              </div>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => approveSpecificPendingBill(bill.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Add this bill to ledger"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardSpecificBill(bill.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        )
                      })}
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        onClick={() => {
                          // Add only bills with job expenses
                          const newReviewBillsWithExpenses = reviewBills.filter(bill => {
                            if (bill.action_type !== 'new') return false
                            const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                            const jobExpense = jobExpensesMap.get(expenseKey) || 0
                            return jobExpense > 0
                          })
                          const pendingBillsWithExpenses = pendingBills.filter(bill => {
                            const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                            const jobExpense = jobExpensesMap.get(expenseKey) || 0
                            return jobExpense > 0
                          })
                          if (newReviewBillsWithExpenses.length > 0) {
                            approveReviewBills('new')
                          }
                          if (pendingBillsWithExpenses.length > 0) {
                            addBillsToLedger()
                          }
                        }}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2"
                      >
                        <CheckCircle className="h-4 w-4" />
                        {loading ? "Adding to Ledger..." : `Add ${(() => {
                          const newCount = reviewBills.filter(bill => {
                            if (bill.action_type !== 'new') return false
                            const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                            const jobExpense = jobExpensesMap.get(expenseKey) || 0
                            return jobExpense > 0
                          }).length
                          const pendingCount = pendingBills.filter(bill => {
                            const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
                            const jobExpense = jobExpensesMap.get(expenseKey) || 0
                            return jobExpense > 0
                          }).length
                          return newCount + pendingCount
                        })()} New Bill(s) to Ledger`}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          // Discard both pending bills and new review bills
                          const newReviewBills = reviewBills.filter(bill => bill.action_type === 'new')
                          if (newReviewBills.length > 0) {
                            discardReviewBills()
                          }
                          if (pendingBills.length > 0) {
                            discardPendingBills()
                          }
                        }}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                      >
                        <X className="h-4 w-4" />
                        {loading ? "Discarding..." : `Discard ${pendingBills.length + reviewBills.length} New Bill(s)`}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Review Advances Section - Only UPDATED advances */}
            {reviewAdvances.filter(adv => adv.action_type === 'updated').length > 0 && (
              <Card className="border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 shadow-professional card-hover-effect">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-green-800">
                    <CheckCircle className="h-5 w-5" />
                    Updated Advances Pending Review
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <p className="text-green-700">
                      You have {reviewAdvances.filter(adv => adv.action_type === 'updated').length} updated advance(s) pending review before adding to the ledger.
                    </p>
                    
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {reviewAdvances.filter(adv => adv.action_type === 'updated').map((advance) => (
                        <div key={advance.id} className="flex justify-between items-center text-sm bg-white p-2 rounded border">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Advance Payment</span>
                            <Badge variant="secondary" className="text-xs">
                              Updated
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingAdvance(advance)}
                              className="h-6 w-6 p-0"
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                          </div>
                          <span className="text-muted-foreground">{advance.company_name}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Rs {advance.amount.toFixed(2)}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => approveSpecificReviewAdvance(advance.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Approve this advance"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardSpecificAdvance(advance.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        onClick={approveReviewAdvances}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2"
                      >
                        <CheckCircle className="h-4 w-4" />
                        {loading ? "Approving..." : `Approve & Add ${reviewAdvances.filter(adv => adv.action_type === 'updated').length} Updated Advance(s) to Ledger`}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={discardReviewAdvances}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                      >
                        <X className="h-4 w-4" />
                        {loading ? "Discarding..." : `Discard ${reviewAdvances.filter(adv => adv.action_type === 'updated').length} Updated Advance(s)`}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* New Advances Section - Combines draft advances and new review advances */}
            {(pendingAdvances.length > 0 || reviewAdvances.filter(adv => adv.action_type === 'new').length > 0) && (
              <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-pink-50 shadow-professional card-hover-effect">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-purple-800">
                    <AlertCircle className="h-5 w-5" />
                    New Advances
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <p className="text-purple-700">
                      You have {pendingAdvances.length + reviewAdvances.filter(adv => adv.action_type === 'new').length} new advance(s) that haven't been added to the ledger yet.
                    </p>
                    
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {/* Show new advances from review section first */}
                      {reviewAdvances.filter(adv => adv.action_type === 'new').map((advance) => (
                        <div key={advance.id} className="flex justify-between items-center text-sm bg-white p-2 rounded border">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Advance Payment</span>
                            <Badge variant="default" className="text-xs">
                              New
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingAdvance(advance)}
                              className="h-6 w-6 p-0"
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                          </div>
                          <span className="text-muted-foreground">{advance.company_name}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Rs {advance.amount.toFixed(2)}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => approveSpecificReviewAdvance(advance.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Add this advance to ledger"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardSpecificAdvance(advance.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      {/* Then show draft advances */}
                      {pendingAdvances.map((advance) => (
                        <div key={advance.id} className="flex justify-between items-center text-sm bg-white p-2 rounded border">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Advance Payment</span>
                            <Badge variant="default" className="text-xs">
                              New
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingAdvance(advance)}
                              className="h-6 w-6 p-0"
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                          </div>
                          <span className="text-muted-foreground">{advance.company_name}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Rs {advance.amount.toFixed(2)}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => approveSpecificPendingAdvance(advance.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              title="Add this advance to ledger"
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => discardSpecificAdvance(advance.id)}
                              disabled={loading}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        onClick={() => {
                          // Add both pending advances and new review advances
                          const newReviewAdvances = reviewAdvances.filter(adv => adv.action_type === 'new')
                          if (newReviewAdvances.length > 0) {
                            approveReviewAdvances()
                          }
                          if (pendingAdvances.length > 0) {
                            addAdvancesToLedger()
                          }
                        }}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2"
                      >
                        <CheckCircle className="h-4 w-4" />
                        {loading ? "Adding to Ledger..." : `Add ${pendingAdvances.length + reviewAdvances.filter(adv => adv.action_type === 'new').length} New Advance(s) to Ledger`}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          // Discard both pending advances and new review advances
                          const newReviewAdvances = reviewAdvances.filter(adv => adv.action_type === 'new')
                          if (newReviewAdvances.length > 0) {
                            discardReviewAdvances()
                          }
                          if (pendingAdvances.length > 0) {
                            discardPendingAdvances()
                          }
                        }}
                        disabled={loading}
                        className="flex-1 flex items-center gap-2 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                      >
                        <X className="h-4 w-4" />
                        {loading ? "Discarding..." : `Discard ${pendingAdvances.length + reviewAdvances.filter(adv => adv.action_type === 'new').length} New Advance(s)`}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="bg-white shadow-elevated card-hover-effect">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Company Selection
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CompanySelector />
              </CardContent>
            </Card>
          </TabsContent>
          )}

          <TabsContent value="bills" className="space-y-6">
            <BillManager />
          </TabsContent>

          <TabsContent value="advances" className="space-y-6">
            <AdvanceManager />
          </TabsContent>

          <TabsContent value="service-charges" className="space-y-6">
            <ServiceChargesManager />
          </TabsContent>

          <TabsContent value="job-expenses" className="space-y-6">
            <JobExpenseManager />
          </TabsContent>

          {isAdmin && (
            <TabsContent value="clients-summary" className="space-y-6">
              <ClientsSummaryReport />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Advance Preview Dialog */}
      {viewingAdvance && (
        <Dialog open={!!viewingAdvance} onOpenChange={() => setViewingAdvance(null)}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Advance Payment Preview
              </DialogTitle>
              <DialogDescription>
                Review advance details before adding to ledger
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Advance Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Client</div>
                      <div className="font-medium">{viewingAdvance.company_name}</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Amount</div>
                      <div className="text-xl font-bold text-green-600">
                        Rs {viewingAdvance.amount.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-sm text-muted-foreground">Date</div>
                    <div className="font-medium">
                      {new Date(viewingAdvance.date).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric"
                      })}
                    </div>
                  </div>

                  {viewingAdvance.description && (
                    <div>
                      <div className="text-sm text-muted-foreground">Description</div>
                      <div className="font-medium">{viewingAdvance.description}</div>
                    </div>
                  )}

                  <div>
                    <div className="text-sm text-muted-foreground">Status</div>
                    <Badge variant="secondary">Pending Addition to Ledger</Badge>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button
                  onClick={async () => {
                    setViewingAdvance(null)
                    await discardSpecificAdvance(viewingAdvance.id)
                  }}
                  variant="outline"
                  disabled={loading}
                  className="flex-1 flex items-center gap-2 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                >
                  <X className="h-4 w-4" />
                  {loading ? "Discarding..." : "Discard"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Bill Preview Dialog */}
      {viewingBill && (
        <Dialog open={!!viewingBill} onOpenChange={() => setViewingBill(null)}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Bill Preview
              </DialogTitle>
              <DialogDescription>
                Review bill details before adding to ledger
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Bill Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Bill No.</div>
                      <div className="font-medium">{viewingBill.bill_no}</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Client</div>
                      <div className="font-medium">{viewingBill.company_name}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Date</div>
                      <div className="font-medium">
                        {new Date(viewingBill.date).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric"
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Total Amount</div>
                      <div className="text-xl font-bold text-blue-600">
                        Rs {viewingBill.total_amount.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-sm text-muted-foreground">Balance Amount</div>
                    <div className="font-medium text-red-600">
                      Rs {viewingBill.balance_amount.toFixed(2)}
                    </div>
                  </div>

                  {viewingBill.description && (
                    <div>
                      <div className="text-sm text-muted-foreground">Description</div>
                      <div className="font-medium">{viewingBill.description}</div>
                    </div>
                  )}

                  <div>
                    <div className="text-sm text-muted-foreground">Status</div>
                    <Badge variant="secondary">Pending Addition to Ledger</Badge>
                  </div>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button
                  onClick={async () => {
                    setViewingBill(null)
                    await discardSpecificBill(viewingBill.id)
                  }}
                  variant="outline"
                  disabled={loading}
                  className="flex-1 flex items-center gap-2 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50"
                >
                  <X className="h-4 w-4" />
                  {loading ? "Discarding..." : "Discard"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
