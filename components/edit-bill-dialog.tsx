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
  status: z.string().optional(),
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
  is_manual?: boolean
  manual_type?: string
}

interface BillExpense {
  id: string
  expense_type: string
  paid_by_party: number
  paid_by_us: number
  sort_order: number
}

// Constants for expense types
const SERVICE_CHARGES_LABEL = "Service charges"
const GD_FILING_LABEL = "GD filing coupon"

interface Bill {
  id: string
  company_id: string
  bill_no: string
  date: string
  in_class: string | null
  your_ref: string | null
  pkgs: number | null
  gd_no: string | null
  date_gd: string | null
  gw: number | null
  lc_no: string | null
  date_lc: string | null
  description: string | null
  mawb_no: string | null
  hawb_no: string | null
  total_amount: number
  advance_amount: number
  balance_amount: number
  status: string
  created_at: string
  company: Company
  bill_expenses: BillExpense[]
}

interface EditBillDialogProps {
  billId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

const defaultExpenseTypes = [
  "Custom duty as per GD Rs",
  "PRA duty as per receipt Rs", 
  "PSW Fee",
  "GD filling coupon",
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
  "Services charges",
  "Sales Tax (Auto-configured based on city)"
]

export function EditBillDialog({ billId, open, onOpenChange, onSuccess }: EditBillDialogProps) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [bill, setBill] = useState<Bill | null>(null)
  const [loading, setLoading] = useState(false)
  const [expenses, setExpenses] = useState<ExpenseItem[]>([])
  const { toast } = useToast()
  const supabase = createClient()

