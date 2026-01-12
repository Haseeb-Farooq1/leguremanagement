"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { CalendarIcon, Plus, Trash2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { format } from "date-fns"
import { cn, formatDateForDB } from "@/lib/utils"

const billSchema = z.object({
  company_id: z.string().min(1, "Please select a company"),
  city: z.enum(["KAR", "LHR"], { required_error: "Please select a city" }),
  bill_no: z.string().min(1, "Bill number is required"),
  date: z.date({
    required_error: "Bill date is required",
  }),
  sro: z.string().optional(),
  in_class: z.string().optional(),
  your_ref: z.string().optional(),
  pkgs: z.string().optional(),
  gd_no: z.string().optional(),
  date_gd: z.date().optional(),
  gw: z.string().optional(),
  lc_no: z.string().optional(),
  date_lc: z.date().optional(),
  description: z.string().optional(),
  mawb_no: z.string().optional(),
  hawb_no: z.string().optional(),
  advance_amount: z.string().optional(),
})

type BillFormValues = z.infer<typeof billSchema>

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
}

interface ExpenseItem {
  id: string
  expense_type: string
  paid_by_party: string
  paid_by_us: string
  is_manual: boolean
  manual_type: string
}

interface CreateBillDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

// Use a single canonical label for service charges so the auto-added expense
// matches an existing SelectItem and appears pre-selected.
const SERVICE_CHARGES_LABEL = "Service charges"
const GD_FILING_LABEL = "GD filing coupon"

const defaultExpenseTypes = [
  "Custom duty as per GD Rs",
  "PRA duty as per receipt Rs", 
  "PSW Fee",
  GD_FILING_LABEL,
  "CAA as per receipt",
  "Delivery Order charges as per receipt",
  "Warfage charges as per receipt",
  "ANF hold removed",
  "Transportation charges",
  "Loading/unloading",
  "Bank charges for pay order",
  "MISC as per contract",
  "Appraisment charges",
  "Bank Gurrantti charges as approved DC HOLD",
  SERVICE_CHARGES_LABEL,
  "Sales Tax (Auto-configured based on city)"
]

console.log("Default expense types loaded:", defaultExpenseTypes.length) // Debug log