  const form = useForm<BillFormValues>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      bill_no: "",
      date: new Date(),
      in_class: "",
      your_ref: "",
      pkgs: "",
      gd_no: "",
      gw: "",
      lc_no: "",
      description: "",
      mawb_no: "",
      hawb_no: "",
      advance_amount: "0",
      status: "draft",
    },
  })

  useEffect(() => {
    if (open && billId) {
      fetchCompanies()
      fetchBill()
    } else if (!open) {
      // Clear form and expenses when dialog is closed to prevent stale data
      form.reset({
        company_id: "",
        city: "KAR",
        bill_no: "",
        date: new Date(),
        in_class: "",
        your_ref: "",
        pkgs: "",
        gd_no: "",
        gw: "",
        lc_no: "",
        description: "",
        mawb_no: "",
        hawb_no: "",
        advance_amount: "0",
        status: "draft",
      })
      setExpenses([{ id: "1", expense_type: "", paid_by_party: "", paid_by_us: "" }])
    }
  }, [open, billId])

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

  const fetchBill = async () => {
    if (!billId) return

    try {
      setLoading(true)

      const { data: billData, error: billError } = await supabase
        .from("bills")
        .select(`
          *,
          company:companies(id, name, location)
        `)
        .eq("id", billId)
        .single()

      if (billError) throw billError

      const { data: expensesData, error: expensesError } = await supabase
        .from("bill_expenses")
        .select("*")
        .eq("bill_id", billId)
        .order("sort_order")

      if (expensesError) throw expensesError

      const billWithExpenses = {
        ...billData,
        bill_expenses: expensesData || []
      }

      setBill(billWithExpenses)

      // Populate form
      form.reset({
        company_id: billData.company_id,
        city: billData.city || "KAR",
        bill_no: billData.bill_no,
        date: new Date(billData.date + 'T00:00:00'),
        in_class: billData.in_class || "",
        your_ref: billData.your_ref || "",
        pkgs: billData.pkgs?.toString() || "",
        gd_no: billData.gd_no || "",
        date_gd: billData.date_gd ? new Date(billData.date_gd + 'T00:00:00') : undefined,
        gw: billData.gw?.toString() || "",
        lc_no: billData.lc_no || "",
        date_lc: billData.date_lc ? new Date(billData.date_lc + 'T00:00:00') : undefined,
        description: billData.description || "",
        mawb_no: billData.mawb_no || "",
        hawb_no: billData.hawb_no || "",
        advance_amount: billData.advance_amount?.toString() || "",
        status: billData.status || "draft",
      })

      // Populate expenses
      const expenseItems = expensesData?.map((expense, index) => ({
        id: expense.id,
        expense_type: expense.expense_type,
        paid_by_party: expense.paid_by_party.toString(),
        paid_by_us: expense.paid_by_us.toString()
      })) || []

      if (expenseItems.length === 0) {
        expenseItems.push({ id: "1", expense_type: "", paid_by_party: "", paid_by_us: "" })
      }

      setExpenses(expenseItems)

    } catch (error: any) {
      console.error("Error fetching bill:", error)
      toast({
        title: "Error",
        description: "Failed to load bill details",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Auto-update service charges and sales tax when company or city changes
  // DISABLED: Bills should not be auto-updated when editing existing bills
  // This prevents unwanted changes to bills when service charge configurations are modified
  /*
  useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      const companyId = value.company_id
      const city = value.city
      
      // Only update if both company and city are selected and we have companies data
      // Also check if the change is specifically to company_id or city fields
      if (companyId && city && companies.length > 0 && (name === 'company_id' || name === 'city')) {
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
          
          setExpenses(currentExpenses => {
            let newExpenses = [...currentExpenses]
            let hasUpdates = false
            
            // Find and update service charges with more comprehensive matching
            const serviceChargesIndex = newExpenses.findIndex(expense => {
              const expenseType = expense.expense_type.toLowerCase()
              return expenseType.includes("service charges") || 
                     expenseType.includes("services charges") ||
                     expenseType === "service charges" ||
                     expenseType === "services charges"
            })
            
            if (serviceChargesIndex !== -1) {
              newExpenses[serviceChargesIndex] = {
                ...newExpenses[serviceChargesIndex],
                expense_type: "Services charges",
                paid_by_party: "0",
                paid_by_us: serviceCharges.toString()
              }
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
              newExpenses[gdFilingIndex] = {
                ...newExpenses[gdFilingIndex],
                expense_type: GD_FILING_LABEL,
                paid_by_party: "0",
                paid_by_us: gdFilingAmount.toString()
              }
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
              id: Date.now().toString(),
              expense_type: salesTaxType,
              paid_by_party: "0",
              paid_by_us: salesTaxAmount
            })
            hasUpdates = true
            
            return hasUpdates ? newExpenses : currentExpenses
          })
        }
      }
    })

    return () => subscription.unsubscribe()
  }, [form, companies])
  */

  const addExpenseItem = () => {
    // Find service charges and sales tax items
    const serviceChargesIndex = expenses.findIndex(expense => 
      expense.expense_type === "Service charges" ||
      expense.expense_type === "Services charges"
    )
    const salesTaxIndex = expenses.findIndex(expense => 
      expense.expense_type.includes("Sales Tax")
    )
    
    const newExpense = {
      id: Date.now().toString(),
      expense_type: "",
      paid_by_party: "",
      paid_by_us: ""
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
            expense_type: salesTaxType,
            paid_by_party: "0",
            paid_by_us: salesTaxAmount
          } : item
        ))
      } else {
        // Fallback if no company/city selected
        setExpenses(expenses.map(item => 
          item.id === id ? { 
            ...item, 
            expense_type: "Sales Tax (Please select company and city first)"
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
            expense_type: GD_FILING_LABEL,
            paid_by_party: "0",
            paid_by_us: gdFilingAmount.toString()
          } : item
        ))
      } else {
        // Fallback if no company/city selected
        setExpenses(expenses.map(item => 
          item.id === id ? { 
            ...item, 
            expense_type: GD_FILING_LABEL,
            paid_by_party: "0",
            paid_by_us: "500"
          } : item
        ))
      }
    } else {
      setExpenses(expenses.map(item => 
        item.id === id ? { ...item, is_manual: false, manual_type: "", expense_type: value } : item
      ))
    }
  }

  const calculateTotals = () => {
    const totalPaidByParty = expenses.reduce((sum, item) => 
      sum + (parseFloat(item.paid_by_party) || 0), 0
    )
    const totalPaidByUs = expenses.reduce((sum, item) => 
      sum + (parseFloat(item.paid_by_us) || 0), 0
    )
    const totalAmount = totalPaidByParty + totalPaidByUs
    const advanceAmount = parseFloat(form.getValues("advance_amount") || "0")
    const balanceAmount = totalAmount - advanceAmount

    return {
      totalPaidByParty,
      totalPaidByUs,
      totalAmount,
      advanceAmount,
      balanceAmount
    }
  }

  const onSubmit = async (data: BillFormValues) => {
    try {
      setLoading(true)

      const totals = calculateTotals()

      // Update the bill
      const { error: billError } = await supabase
        .from("bills")
        .update({
          company_id: data.company_id,
          city: data.city,
          bill_no: data.bill_no,
          date: formatDateForDB(data.date),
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
          status: 'pending_review' // Always set to pending_review when edited so it appears in ledger for approval
        })
        .eq("id", billId)

      if (billError) throw billError

      // Delete existing expenses
      const { error: deleteError } = await supabase
        .from("bill_expenses")
        .delete()
        .eq("bill_id", billId)

      if (deleteError) throw deleteError

      // Create new expense items
      const expenseItems = expenses
        .filter(item => {
          const expenseType = item.is_manual ? item.manual_type : item.expense_type
          return expenseType && expenseType.trim() !== ""
        })
        .map((item, index) => {
          const expenseType = item.is_manual ? item.manual_type : item.expense_type
          // GD filing first, service charges second to last, sales tax last
          const normalized = (expenseType || "").toLowerCase()
          const isGdFiling = normalized === GD_FILING_LABEL.toLowerCase() ||
                            normalized.includes('gd filing') ||
                            normalized.includes('gd filling')
          const isServiceCharges = normalized.includes('service charges') || 
                                  normalized.includes('services charges')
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
            bill_id: billId,
            expense_type: expenseType,
            paid_by_party: parseFloat(item.paid_by_party) || 0,
            paid_by_us: parseFloat(item.paid_by_us) || 0,
            sort_order: sortOrder
          }
        })

      if (expenseItems.length > 0) {
        const { error: expenseError } = await supabase
          .from("bill_expenses")
          .insert(expenseItems)

        if (expenseError) throw expenseError
      }

      onSuccess()

    } catch (error: any) {
      console.error("Error updating bill:", error)
      
      let errorMessage = "Failed to update bill. Please try again."
      
      if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = (error as any).message || errorMessage
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const totals = calculateTotals()

  if (loading && !bill) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[95vh] overflow-y-auto sm:!max-w-[90vw] md:!max-w-[90vw] lg:!max-w-[90vw] xl:!max-w-[90vw]">
          <DialogHeader>
            <DialogTitle className="text-xl">Edit Bill</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading bill...</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[95vh] overflow-y-auto sm:!max-w-[90vw] md:!max-w-[90vw] lg:!max-w-[90vw] xl:!max-w-[90vw]">
        <DialogHeader>
          <DialogTitle className="text-xl">Edit Bill - {bill?.bill_no}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Company Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Company Information</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="company_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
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

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="draft">Draft</SelectItem>
                          <SelectItem value="sent">Sent</SelectItem>
                          <SelectItem value="paid">Paid</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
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
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                      <Select onValueChange={field.onChange} value={field.value}>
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
                      <FormLabel>L/C No.</FormLabel>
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

                <div className="md:col-span-3">
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Protection Window"
                            className="min-h-[80px]"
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
                  <div key={expense.id} className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 border rounded-lg">
                    <div className="md:col-span-2 space-y-2">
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-muted/50 p-4 rounded-lg">
                  <div>
                    <label className="text-sm font-medium">Total Paid By Party</label>
                    <div className="text-lg font-semibold text-green-600">
                      Rs {totals.totalPaidByParty.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Total Paid By US</label>
                    <div className="text-lg font-semibold text-blue-600">
                      Rs {totals.totalPaidByUs.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Grand Total</label>
                    <div className="text-lg font-semibold">
                      Rs {totals.totalAmount.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    <div className={`text-lg font-semibold ${totals.balanceAmount >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                      Rs {totals.balanceAmount.toFixed(2)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Form Actions */}
            <div className="flex justify-end gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Updating..." : "Update Bill"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