export function CreateBillDialog({ open, onOpenChange, onSuccess }: CreateBillDialogProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(false)
  const [expenses, setExpenses] = useState<ExpenseItem[]>([
    { id: "1", expense_type: "", paid_by_party: "", paid_by_us: "", is_manual: false, manual_type: "" }
  ])
  const { toast } = useToast()
  const supabase = createClient()

  const form = useForm<BillFormValues>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      company_id: "",
      city: "KAR",
      bill_no: "",
      date: new Date(),
      sro: "",
      in_class: "",
      your_ref: "",
      pkgs: "",
      gd_no: "",
      gw: "",
      lc_no: "",
      description: "",
      mawb_no: "",
      hawb_no: "",
      advance_amount: "",
    },
  })

  useEffect(() => {
    if (open) {
      fetchCompanies()
      // Reset form and expenses when dialog opens
      form.reset({
        company_id: "",
        city: "KAR",
        bill_no: "",
        date: new Date(),
        sro: "",
        in_class: "",
        your_ref: "",
        pkgs: "",
        gd_no: "",
        gw: "",
        lc_no: "",
        description: "",
        mawb_no: "",
        hawb_no: "",
        advance_amount: "",
      })
      setExpenses([{ id: "1", expense_type: "", paid_by_party: "", paid_by_us: "", is_manual: false, manual_type: "" }])
    }
  }, [open])

  // Auto-populate service charges and sales tax when company or city changes
  useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      const companyId = value.company_id
      const city = value.city
      
      // Only update if both company and city are selected and we have companies data
      // Also check if the change is specifically to company_id or city fields
      if (companyId && city && companies.length > 0 && (name === 'company_id' || name === 'city')) {
        console.log("Auto-adding service charges and sales tax for:", companyId, city) // Debug log
        const selectedCompany = companies.find(c => c.id === companyId)
        if (selectedCompany) {
          console.log("Selected company:", selectedCompany) // Debug log
          const serviceCharges = city === "KAR" 
            ? selectedCompany.service_charges_kar 
            : selectedCompany.service_charges_lhr
          
          const gdFilingAmount = city === "KAR" 
            ? selectedCompany.gd_filing_kar 
            : selectedCompany.gd_filing_lhr
          
          const salesTaxRate = city === "KAR" ? selectedCompany.sales_tax_kar : selectedCompany.sales_tax_lhr
          console.log("Service charges:", serviceCharges, "GD filing:", gdFilingAmount, "Sales tax rate:", salesTaxRate) // Debug log
          const salesTaxType = `Sales Tax ${salesTaxRate}%`
          
          setExpenses(currentExpenses => {
            let newExpenses = [...currentExpenses]
            let hasUpdates = false
            
            // Find and update service charges with more comprehensive matching
            const serviceChargesIndex = newExpenses.findIndex(expense => {
              const expenseType = expense.expense_type.toLowerCase()
              return expenseType.includes("service charges") || 
                     expenseType.includes("services charges") ||
                     expense.expense_type === SERVICE_CHARGES_LABEL ||
                     expense.expense_type === "Services charges" ||
                     expense.expense_type === "Service charges"
            })
            
            if (serviceChargesIndex !== -1) {
              // Update existing service charges
              newExpenses[serviceChargesIndex] = {
                ...newExpenses[serviceChargesIndex],
                expense_type: SERVICE_CHARGES_LABEL,
                paid_by_party: "0",
                paid_by_us: serviceCharges.toString()
              }
              hasUpdates = true
            } else {
              // Add new service charges (even if 0)
              newExpenses.push({
                id: Date.now().toString(),
                expense_type: SERVICE_CHARGES_LABEL,
                paid_by_party: "0",
                paid_by_us: serviceCharges.toString(),
                is_manual: false,
                manual_type: ""
              })
              hasUpdates = true
            }
            
            // Handle GD filing coupon
            const gdFilingIndex = newExpenses.findIndex(expense => {
              const expenseType = expense.expense_type.toLowerCase()
              return expenseType.includes("gd filing") || 
                     expenseType.includes("gd filling") ||
                     expense.expense_type === GD_FILING_LABEL
            })
            
            if (gdFilingIndex !== -1) {
              // Update existing GD filing coupon
              newExpenses[gdFilingIndex] = {
                ...newExpenses[gdFilingIndex],
                expense_type: GD_FILING_LABEL,
                paid_by_party: "0",
                paid_by_us: gdFilingAmount.toString()
              }
              hasUpdates = true
            } else {
              // Add new GD filing coupon at the top
              newExpenses.unshift({
                id: (Date.now() + 10).toString(),
                expense_type: GD_FILING_LABEL,
                paid_by_party: "0",
                paid_by_us: gdFilingAmount.toString(),
                is_manual: false,
                manual_type: ""
              })
              hasUpdates = true
            }
            
            // Remove ALL existing sales tax entries to prevent duplicates
            const salesTaxIndicesToRemove = []
            for (let i = 0; i < newExpenses.length; i++) {
              const expenseType = newExpenses[i].expense_type.toLowerCase()
              if (expenseType.includes("sales tax") || 
                  expenseType.includes("salestax") ||
                  (expenseType.includes("tax") && 
                   (expenseType.includes("karachi") || expenseType.includes("lahore") || expenseType.includes("%")))) {
                salesTaxIndicesToRemove.push(i)
              }
            }
            
            // Remove sales tax entries in reverse order to maintain correct indices
            if (salesTaxIndicesToRemove.length > 0) {
              salesTaxIndicesToRemove.reverse().forEach(index => {
                newExpenses.splice(index, 1)
              })
              hasUpdates = true
            }
            
            // Add the new sales tax entry for the current location
            const salesTaxAmount = (serviceCharges * salesTaxRate / 100).toString()
            newExpenses.push({
              id: (Date.now() + 1).toString(),
              expense_type: salesTaxType,
              paid_by_party: "0",
              paid_by_us: salesTaxAmount,
              is_manual: false,
              manual_type: ""
            })
            hasUpdates = true
            
            return hasUpdates ? newExpenses : currentExpenses
          })
        }
      }
    })

    return () => subscription.unsubscribe()
  }, [form, companies])

  // Separate effect for initial load when companies data becomes available
  useEffect(() => {
    const companyId = form.getValues("company_id")
    const city = form.getValues("city")
    
    if (companyId && city && companies.length > 0) {
      setExpenses(currentExpenses => {
        // Only populate if expenses are empty or just have one empty expense
        if (currentExpenses.length === 1 && !currentExpenses[0].expense_type) {
          const selectedCompany = companies.find(c => c.id === companyId)
          if (selectedCompany) {
            const serviceCharges = city === "KAR" 
              ? selectedCompany.service_charges_kar 
              : selectedCompany.service_charges_lhr
            
            const gdFilingAmount = city === "KAR" 
              ? selectedCompany.gd_filing_kar 
              : selectedCompany.gd_filing_lhr
            
            const salesTaxRate = city === "KAR" ? selectedCompany.sales_tax_kar : selectedCompany.sales_tax_lhr
            const salesTaxType = `Sales Tax ${salesTaxRate}%`
            
            let newExpenses = [...currentExpenses]
            
            // Always add GD filing first, then service charges, then sales tax
            // Add GD filing coupon first
            newExpenses.push({
              id: (Date.now() + 10).toString(),
              expense_type: GD_FILING_LABEL,
              paid_by_party: "0",
              paid_by_us: (city === "KAR" ? selectedCompany.gd_filing_kar : selectedCompany.gd_filing_lhr).toString(),
              is_manual: false,
              manual_type: ""
            })
            
            // Add service charges
            newExpenses.push({
              id: Date.now().toString(),
              expense_type: SERVICE_CHARGES_LABEL,
              paid_by_party: "0",
              paid_by_us: serviceCharges.toString(),
              is_manual: false,
              manual_type: ""
            })
            
            // Add sales tax
            newExpenses.push({
              id: (Date.now() + 1).toString(),
              expense_type: salesTaxType,
              paid_by_party: "0",
              paid_by_us: (serviceCharges * salesTaxRate / 100).toString(),
              is_manual: false,
              manual_type: ""
            })
            
            return newExpenses
          }
        }
        return currentExpenses
      })
    }
  }, [companies.length, form])

  const fetchCompanies = async () => {
    try {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, location, service_charges_kar, service_charges_lhr, sales_tax_kar, sales_tax_lhr, gd_filing_kar, gd_filing_lhr")
        .order("name")

      if (error) {
        console.error("Error fetching companies:", error)
        return
      }

      setCompanies(data || [])
    } catch (error) {
      console.error("Error:", error)
    }
  }

  const addExpenseItem = () => {
    // Find service charges and sales tax items
    const serviceChargesIndex = expenses.findIndex(expense => 
      expense.expense_type === SERVICE_CHARGES_LABEL ||
      expense.expense_type === "Services charges"
    )
    const salesTaxIndex = expenses.findIndex(expense => 
      expense.expense_type.includes("Sales Tax")
    )
    
    const newExpense = {
      id: Date.now().toString(),
      expense_type: "",
      paid_by_party: "",
      paid_by_us: "",
      is_manual: false,
      manual_type: ""
    }
    
    // If we have service charges or sales tax, insert before them
    if (serviceChargesIndex !== -1 || salesTaxIndex !== -1) {
      const insertIndex = Math.min(
        serviceChargesIndex !== -1 ? serviceChargesIndex : expenses.length,
        salesTaxIndex !== -1 ? salesTaxIndex : expenses.length
      )
      const newExpenses = [...expenses]
      newExpenses.splice(insertIndex, 0, newExpense)
      setExpenses(newExpenses)
    } else {
      // No service charges or sales tax, just add to the end
      setExpenses([...expenses, newExpense])
    }
  }

  const removeExpenseItem = (id: string) => {
    if (expenses.length > 1) {
      setExpenses(expenses.filter(item => item.id !== id))
    }
  }

  const updateExpenseItem = (id: string, field: keyof ExpenseItem, value: string) => {
    setExpenses(expenses.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    ))
  }

  const handleExpenseTypeChange = (id: string, value: string) => {
    console.log("Expense type changed:", id, value) // Debug log
    // Normalize legacy variant to canonical label
    if (value === 'Services charges') {
      value = SERVICE_CHARGES_LABEL
    }
    if (value === "MANUAL_INPUT") {
      setExpenses(expenses.map(item => 
        item.id === id ? { ...item, is_manual: true, expense_type: "", manual_type: "" } : item
      ))
    } else if (value === "Sales Tax (Auto-configured based on city)") {
      // Auto-configure sales tax based on current city and company
      const companyId = form.getValues("company_id")
      const city = form.getValues("city")
      const selectedCompany = companies.find(c => c.id === companyId)
      
      if (selectedCompany && city) {
        const salesTaxRate = city === "KAR" ? selectedCompany.sales_tax_kar : selectedCompany.sales_tax_lhr
        const salesTaxType = `Sales Tax ${salesTaxRate}%`
        const serviceCharges = city === "KAR" 
          ? selectedCompany.service_charges_kar 
          : selectedCompany.service_charges_lhr
        const salesTaxAmount = (serviceCharges * salesTaxRate / 100).toString()
        
        setExpenses(expenses.map(item => 
          item.id === id ? { 
            ...item, 
            is_manual: false, 
            expense_type: salesTaxType, 
            manual_type: "",
            paid_by_party: "0",
            paid_by_us: salesTaxAmount
          } : item
        ))
      } else {
        // Fallback if no company/city selected
        setExpenses(expenses.map(item => 
          item.id === id ? { 
            ...item, 
            is_manual: false, 
            expense_type: "Sales Tax (Please select company and city first)", 
            manual_type: ""
          } : item
        ))
      }
    } else if (value === GD_FILING_LABEL) {
      // Auto-configure GD filing coupon based on current city and company
      const companyId = form.getValues("company_id")
      const city = form.getValues("city")
      const selectedCompany = companies.find(c => c.id === companyId)
      
      if (selectedCompany && city) {
        const gdFilingAmount = city === "KAR" 
          ? selectedCompany.gd_filing_kar 
          : selectedCompany.gd_filing_lhr
        
        setExpenses(expenses.map(item => 
          item.id === id ? { 
            ...item, 
            is_manual: false, 
            expense_type: GD_FILING_LABEL, 
            manual_type: "",
            paid_by_party: "0",
            paid_by_us: gdFilingAmount.toString()
          } : item
        ))
      } else {
        // Fallback if no company/city selected
        setExpenses(expenses.map(item => 
          item.id === id ? { 
            ...item, 
            is_manual: false, 
            expense_type: GD_FILING_LABEL, 
            manual_type: "",
            paid_by_party: "0",
            paid_by_us: "500"
          } : item
        ))
      }
    } else {
      setExpenses(expenses.map(item => 
        item.id === id ? { ...item, is_manual: false, expense_type: value, manual_type: "" } : item
      ))
    }
  }

  const calculateTotals = () => {
    const totalPaidByParty = expenses.reduce((sum, item) => {
      const value = parseFloat(item.paid_by_party) || 0
      if (isNaN(value)) {
        console.warn("NaN detected in paid_by_party:", item)
        return sum
      }
      return sum + value
    }, 0)
    
    const totalPaidByUs = expenses.reduce((sum, item) => {
      const value = parseFloat(item.paid_by_us) || 0
      if (isNaN(value)) {
        console.warn("NaN detected in paid_by_us:", item)
        return sum
      }
      return sum + value
    }, 0)
    
    const totalAmount = totalPaidByUs
    const advanceAmount = parseFloat(form.getValues("advance_amount") || "0")
    const balanceAmount = totalPaidByUs - advanceAmount

    console.log("Totals breakdown:", {
      totalPaidByParty,
      totalPaidByUs,
      totalAmount,
      advanceAmount,
      balanceAmount
    })

    return {
      totalPaidByParty,
      totalPaidByUs,
      totalAmount,
      advanceAmount,
      balanceAmount
    }
  }

  const onSubmit = async (data: BillFormValues) => {
    // Prevent any uncaught errors from showing red error boxes
    // This function NEVER throws - it always handles errors internally
    try {
      setLoading(true)

      // Validate Supabase connection
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      console.log("=== SUPABASE CONNECTION CHECK ===")
      console.log("Supabase URL configured:", supabaseUrl ? "Yes" : "No")
      console.log("Supabase URL preview:", supabaseUrl ? supabaseUrl.substring(0, 50) : "MISSING")

      if (!supabaseUrl || !supabaseUrl.startsWith('http')) {
        toast({
          title: "Configuration Error",
          description: "Supabase is not configured correctly. Please check your environment variables.",
          variant: "destructive",
        })
        setLoading(false)
        return
      }

      // Validate that at least one expense has a type
      const validExpenses = expenses.filter(item => {
        const expenseType = item.is_manual ? item.manual_type : item.expense_type
        return expenseType.trim() !== ""
      })

      if (validExpenses.length === 0) {
        toast({
          title: "Validation Error",
          description: "Please add at least one expense item.",
          variant: "destructive",
        })
        setLoading(false)
        return
      }

      const totals = calculateTotals()

      console.log("=== BILL CREATION DEBUG ===")
      console.log("Form data:", data)
      console.log("Selected company_id:", data.company_id)
      
      // Find and log the selected company details
      const selectedCompany = companies.find(c => c.id === data.company_id)
      console.log("Selected company details:", selectedCompany)
      
      if (selectedCompany) {
        console.log("Company service charges:", {
          kar: selectedCompany.service_charges_kar,
          lhr: selectedCompany.service_charges_lhr
        })
        console.log("Company GD filing:", {
          kar: selectedCompany.gd_filing_kar,
          lhr: selectedCompany.gd_filing_lhr
        })
        console.log("Company sales tax:", {
          kar: selectedCompany.sales_tax_kar,
          lhr: selectedCompany.sales_tax_lhr
        })
      } else {
        console.error("WARNING: Selected company not found in companies list!")
      }
      
      console.log("Totals calculated:", totals)
      console.log("Valid expenses count:", validExpenses.length)

      // CRITICAL: Check if bill number already exists BEFORE attempting insert
      // This MUST complete before we try to create the bill
      console.log("=== CHECKING FOR DUPLICATE BILL NUMBER ===")
      console.log("Bill number to check:", data.bill_no)
      console.log("City:", data.city)
      
      let existingBill = null
      try {
        // Check bills with this number IN THE SAME CITY (not just non-deleted)
        const { data: allMatchingBills, error: checkError } = await supabase
          .from("bills")
          .select("id, bill_no, city, status, created_at")
          .eq("bill_no", data.bill_no)
          .eq("city", data.city) // Same city is the key!
          
        if (checkError) {
          console.error("Error checking for existing bill:", checkError)
        } else {
          console.log("Found matching bills in same city:", allMatchingBills)
          // Filter to find non-deleted bills in the same city
          const activeBills = allMatchingBills?.filter(b => b.status !== 'deleted') || []
          if (activeBills.length > 0) {
            existingBill = activeBills[0]
          }
        }
      } catch (checkErr) {
        console.error("Exception during bill number check:", checkErr)
      }

      if (existingBill) {
        console.log("=== DUPLICATE DETECTED IN SAME CITY - BLOCKING CREATION ===")
        console.log("Existing bill:", existingBill)
        
        setLoading(false)
        
        const cityName = data.city === 'KAR' ? 'Karachi' : 'Lahore'
        
        // Show user-friendly message with WARNING style (not destructive red)
        setTimeout(() => {
          toast({
            title: "Bill Number Already in Use",
            description: `Bill number "${data.bill_no}" already exists in ${cityName}. Please choose a different number.`,
            variant: "default", // Use default (not red destructive)
            duration: 8000,
          })
        }, 100)
        
        // STOP HERE - return without throwing
        return Promise.resolve() // Explicitly return resolved promise
      }

      console.log("=== NO DUPLICATE FOUND - PROCEEDING WITH CREATION ===")

      // Create the bill
      const billInsertData = {
        company_id: data.company_id,
        city: data.city,
        bill_no: data.bill_no,
        date: formatDateForDB(data.date),
        sro: data.sro || null,
        in_class: data.in_class || null,
        your_ref: data.your_ref || null,
        pkgs: data.pkgs || null,
        gd_no: data.gd_no || null,
        date_gd: data.date_gd ? formatDateForDB(data.date_gd) : null,
        gw: data.gw ? parseFloat(data.gw) : null,
        lc_no: data.lc_no || null,
        date_lc: data.date_lc ? formatDateForDB(data.date_lc) : null,
        description: data.description || null,
        mawb_no: data.mawb_no || null,
        hawb_no: data.hawb_no || null,
        total_amount: totals.totalAmount,
        advance_amount: totals.advanceAmount,
        balance_amount: totals.balanceAmount,
        status: 'draft'
      }

      console.log("Bill data to insert:", billInsertData)

      const { data: billData, error: billError } = await supabase
        .from("bills")
        .insert(billInsertData)
        .select()
        .single()

      if (billError) {
        console.error("=== BILL CREATION ERROR ===")
        console.error("Error object:", billError)
        console.error("Error message:", billError.message)
        console.error("Error details:", billError.details)
        console.error("Error hint:", billError.hint)
        console.error("Error code:", billError.code)
        
        // Handle duplicate key error specifically
        if (billError.message?.includes('duplicate key') || billError.code === '23505') {
          toast({
            title: "Bill Number Already in Use",
            description: `Bill number "${data.bill_no}" already exists. Please choose a different number.`,
            variant: "default", // Not the scary red box
            duration: 8000,
          })
          setLoading(false)
          return // Don't throw, just return
        }
        
        throw billError
      }

      console.log("=== BILL CREATED ===")
      console.log("Bill data returned:", billData)

      if (!billData || !billData.id) {
        console.error("=== NO BILL DATA RETURNED ===")
        throw new Error("Bill was not created successfully - no data returned")
      }

      // Create expense items
      console.log("Creating expenses for bill:", billData.id)
      const expenseItems = expenses
        .filter(item => {
          const expenseType = item.is_manual ? item.manual_type : item.expense_type
          return expenseType.trim() !== ""
        })
        .map((item, index) => {
          const expenseType = item.is_manual ? item.manual_type : item.expense_type
          // GD filing coupon, service charges, and sales tax should appear in specific order
          const normalized = expenseType.toLowerCase()
          const isGdFiling = normalized === GD_FILING_LABEL.toLowerCase() ||
                            normalized.includes('gd filing') ||
                            normalized.includes('gd filling')
          const isServiceCharges = normalized === SERVICE_CHARGES_LABEL.toLowerCase() ||
                                   normalized === 'services charges'
          const isSalesTax = normalized.includes('sales tax')
          
          let sortOrder = index
          if (isGdFiling) {
            sortOrder = -1 // GD filing coupon first (lowest number)
          } else if (isServiceCharges) {
            sortOrder = 9998 // Service charges second to last
          } else if (isSalesTax) {
            sortOrder = 9999 // Sales tax always last
          }
          
          return {
            bill_id: billData.id,
            expense_type: expenseType,
            paid_by_party: parseFloat(item.paid_by_party) || 0,
            paid_by_us: parseFloat(item.paid_by_us) || 0,
            sort_order: sortOrder
          }
        })

      console.log("Expense items to create:", expenseItems.length, expenseItems)

      if (expenseItems.length > 0) {
        const { error: expenseError } = await supabase
          .from("bill_expenses")
          .insert(expenseItems)

        if (expenseError) {
          console.error("Expense creation error:", expenseError)
          throw expenseError
        }
        console.log("Expenses created successfully")
      } else {
        console.warn("No expense items to create")
      }

      console.log("Bill created successfully:", billData.id)
      form.reset()
      setExpenses([{ id: "1", expense_type: "", paid_by_party: "", paid_by_us: "", is_manual: false, manual_type: "" }])
      onSuccess()

    } catch (error) {
      console.error("=== BILL CREATION EXCEPTION ===")
      console.error("Full error object:", error)
      
      // Prevent the error from bubbling up and showing red error box
      // Always convert to a user-friendly toast message
      
      let errorMessage = "Failed to create bill. Please try again."
      let errorDetails = ""
      
      // Try to extract all possible error information
      if (error && typeof error === 'object') {
        const err = error as any
        console.error("Error code:", err.code)
        console.error("Error message:", err.message)
        console.error("Error details:", err.details)
        console.error("Error hint:", err.hint)
        console.error("Error status:", err.status)
        console.error("Error statusText:", err.statusText)
        
        // Log the entire error object stringified
        try {
          console.error("Error JSON:", JSON.stringify(error, null, 2))
        } catch (e) {
          console.error("Could not stringify error")
        }
      }
      
      if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = (error as any).message || errorMessage
        errorDetails = (error as any).details || (error as any).hint || ""
        console.error("Parsed error message:", errorMessage)
        console.error("Parsed error details:", errorDetails)
      }
      
      // Check for specific database errors and convert to friendly messages
      if (errorMessage.includes('duplicate key') && errorMessage.includes('bill_no')) {
        const billNo = data.bill_no || 'this number'
        errorMessage = `Bill number "${billNo}" already exists. Please use a different bill number.`
        errorDetails = ""
      } else if (errorMessage.includes('duplicate key')) {
        errorMessage = "This bill number is already in use. Please choose a different number."
        errorDetails = ""
      } else if (errorMessage.includes('violates foreign key constraint')) {
        errorMessage = "Invalid company selected. Please select a valid company."
        errorDetails = ""
      } else if (errorMessage.includes('null value')) {
        errorMessage = "Required fields are missing. Please check all required fields are filled."
        errorDetails = ""
      } else if (errorMessage.includes('relation "bills" does not exist')) {
        errorMessage = "Database tables not set up properly. Please contact support."
        errorDetails = ""
      } else if (errorMessage.includes('relation "bill_expenses" does not exist')) {
        errorMessage = "Database tables not set up properly. Please contact support."
        errorDetails = ""
      }
      
      // Add error details if available
      if (errorDetails && !errorMessage.includes(errorDetails)) {
        errorMessage += ` ${errorDetails}`
      }
      
      // Always show toast, never throw
      toast({
        title: "Cannot Create Bill",
        description: errorMessage,
        variant: "destructive",
        duration: 8000,
      })
    } finally {
      setLoading(false)
    }
  }

  const totals = calculateTotals()

  const handleOpenChange = (open: boolean) => {
    // Prevent closing dialog while loading
    if (loading && !open) {
      toast({
        title: "Please wait",
        description: "Bill is being created. Please wait...",
      })
      return
    }
    onOpenChange(open)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogOverlay />
      <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[95vh] overflow-y-auto sm:!max-w-[90vw] md:!max-w-[90vw] lg:!max-w-[90vw] xl:!max-w-[90vw]">
        <DialogHeader>
          <DialogTitle className="text-xl">Create New Bill</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={async (e) => {
            e.preventDefault()
            e.stopPropagation()
            
            // Completely wrap submission to prevent any errors from bubbling
            try {
              await onSubmit(form.getValues())
            } catch (err) {
              console.error("Form submission error caught at form level:", err)
              // Error already handled in onSubmit, just prevent propagation
            }
          }} className="space-y-6">
            {/* Company Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Company Information</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-1 gap-6">
                <FormField
                  control={form.control}
                  name="company_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a company" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {companies.map((company) => (
                            <SelectItem key={company.id} value={company.id}>
                              <div>
                                <div className="font-medium">{company.name}</div>
                                {company.location && (
                                  <div className="text-sm text-muted-foreground">
                                    {company.location}
                                  </div>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Bill Details */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Bill Details</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                <FormField
                  control={form.control}
                  name="bill_no"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bill No. *</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select city" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="KAR">Karachi</SelectItem>
                          <SelectItem value="LHR">Lahore</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date *</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "dd/MM/yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1900-01-01")
                            }
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="sro"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>SRO</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="in_class"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>inv.US$</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="your_ref"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your Ref</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pkgs"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>PKGS</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gd_no"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>GD No.</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date_gd"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date GD</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "dd/MM/yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1900-01-01")
                            }
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gw"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>G.W</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="lc_no"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dispatched to</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date_lc"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {field.value ? (
                                format(field.value, "dd/MM/yyyy")
                              ) : (
                                <span>Pick a date</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1900-01-01")
                            }
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="mawb_no"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>MAWB No.</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hawb_no"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>HAWB No.</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="col-span-full">
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            className="min-h-[100px]"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Expenses Section */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  Details of Expenses
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addExpenseItem}
                    className="flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Add Expense
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {expenses.map((expense) => (
                  <div key={expense.id} className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-7 gap-4 p-4 border rounded-lg">
                    <div className="md:col-span-3 lg:col-span-4 space-y-2">
                      <label className="text-sm font-medium">Expense Type</label>
                      <Select
                        value={expense.is_manual ? "MANUAL_INPUT" : expense.expense_type}
                        onValueChange={(value) => handleExpenseTypeChange(expense.id, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select expense type" />
                        </SelectTrigger>
                        <SelectContent className="bg-red-100 border-4 border-red-500">
                          <SelectItem value="MANUAL_INPUT" className="bg-yellow-200 border-2 border-yellow-500 font-bold text-red-700">
                            <div className="flex items-center gap-2 py-2">
                              <span className="font-bold text-red-400 text-lg">MANUAL INPUT OPTION</span>
                            </div>
                          </SelectItem>
                          {defaultExpenseTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {expense.is_manual && (
                        <Input
                          placeholder="Enter custom expense type"
                          value={expense.manual_type}
                          onChange={(e) => updateExpenseItem(expense.id, "manual_type", e.target.value)}
                          className="mt-2"
                        />
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Paid By Party</label>
                      <Input
                        type="number"
                        step="0.01"
                        
                        value={expense.paid_by_party}
                        onChange={(e) => updateExpenseItem(expense.id, "paid_by_party", e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Paid By US</label>
                      <Input
                        type="number"
                        step="0.01"
                        
                        value={expense.paid_by_us}
                        onChange={(e) => updateExpenseItem(expense.id, "paid_by_us", e.target.value)}
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeExpenseItem(expense.id)}
                        disabled={expenses.length === 1}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}

                <Separator />

                {/* Totals */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-muted/50 p-6 rounded-lg">
                  <div>
                    <label className="text-sm font-medium">Total Paid By Party</label>
                    <div className="text-xl font-semibold text-green-600">
                      Rs {totals.totalPaidByParty.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Total Paid By US</label>
                    <div className="text-xl font-semibold text-blue-600">
                      Rs {totals.totalPaidByUs.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Grand Total</label>
                    <div className="text-xl font-semibold">
                      Rs {totals.totalAmount.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="advance_amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Advance Amount</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01" 
                            
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div>
                    <label className="text-sm font-medium">Balance Amount</label>
                    <div className={`text-xl font-semibold ${totals.balanceAmount >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                      Rs {totals.balanceAmount.toFixed(2)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Form Actions */}
            <div className="flex justify-end gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={loading}
                size="lg"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={loading} 
                size="lg"
                onClick={(e) => {
                  // Wrap the submit in a try-catch to prevent any unhandled errors
                  try {
                    // Normal submit will happen via form onSubmit
                  } catch (err) {
                    e.preventDefault()
                    console.error("Button click error:", err)
                    toast({
                      title: "Error",
                      description: "An error occurred. Please try again.",
                      variant: "destructive",
                    })
                  }
                }}
              >
                {loading ? "Creating..." : "Create Bill"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}