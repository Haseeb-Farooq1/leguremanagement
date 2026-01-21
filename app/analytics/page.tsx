"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { useAuth } from "@/hooks/use-auth"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { 
  TrendingUp, 
  DollarSign, 
  Calendar, 
  ArrowLeft,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  AlertCircle
} from "lucide-react"
import { motion } from "framer-motion"
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts"
import { format } from "date-fns"

interface BillExpense {
  id: string
  bill_id: string
  expense_type: string
  paid_by_party: number
  paid_by_us: number
}

interface Bill {
  id: string
  bill_no: string
  date: string
  status: string
  total_amount: number
  city: string
  company_id: string
  company: {
    name: string
  }
  bill_expenses: BillExpense[]
}

interface MonthlyRevenue {
  month: string
  revenue: number
  billCount: number
}

interface DailyRevenue {
  day: string
  date: string
  revenue: number
  cumulative: number
}

interface CityRevenue {
  city: string
  revenue: number
  percentage: number
  billCount: number
}

interface CompanyRevenue {
  company: string
  revenue: number
}

interface CompanyCityBills {
  company: string
  khrBills: number
  lhrBills: number
}

interface JobExpense {
  id: string
  bill_number: string
  city: string
  total_expenses: number
  duty_and_taxes: number | null
  job_card: number
}

interface Company {
  id: string
  name: string
  gd_filing_kar: number
  gd_filing_lhr: number
  sales_tax_kar: number
  sales_tax_lhr: number
}

interface MonthlyExpense {
  id: string
  month: number
  year: number
  city: string
  kar_total_expenses: number
  lhr_electricity: number
  lhr_telephone: number
  lhr_entertainment: number
  lhr_marketing: number
  lhr_conveyance: number
  lhr_salary: number
  lhr_house: number
  total_expenses: number
}

interface ProfitMarginData {
  billNo: string
  companyName: string
  city: string
  billAmount: number
  jobExpense: number
  dutyAndTaxes: number
  jobCard: number
  gdFiling: number
  salesTax: number
  pswFee: number
  grossProfit: number
  monthlyExpenses: number
  netProfit: number
  profitMargin: number
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658', '#ff7c7c']

export default function AnalyticsPage() {
  const [bills, setBills] = useState<Bill[]>([])
  const [jobExpenses, setJobExpenses] = useState<JobExpense[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [monthlyExpenses, setMonthlyExpenses] = useState<MonthlyExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())
  const [selectedMonth, setSelectedMonth] = useState<string>("all")
  const [viewMode, setViewMode] = useState<"monthly" | "daily">("monthly")
  const [selectedExpenseMonth, setSelectedExpenseMonth] = useState(new Date().getMonth() + 1)
  const [selectedExpenseYear, setSelectedExpenseYear] = useState(new Date().getFullYear())
  const [expenseFormData, setExpenseFormData] = useState({
    kar_total_expenses: 0,
    lhr_electricity: 0,
    lhr_telephone: 0,
    lhr_entertainment: 0,
    lhr_marketing: 0,
    lhr_conveyance: 0,
    lhr_salary: 0,
    lhr_house: 0
  })
  const [savingExpenses, setSavingExpenses] = useState(false)
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const supabase = createClient()

  // Check if user is admin
  const isAdmin = user && (user.email === "haseebf793@gmail.com" || user.email === "whitewayint@hotmail.com")
  const isJobExpenseUser = user && (user.email === "user2@whiteway.com" || user.email === "userKar@whiteway.com" || user.email === "userLah@whiteway.com")

  useEffect(() => {
    if (!authLoading && (!isAdmin || isJobExpenseUser)) {
      router.push(isJobExpenseUser ? "/job-expenses" : "/")
    }
  }, [authLoading, isAdmin, isJobExpenseUser, router])

  useEffect(() => {
    if (isAdmin) {
      fetchApprovedBills()
      fetchJobExpenses()
      fetchCompanies()
      fetchMonthlyExpenses()
    }
  }, [isAdmin])

  useEffect(() => {
    loadExpenseData(selectedExpenseMonth, selectedExpenseYear)
  }, [selectedExpenseMonth, selectedExpenseYear, monthlyExpenses])

  const fetchApprovedBills = async () => {
    try {
      setLoading(true)
      
      // Fetch all bills with status 'sent' (approved in ledger)
      const { data: billsData, error: billsError } = await supabase
        .from("bills")
        .select(`
          id,
          bill_no,
          date,
          status,
          total_amount,
          city,
          company_id,
          company:companies(name),
          bill_expenses(
            id,
            bill_id,
            expense_type,
            paid_by_party,
            paid_by_us
          )
        `)
        .eq("status", "sent")
        .order("date", { ascending: true })

      if (billsError) throw billsError

      setBills(billsData as any || [])
    } catch (error) {
      console.error("Error fetching bills:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchJobExpenses = async () => {
    try {
      const { data, error } = await supabase
        .from("job_expenses")
        .select("id, bill_number, city, total_expenses, duty_and_taxes, job_card")
      
      if (error) throw error
      setJobExpenses(data || [])
    } catch (error) {
      console.error("Error fetching job expenses:", error)
    }
  }

  const fetchCompanies = async () => {
    try {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, gd_filing_kar, gd_filing_lhr, sales_tax_kar, sales_tax_lhr")
      
      if (error) throw error
      setCompanies(data || [])
    } catch (error) {
      console.error("Error fetching companies:", error)
    }
  }

  const fetchMonthlyExpenses = async () => {
    try {
      const { data, error } = await supabase
        .from("monthly_expenses")
        .select("*")
      
      if (error) {
        console.warn("Monthly expenses table may not exist yet:", error.message)
        setMonthlyExpenses([])
        return
      }
      setMonthlyExpenses(data || [])
    } catch (error) {
      console.warn("Error fetching monthly expenses:", error)
      setMonthlyExpenses([])
    }
  }

  const loadExpenseData = (month: number, year: number) => {
    const karExpense = monthlyExpenses.find(exp => exp.month === month && exp.year === year && exp.city === 'KAR')
    const lhrExpense = monthlyExpenses.find(exp => exp.month === month && exp.year === year && exp.city === 'LHR')
    
    setExpenseFormData({
      kar_total_expenses: karExpense?.kar_total_expenses || 0,
      lhr_electricity: lhrExpense?.lhr_electricity || 0,
      lhr_telephone: lhrExpense?.lhr_telephone || 0,
      lhr_entertainment: lhrExpense?.lhr_entertainment || 0,
      lhr_marketing: lhrExpense?.lhr_marketing || 0,
      lhr_conveyance: lhrExpense?.lhr_conveyance || 0,
      lhr_salary: lhrExpense?.lhr_salary || 0,
      lhr_house: lhrExpense?.lhr_house || 0
    })
  }

  const saveMonthlyExpenses = async () => {
    setSavingExpenses(true)
    try {
      // Save Karachi expenses
      const karExpense = monthlyExpenses.find(exp => exp.month === selectedExpenseMonth && exp.year === selectedExpenseYear && exp.city === 'KAR')
      
      if (karExpense) {
        // Update existing
        const { error } = await supabase
          .from("monthly_expenses")
          .update({ kar_total_expenses: expenseFormData.kar_total_expenses })
          .eq('id', karExpense.id)
        if (error) throw error
      } else {
        // Insert new
        const { error } = await supabase
          .from("monthly_expenses")
          .insert({
            month: selectedExpenseMonth,
            year: selectedExpenseYear,
            city: 'KAR',
            kar_total_expenses: expenseFormData.kar_total_expenses
          })
        if (error) throw error
      }

      // Save Lahore expenses
      const lhrExpense = monthlyExpenses.find(exp => exp.month === selectedExpenseMonth && exp.year === selectedExpenseYear && exp.city === 'LHR')
      
      if (lhrExpense) {
        // Update existing
        const { error } = await supabase
          .from("monthly_expenses")
          .update({
            lhr_electricity: expenseFormData.lhr_electricity,
            lhr_telephone: expenseFormData.lhr_telephone,
            lhr_entertainment: expenseFormData.lhr_entertainment,
            lhr_marketing: expenseFormData.lhr_marketing,
            lhr_conveyance: expenseFormData.lhr_conveyance,
            lhr_salary: expenseFormData.lhr_salary,
            lhr_house: expenseFormData.lhr_house
          })
          .eq('id', lhrExpense.id)
        if (error) throw error
      } else {
        // Insert new
        const { error } = await supabase
          .from("monthly_expenses")
          .insert({
            month: selectedExpenseMonth,
            year: selectedExpenseYear,
            city: 'LHR',
            lhr_electricity: expenseFormData.lhr_electricity,
            lhr_telephone: expenseFormData.lhr_telephone,
            lhr_entertainment: expenseFormData.lhr_entertainment,
            lhr_marketing: expenseFormData.lhr_marketing,
            lhr_conveyance: expenseFormData.lhr_conveyance,
            lhr_salary: expenseFormData.lhr_salary,
            lhr_house: expenseFormData.lhr_house
          })
        if (error) throw error
      }

      // Refresh data
      await fetchMonthlyExpenses()
      alert('Monthly expenses saved successfully!')
    } catch (error) {
      console.error('Error saving monthly expenses:', error)
      alert('Error saving monthly expenses. Please try again.')
    } finally {
      setSavingExpenses(false)
    }
  }

  // Calculate service charges revenue from bill expenses
  // Looking for "Service charges" specifically (both words together)
  const calculateServiceCharges = (bill: Bill): number => {
    const serviceChargeExpense = bill.bill_expenses.find(
      (expense) => {
        const expenseType = expense.expense_type.toLowerCase()
        return expenseType.includes("service") && expenseType.includes("charges")
      }
    )
    return serviceChargeExpense ? serviceChargeExpense.paid_by_us : 0
  }

  // Filter bills based on selected period
  const filteredBills = useMemo(() => {
    let filtered = bills

    // Filter by year
    filtered = filtered.filter((bill) => {
      const billYear = new Date(bill.date).getFullYear()
      return billYear.toString() === selectedYear
    })

    // Filter by month if selected
    if (selectedMonth !== "all") {
      filtered = filtered.filter((bill) => {
        const billMonth = new Date(bill.date).getMonth() + 1
        return billMonth.toString() === selectedMonth
      })
    }

    return filtered
  }, [bills, selectedYear, selectedMonth])

  // Calculate total revenue from service charges
  const totalRevenue = useMemo(() => {
    return filteredBills.reduce((sum, bill) => sum + calculateServiceCharges(bill), 0)
  }, [filteredBills])

  // Calculate monthly revenue
  const monthlyRevenue = useMemo((): MonthlyRevenue[] => {
    const revenueByMonth: { [key: string]: { revenue: number; count: number } } = {}

    filteredBills.forEach((bill) => {
      const monthKey = format(new Date(bill.date), "MMM yyyy")
      const revenue = calculateServiceCharges(bill)

      if (!revenueByMonth[monthKey]) {
        revenueByMonth[monthKey] = { revenue: 0, count: 0 }
      }

      revenueByMonth[monthKey].revenue += revenue
      revenueByMonth[monthKey].count += 1
    })

    return Object.entries(revenueByMonth)
      .map(([month, data]) => ({
        month,
        revenue: Math.round(data.revenue),
        billCount: data.count
      }))
      .sort((a, b) => {
        const dateA = new Date(a.month)
        const dateB = new Date(b.month)
        return dateA.getTime() - dateB.getTime()
      })
  }, [filteredBills])

  // Calculate daily revenue for a specific month
  const dailyRevenue = useMemo((): DailyRevenue[] => {
    if (selectedMonth === "all") return []

    const year = parseInt(selectedYear)
    const month = parseInt(selectedMonth) - 1
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    
    const revenueByDay: { [key: number]: number } = {}
    
    filteredBills.forEach((bill) => {
      const billDate = new Date(bill.date)
      if (billDate.getMonth() === month && billDate.getFullYear() === year) {
        const day = billDate.getDate()
        const revenue = calculateServiceCharges(bill)
        revenueByDay[day] = (revenueByDay[day] || 0) + revenue
      }
    })

    let cumulative = 0
    const dailyData: DailyRevenue[] = []
    
    for (let day = 1; day <= daysInMonth; day++) {
      const revenue = revenueByDay[day] || 0
      cumulative += revenue
      dailyData.push({
        day: day.toString(),
        date: `${day}/${month + 1}`,
        revenue: Math.round(revenue),
        cumulative: Math.round(cumulative)
      })
    }

    return dailyData
  }, [filteredBills, selectedMonth, selectedYear])

  // Calculate revenue by city
  const cityRevenue = useMemo((): CityRevenue[] => {
    const revenueByCity: { [key: string]: { revenue: number; count: number } } = {}

    filteredBills.forEach((bill) => {
      const city = bill.city || "Unknown"
      const revenue = calculateServiceCharges(bill)
      if (!revenueByCity[city]) {
        revenueByCity[city] = { revenue: 0, count: 0 }
      }
      revenueByCity[city].revenue += revenue
      revenueByCity[city].count += 1
    })

    const total = Object.values(revenueByCity).reduce((sum, val) => sum + val.revenue, 0)

    return Object.entries(revenueByCity).map(([city, data]) => ({
      city,
      revenue: Math.round(data.revenue),
      percentage: total > 0 ? Math.round((data.revenue / total) * 100) : 0,
      billCount: data.count
    }))
  }, [filteredBills])

  // Calculate company bills by city
  const companyCityBills = useMemo((): CompanyCityBills[] => {
    const billsByCompanyCity: { [key: string]: { khr: number; lhr: number } } = {}

    filteredBills.forEach((bill) => {
      const company = (bill.company as any)?.name || "Unknown"
      const city = bill.city?.toUpperCase() || "UNKNOWN"
      
      if (!billsByCompanyCity[company]) {
        billsByCompanyCity[company] = { khr: 0, lhr: 0 }
      }
      
      if (city === "KAR" || city === "KHR") {
        billsByCompanyCity[company].khr += 1
      } else if (city === "LHR") {
        billsByCompanyCity[company].lhr += 1
      }
    })

    return Object.entries(billsByCompanyCity)
      .map(([company, bills]) => ({
        company,
        khrBills: bills.khr,
        lhrBills: bills.lhr
      }))
      .filter(item => item.khrBills > 0 || item.lhrBills > 0)
      .sort((a, b) => {
        const totalA = a.khrBills + a.lhrBills
        const totalB = b.khrBills + b.lhrBills
        return totalB - totalA
      })
  }, [filteredBills])

  // Calculate top companies by revenue
  const topCompanies = useMemo((): CompanyRevenue[] => {
    const revenueByCompany: { [key: string]: number } = {}

    filteredBills.forEach((bill) => {
      const company = (bill.company as any)?.name || "Unknown"
      const revenue = calculateServiceCharges(bill)
      revenueByCompany[company] = (revenueByCompany[company] || 0) + revenue
    })

    return Object.entries(revenueByCompany)
      .map(([company, revenue]) => ({
        company,
        revenue: Math.round(revenue)
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
  }, [filteredBills])

  // Calculate profit margins for each bill
  const profitMarginData = useMemo((): ProfitMarginData[] => {
    // First, calculate bill counts per month/year/city for prorating monthly expenses
    const billCountsByPeriod: { [key: string]: number } = {}
    
    filteredBills.forEach((bill) => {
      const billDate = new Date(bill.date)
      const billMonth = billDate.getMonth() + 1
      const billYear = billDate.getFullYear()
      const key = `${billMonth}-${billYear}-${bill.city}`
      billCountsByPeriod[key] = (billCountsByPeriod[key] || 0) + 1
    })

    return filteredBills.map((bill) => {
      const companyName = (bill.company as any)?.name || "Unknown"
      const billAmount = bill.total_amount
      
      // Find matching job expense
      const expenseKey = `${bill.bill_no}-${bill.city}`
      const jobExpenseRecord = jobExpenses.find(je => 
        je.bill_number === bill.bill_no && je.city.toLowerCase() === bill.city.toLowerCase()
      )
      
      // Get duty and taxes, job card breakdown
      const dutyAndTaxes = jobExpenseRecord?.duty_and_taxes || 0
      const jobCard = jobExpenseRecord?.job_card || 0
      const jobExpense = dutyAndTaxes + jobCard
      
      // Find company to get GD filing rate
      const company = companies.find(c => c.id === bill.company_id)
      
      // Calculate GD filing based on city
      const isKarachi = bill.city.toLowerCase() === 'karachi'
      const gdFiling = company ? (isKarachi ? company.gd_filing_kar : company.gd_filing_lhr) : 0
      
      // Extract sales tax from bill expenses (only if paid by us)
      const salesTaxExpense = bill.bill_expenses.find(exp => 
        exp.expense_type.toLowerCase().includes('sales') && exp.expense_type.toLowerCase().includes('tax')
      )
      const salesTax = salesTaxExpense?.paid_by_us || 0
      
      // Extract PSW fee from bill expenses (only if paid by us)
      const pswFeeExpense = bill.bill_expenses.find(exp => 
        exp.expense_type.toLowerCase().includes('psw') && exp.expense_type.toLowerCase().includes('fee')
      )
      const pswFee = pswFeeExpense?.paid_by_us || 0
      
      // Calculate gross profit: Bill Amount - Job Expenses (duty and taxes + job card) - GD Filing - Sales Tax - PSW Fee
      const grossProfit = billAmount - jobExpense - gdFiling - salesTax - pswFee
      
      // Get monthly expenses for this bill's month/year and city, prorated by number of bills
      const billDate = new Date(bill.date)
      const billMonth = billDate.getMonth() + 1
      const billYear = billDate.getFullYear()
      const monthlyExpenseData = monthlyExpenses.find(me => 
        me.month === billMonth && me.year === billYear && me.city === bill.city
      )
      const periodKey = `${billMonth}-${billYear}-${bill.city}`
      const billsInPeriod = billCountsByPeriod[periodKey] || 1
      const totalMonthlyExpenses = monthlyExpenseData?.total_expenses || 0
      const monthlyExpensesAmount = totalMonthlyExpenses / billsInPeriod
      
      // Calculate net profit: Gross Profit - Prorated Monthly Expenses
      const netProfit = grossProfit - monthlyExpensesAmount
      
      // Calculate profit margin percentage (based on net profit)
      const profitMargin = billAmount > 0 ? (netProfit / billAmount) * 100 : 0
      
      return {
        billNo: bill.bill_no,
        companyName,
        city: bill.city,
        billAmount,
        jobExpense,
        dutyAndTaxes,
        jobCard,
        gdFiling,
        salesTax,
        pswFee,
        grossProfit,
        monthlyExpenses: monthlyExpensesAmount,
        netProfit,
        profitMargin
      }
    }).sort((a, b) => b.grossProfit - a.grossProfit) // Sort by gross profit descending
  }, [filteredBills, jobExpenses, companies, monthlyExpenses])

  // Calculate summary statistics for profit margins
  const profitSummary = useMemo(() => {
    if (profitMarginData.length === 0) {
      return {
        totalBillAmount: 0,
        totalJobExpenses: 0,
        totalDutyAndTaxes: 0,
        totalJobCard: 0,
        totalGDFiling: 0,
        totalSalesTax: 0,
        totalPswFee: 0,
        totalGrossProfit: 0,
        totalMonthlyExpenses: 0,
        totalNetProfit: 0,
        averageProfitMargin: 0,
        billCount: 0
      }
    }
    
    const totalBillAmount = profitMarginData.reduce((sum, d) => sum + d.billAmount, 0)
    const totalJobExpenses = profitMarginData.reduce((sum, d) => sum + d.jobExpense, 0)
    const totalDutyAndTaxes = profitMarginData.reduce((sum, d) => sum + d.dutyAndTaxes, 0)
    const totalJobCard = profitMarginData.reduce((sum, d) => sum + d.jobCard, 0)
    const totalGDFiling = profitMarginData.reduce((sum, d) => sum + d.gdFiling, 0)
    const totalSalesTax = profitMarginData.reduce((sum, d) => sum + d.salesTax, 0)
    const totalPswFee = profitMarginData.reduce((sum, d) => sum + d.pswFee, 0)
    const totalGrossProfit = profitMarginData.reduce((sum, d) => sum + d.grossProfit, 0)
    const totalMonthlyExpenses = profitMarginData.reduce((sum, d) => sum + d.monthlyExpenses, 0)
    const totalNetProfit = profitMarginData.reduce((sum, d) => sum + d.netProfit, 0)
    const averageProfitMargin = profitMarginData.reduce((sum, d) => sum + d.profitMargin, 0) / profitMarginData.length
    
    return {
      totalBillAmount,
      totalJobExpenses,
      totalDutyAndTaxes,
      totalJobCard,
      totalGDFiling,
      totalSalesTax,
      totalPswFee,
      totalGrossProfit,
      totalMonthlyExpenses,
      totalNetProfit,
      averageProfitMargin,
      billCount: profitMarginData.length
    }
  }, [profitMarginData])

  // Calculate year-over-year comparison
  const yearlyComparison = useMemo(() => {
    const currentYear = parseInt(selectedYear)
    const previousYear = currentYear - 1

    const currentYearBills = bills.filter(
      (bill) => new Date(bill.date).getFullYear() === currentYear
    )
    const previousYearBills = bills.filter(
      (bill) => new Date(bill.date).getFullYear() === previousYear
    )

    const currentRevenue = currentYearBills.reduce((sum, bill) => sum + calculateServiceCharges(bill), 0)
    const previousRevenue = previousYearBills.reduce((sum, bill) => sum + calculateServiceCharges(bill), 0)

    const growth = previousRevenue > 0 
      ? ((currentRevenue - previousRevenue) / previousRevenue) * 100 
      : 0

    return {
      currentYear,
      currentRevenue: Math.round(currentRevenue),
      previousYear,
      previousRevenue: Math.round(previousRevenue),
      growth: Math.round(growth * 10) / 10
    }
  }, [bills, selectedYear])

  // Get available years
  const availableYears = useMemo(() => {
    const years = new Set(bills.map((bill) => new Date(bill.date).getFullYear()))
    return Array.from(years).sort((a, b) => b - a)
  }, [bills])

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  }

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring" as const,
        stiffness: 100
      }
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Professional Header */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-xl bg-white flex items-center justify-center shadow-lg p-2">
                <img src="/logo.png" alt="White Way Logo" className="w-full h-full object-contain" />
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => router.push("/")}
                className="bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/20"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center">
                    <TrendingUp className="h-6 w-6 text-white" />
                  </div>
                  Revenue Analytics
                </h1>
                <p className="text-blue-100 mt-1">Service charges from approved bills in ledger</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex gap-4 bg-white p-4 rounded-xl shadow-md">
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-[180px] bg-white border-gray-200">
                <SelectValue placeholder="Select Year" />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-[180px] bg-white border-gray-200">
                <SelectValue placeholder="Select Month" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                <SelectItem value="1">January</SelectItem>
                <SelectItem value="2">February</SelectItem>
                <SelectItem value="3">March</SelectItem>
                <SelectItem value="4">April</SelectItem>
                <SelectItem value="5">May</SelectItem>
                <SelectItem value="6">June</SelectItem>
                <SelectItem value="7">July</SelectItem>
                <SelectItem value="8">August</SelectItem>
                <SelectItem value="9">September</SelectItem>
                <SelectItem value="10">October</SelectItem>
                <SelectItem value="11">November</SelectItem>
                <SelectItem value="12">December</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </motion.div>

        {/* Info message if no data */}
        {bills.length === 0 && (
          <Card className="mb-8 border-yellow-200 bg-yellow-50">
            <CardContent className="flex items-center gap-4 p-6">
              <AlertCircle className="h-8 w-8 text-yellow-600" />
              <div>
                <p className="font-medium text-yellow-900">No data available yet</p>
                <p className="text-sm text-yellow-700">
                  Please approve some bills from the Bills tab. Only bills with status "sent" (approved in ledger) will appear here.
                  The system will automatically extract service charges from each bill's expenses.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Key Metrics */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
        >
          <motion.div variants={itemVariants}>
            <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-100">Total Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <div className="text-3xl font-bold">
                    PKR {totalRevenue.toLocaleString()}
                  </div>
                  <DollarSign className="h-8 w-8 text-blue-200" />
                </div>
                <p className="text-xs text-blue-100 mt-2">
                  From {filteredBills.length} of {bills.length} total bills
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white border-0 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-green-100">Average per Bill</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <div className="text-3xl font-bold">
                    PKR {filteredBills.length > 0 ? Math.round(totalRevenue / filteredBills.length).toLocaleString() : 0}
                  </div>
                  <Activity className="h-8 w-8 text-green-200" />
                </div>
                <p className="text-xs text-green-100 mt-2">
                  Per bill revenue average
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white border-0 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-purple-100">Year Growth</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <div className="text-3xl font-bold">
                    {yearlyComparison.growth > 0 ? "+" : ""}{yearlyComparison.growth}%
                  </div>
                  <TrendingUp className="h-8 w-8 text-purple-200" />
                </div>
                <p className="text-xs text-purple-100 mt-2">
                  vs {yearlyComparison.previousYear}
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white border-0 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-orange-100">Bills in Period</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <div className="text-3xl font-bold">
                    {filteredBills.length}
                  </div>
                  <Calendar className="h-8 w-8 text-orange-200" />
                </div>
                <p className="text-xs text-orange-100 mt-2">
                  {selectedMonth !== "all" ? "This month" : "This year"} • Total: {bills.length} bills
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>

        {/* Charts Section */}
        <Tabs defaultValue="monthly" className="space-y-6">
          <TabsList className="bg-white shadow-md rounded-xl p-1.5">
            <TabsTrigger value="monthly">Monthly Trends</TabsTrigger>
            <TabsTrigger value="cities">City Breakdown</TabsTrigger>
            <TabsTrigger value="companies">Top Companies</TabsTrigger>
            <TabsTrigger value="comparison">Year Comparison</TabsTrigger>
            <TabsTrigger value="profit">Profit Margin</TabsTrigger>
            <TabsTrigger value="expenses">Monthly Expenses</TabsTrigger>
          </TabsList>

          {/* Monthly Trends */}
          <TabsContent value="monthly">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="shadow-elevated card-hover-effect bg-white">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <BarChart3 className="h-5 w-5 text-primary" />
                        Revenue Trend
                      </CardTitle>
                      <CardDescription>
                        Service charges revenue {selectedMonth !== "all" && viewMode === "daily" ? "by day (cumulative)" : "by month"}
                      </CardDescription>
                    </div>
                    {selectedMonth !== "all" && (
                      <Select value={viewMode} onValueChange={(val: any) => setViewMode(val)}>
                        <SelectTrigger className="w-[180px] bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly View</SelectItem>
                          <SelectItem value="daily">Daily View</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {bills.length === 0 ? (
                    <div className="text-center py-12">
                      <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2">No approved bills found</p>
                      <p className="text-sm text-gray-500">
                        Approve bills with service charges to see revenue analytics
                      </p>
                    </div>
                  ) : selectedMonth !== "all" && viewMode === "daily" ? (
                    <>
                      <ResponsiveContainer width="100%" height={400}>
                        <AreaChart data={dailyRevenue}>
                          <defs>
                            <linearGradient id="colorCumulative" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0088FE" stopOpacity={0.8}/>
                              <stop offset="95%" stopColor="#0088FE" stopOpacity={0.2}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            label={{ value: 'Day of Month', position: 'insideBottom', offset: -5 }}
                          />
                          <YAxis />
                          <Tooltip 
                            formatter={(value: number) => [`PKR ${value.toLocaleString()}`, '']}
                            contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                          />
                          <Legend />
                          <Area 
                            type="monotone" 
                            dataKey="cumulative" 
                            stroke="#0088FE" 
                            strokeWidth={2}
                            fillOpacity={1} 
                            fill="url(#colorCumulative)" 
                            name="Cumulative Revenue (PKR)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>

                      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div>
                            <p className="text-sm text-gray-600">Month Total</p>
                            <p className="text-2xl font-bold text-blue-900">
                              PKR {dailyRevenue.length > 0 ? dailyRevenue[dailyRevenue.length - 1].cumulative.toLocaleString() : 0}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Days with Revenue</p>
                            <p className="text-2xl font-bold text-blue-900">
                              {dailyRevenue.filter((d: any) => d.revenue > 0).length}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600">Daily Average</p>
                            <p className="text-2xl font-bold text-blue-900">
                              PKR {dailyRevenue.length > 0 ? Math.round(dailyRevenue[dailyRevenue.length - 1].cumulative / dailyRevenue.length).toLocaleString() : 0}
                            </p>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={400}>
                        <AreaChart data={monthlyRevenue}>
                          <defs>
                            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0088FE" stopOpacity={0.8}/>
                              <stop offset="95%" stopColor="#0088FE" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="month" />
                          <YAxis />
                          <Tooltip 
                            formatter={(value: number) => [`PKR ${value.toLocaleString()}`, 'Revenue']}
                            contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                          />
                          <Legend />
                          <Area 
                            type="monotone" 
                            dataKey="revenue" 
                            stroke="#0088FE" 
                            strokeWidth={2}
                            fillOpacity={1} 
                            fill="url(#colorRevenue)" 
                            name="Revenue (PKR)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>

                      {monthlyRevenue.length > 0 && (
                        <div className="mt-6 overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b">
                                <th className="text-left p-2">Month</th>
                                <th className="text-right p-2">Revenue</th>
                                <th className="text-right p-2">Bills</th>
                                <th className="text-right p-2">Avg/Bill</th>
                              </tr>
                            </thead>
                            <tbody>
                              {monthlyRevenue.map((item, index) => (
                                <tr key={index} className="border-b hover:bg-gray-50">
                                  <td className="p-2 font-medium">{item.month}</td>
                                  <td className="text-right p-2">PKR {item.revenue.toLocaleString()}</td>
                                  <td className="text-right p-2">{item.billCount}</td>
                                  <td className="text-right p-2">
                                    PKR {Math.round(item.revenue / item.billCount).toLocaleString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* City Breakdown */}
          <TabsContent value="cities">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="shadow-lg">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <PieChartIcon className="h-5 w-5" />
                        Revenue by City
                      </CardTitle>
                      <CardDescription>Distribution across locations</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {cityRevenue.length === 0 ? (
                        <div className="text-center py-12">
                          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                          <p className="text-gray-600">No city data available</p>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height={350}>
                          <PieChart>
                            <Pie
                              data={cityRevenue}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              label={({ city, percentage }) => `${city}: ${percentage}%`}
                              outerRadius={120}
                              fill="#8884d8"
                              dataKey="revenue"
                            >
                              {cityRevenue.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip 
                              formatter={(value: number) => `PKR ${value.toLocaleString()}`}
                              contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  <Card className="shadow-elevated card-hover-effect bg-white">
                    <CardHeader>
                      <CardTitle>City Performance</CardTitle>
                      <CardDescription>Detailed breakdown by location</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {cityRevenue.length === 0 ? (
                        <div className="text-center py-12">
                          <p className="text-gray-600">No data to display</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {cityRevenue.map((item, index) => (
                            <motion.div
                              key={item.city}
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.1 }}
                              className="space-y-2"
                            >
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{item.city}</span>
                                  <Badge variant="secondary" className="text-xs">
                                    {item.billCount} {item.billCount === 1 ? 'bill' : 'bills'}
                                  </Badge>
                                </div>
                                <span className="text-sm text-gray-600">
                                  PKR {item.revenue.toLocaleString()}
                                </span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${item.percentage}%` }}
                                  transition={{ duration: 1, delay: index * 0.1 }}
                                  className="h-2 rounded-full"
                                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                                />
                              </div>
                              <div className="text-xs text-gray-500">
                                {item.percentage}% of total revenue
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Company City Breakdown */}
                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5" />
                      Company Distribution by City
                    </CardTitle>
                    <CardDescription>Bills count in KHR and LHR for each company</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {companyCityBills.length === 0 ? (
                      <div className="text-center py-12">
                        <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No company data available</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left py-3 px-4 font-semibold">Company</th>
                              <th className="text-center py-3 px-4 font-semibold">Bills in KHR</th>
                              <th className="text-center py-3 px-4 font-semibold">Bills in LHR</th>
                            </tr>
                          </thead>
                          <tbody>
                            {companyCityBills.map((item, index) => (
                              <motion.tr
                                key={item.company}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.05 }}
                                className="border-b hover:bg-gray-50"
                              >
                                <td className="py-3 px-4 font-medium">{item.company}</td>
                                <td className="text-center py-3 px-4">
                                  <Badge 
                                    variant={item.khrBills > 0 ? "default" : "outline"}
                                    className={item.khrBills > 0 ? "bg-emerald-500 hover:bg-emerald-600" : ""}
                                  >
                                    {item.khrBills}
                                  </Badge>
                                </td>
                                <td className="text-center py-3 px-4">
                                  <Badge 
                                    variant={item.lhrBills > 0 ? "default" : "outline"}
                                    className={item.lhrBills > 0 ? "bg-blue-500 hover:bg-blue-600" : ""}
                                  >
                                    {item.lhrBills}
                                  </Badge>
                                </td>
                              </motion.tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          </TabsContent>

          {/* Top Companies */}
          <TabsContent value="companies">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="shadow-elevated card-hover-effect bg-white">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    Top 10 Companies by Revenue
                  </CardTitle>
                  <CardDescription>Highest revenue-generating clients from service charges</CardDescription>
                </CardHeader>
                <CardContent>
                  {topCompanies.length === 0 ? (
                    <div className="text-center py-12">
                      <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2">No company data available</p>
                      <p className="text-sm text-gray-500">
                        Approve bills to see company revenue rankings
                      </p>
                    </div>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={500}>
                        <BarChart data={topCompanies}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="company" angle={-45} textAnchor="end" height={120} />
                          <YAxis />
                          <Tooltip 
                            formatter={(value: number) => [`PKR ${value.toLocaleString()}`, 'Revenue']}
                            contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                          />
                          <Legend />
                          <Bar dataKey="revenue" name="Revenue (PKR)" radius={[8, 8, 0, 0]}>
                            {topCompanies.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>

                      <div className="mt-6 overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left p-2">Rank</th>
                              <th className="text-left p-2">Company</th>
                              <th className="text-right p-2">Revenue</th>
                              <th className="text-right p-2">% of Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topCompanies.map((company, index) => (
                              <tr key={index} className="border-b hover:bg-gray-50">
                                <td className="p-2">
                                  <Badge variant="outline">#{index + 1}</Badge>
                                </td>
                                <td className="p-2 font-medium">{company.company}</td>
                                <td className="text-right p-2">PKR {company.revenue.toLocaleString()}</td>
                                <td className="text-right p-2">
                                  {totalRevenue > 0 ? ((company.revenue / totalRevenue) * 100).toFixed(1) : 0}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* Year Comparison */}
          <TabsContent value="comparison">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle>Year-over-Year Comparison</CardTitle>
                    <CardDescription>Revenue growth analysis</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart
                        data={[
                          { year: yearlyComparison.previousYear.toString(), revenue: yearlyComparison.previousRevenue },
                          { year: yearlyComparison.currentYear.toString(), revenue: yearlyComparison.currentRevenue }
                        ]}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="year" />
                        <YAxis />
                        <Tooltip 
                          formatter={(value: number) => `PKR ${value.toLocaleString()}`}
                          contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                        />
                        <Bar dataKey="revenue" fill="#8884d8" radius={[8, 8, 0, 0]}>
                          <Cell fill="#82ca9d" />
                          <Cell fill="#0088FE" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>

                    <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-gray-600">Growth Rate</p>
                          <p className="text-3xl font-bold text-gray-900">
                            {yearlyComparison.growth > 0 ? "+" : ""}{yearlyComparison.growth}%
                          </p>
                        </div>
                        <div className={`text-4xl ${yearlyComparison.growth >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                          {yearlyComparison.growth >= 0 ? '📈' : '📉'}
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Compared to {yearlyComparison.previousYear}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle>Detailed Comparison</CardTitle>
                    <CardDescription>Side-by-side metrics</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      <div className="p-4 bg-gray-50 rounded-lg">
                        <p className="text-sm text-gray-600 mb-2">{yearlyComparison.previousYear}</p>
                        <p className="text-2xl font-bold text-gray-900">
                          PKR {yearlyComparison.previousRevenue.toLocaleString()}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Total revenue from service charges
                        </p>
                      </div>

                      <div className="p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
                        <p className="text-sm text-blue-600 mb-2">{yearlyComparison.currentYear} (Current)</p>
                        <p className="text-2xl font-bold text-blue-900">
                          PKR {yearlyComparison.currentRevenue.toLocaleString()}
                        </p>
                        <p className="text-xs text-blue-600 mt-1">
                          Total revenue from service charges
                        </p>
                      </div>

                      <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg">
                        <p className="text-sm text-green-600 mb-2">Revenue Difference</p>
                        <p className="text-2xl font-bold text-green-900">
                          PKR {Math.abs(yearlyComparison.currentRevenue - yearlyComparison.previousRevenue).toLocaleString()}
                        </p>
                        <p className="text-xs text-green-600 mt-1">
                          {yearlyComparison.currentRevenue > yearlyComparison.previousRevenue ? 'Increase' : 'Decrease'} from previous year
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          </TabsContent>

          {/* Profit Margin Analysis */}
          <TabsContent value="profit">
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <motion.div variants={itemVariants}>
                  <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Total Bill Amount</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalBillAmount.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Job Expenses</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalJobExpenses.toLocaleString()}</div>
                      <div className="text-xs mt-1 opacity-90">Duty & Taxes: {profitSummary.totalDutyAndTaxes.toLocaleString()} | Job Card: {profitSummary.totalJobCard.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white">
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">GD Filing</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalGDFiling.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className="bg-gradient-to-br from-pink-500 to-pink-600 text-white">
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Sales Tax</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalSalesTax.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white">
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">PSW Fee</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalPswFee.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className={`bg-gradient-to-br ${profitSummary.totalGrossProfit >= 0 ? 'from-green-500 to-green-600' : 'from-red-500 to-red-600'} text-white`}>
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Gross Profit</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalGrossProfit.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className="bg-gradient-to-br from-indigo-500 to-indigo-600 text-white">
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Monthly Expenses</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalMonthlyExpenses.toLocaleString()}</div>
                      <div className="text-xs mt-1 opacity-90">Total monthly operating expenses</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className={`bg-gradient-to-br ${profitSummary.totalNetProfit >= 0 ? 'from-emerald-500 to-emerald-600' : 'from-red-500 to-red-600'} text-white`}>
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Net Profit</div>
                      <div className="text-2xl font-bold">PKR {profitSummary.totalNetProfit.toLocaleString()}</div>
                    </CardContent>
                  </Card>
                </motion.div>
                
                <motion.div variants={itemVariants}>
                  <Card className={`bg-gradient-to-br ${profitSummary.averageProfitMargin >= 0 ? 'from-teal-500 to-teal-600' : 'from-yellow-500 to-yellow-600'} text-white`}>
                    <CardContent className="pt-6">
                      <div className="text-sm font-medium mb-1">Avg Margin %</div>
                      <div className="text-2xl font-bold">{profitSummary.averageProfitMargin.toFixed(2)}%</div>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* Detailed Table */}
              <Card className="shadow-lg">
                <CardHeader>
                  <CardTitle>Bill-wise Profit Analysis</CardTitle>
                  <CardDescription>
                    Showing {profitMarginData.length} bills | Formula: Gross Profit = Bill Amount - Job Expenses - GD Filing - Sales Tax - PSW Fee
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {profitMarginData.length === 0 ? (
                    <div className="text-center py-12">
                      <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">No data available for the selected period</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-gray-100 border-b-2">
                          <tr>
                            <th className="px-4 py-3 text-left font-semibold">Bill No</th>
                            <th className="px-4 py-3 text-left font-semibold">Company</th>
                            <th className="px-4 py-3 text-left font-semibold">City</th>
                            <th className="px-4 py-3 text-right font-semibold text-blue-600">Bill Amount</th>
                            <th className="px-4 py-3 text-right font-semibold text-orange-600">Duty & Taxes</th>
                            <th className="px-4 py-3 text-right font-semibold text-orange-600">Job Card</th>
                            <th className="px-4 py-3 text-right font-semibold text-orange-600">Total Job Exp</th>
                            <th className="px-4 py-3 text-right font-semibold text-purple-600">GD Filing</th>
                            <th className="px-4 py-3 text-right font-semibold text-pink-600">Sales Tax</th>
                            <th className="px-4 py-3 text-right font-semibold text-amber-600">PSW Fee</th>
                            <th className="px-4 py-3 text-right font-semibold text-lime-600">Gross Profit</th>
                            <th className="px-4 py-3 text-right font-semibold text-teal-600">Margin %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {profitMarginData.map((row, index) => (
                            <tr key={index} className="border-b hover:bg-gray-50">
                              <td className="px-4 py-3 font-medium">{row.billNo}</td>
                              <td className="px-4 py-3">{row.companyName}</td>
                              <td className="px-4 py-3">
                                <Badge variant="outline">{row.city}</Badge>
                              </td>
                              <td className="px-4 py-3 text-right text-blue-600 font-semibold">
                                PKR {row.billAmount.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-orange-600">
                                PKR {row.dutyAndTaxes.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-orange-600">
                                PKR {row.jobCard.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-orange-600 font-semibold">
                                PKR {row.jobExpense.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-purple-600">
                                PKR {row.gdFiling.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-pink-600">
                                PKR {row.salesTax.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-amber-600">
                                PKR {row.pswFee.toLocaleString()}
                              </td>
                              <td className={`px-4 py-3 text-right font-semibold ${row.grossProfit >= 0 ? 'text-lime-600' : 'text-red-600'}`}>
                                PKR {row.grossProfit.toLocaleString()}
                              </td>
                              <td className={`px-4 py-3 text-right font-bold ${row.profitMargin >= 0 ? 'text-teal-600' : 'text-yellow-600'}`}>
                                {row.profitMargin.toFixed(2)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="sticky bottom-0 bg-gray-100 border-t-2 font-bold">
                          <tr>
                            <td colSpan={3} className="px-4 py-3">TOTAL ({profitSummary.billCount} bills)</td>
                            <td className="px-4 py-3 text-right text-blue-600">PKR {profitSummary.totalBillAmount.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-orange-600">PKR {profitSummary.totalDutyAndTaxes.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-orange-600">PKR {profitSummary.totalJobCard.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-orange-600">PKR {profitSummary.totalJobExpenses.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-purple-600">PKR {profitSummary.totalGDFiling.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-pink-600">PKR {profitSummary.totalSalesTax.toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-amber-600">PKR {profitSummary.totalPswFee.toLocaleString()}</td>
                            <td className={`px-4 py-3 text-right ${profitSummary.totalGrossProfit >= 0 ? 'text-lime-600' : 'text-red-600'}`}>
                              PKR {profitSummary.totalGrossProfit.toLocaleString()}
                            </td>
                            <td className={`px-4 py-3 text-right ${profitSummary.averageProfitMargin >= 0 ? 'text-teal-600' : 'text-yellow-600'}`}>
                              {profitSummary.averageProfitMargin.toFixed(2)}%
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Net Profit Chart */}
              <Card className="shadow-lg mt-6">
                <CardHeader>
                  <CardTitle>Net Profit Trend</CardTitle>
                  <CardDescription>Monthly net profit after deducting all expenses</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={profitMarginData.slice(0, 20)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis 
                        dataKey="billNo" 
                        angle={-45} 
                        textAnchor="end" 
                        height={80}
                        fontSize={12}
                      />
                      <YAxis />
                      <Tooltip 
                        formatter={(value: number) => [`PKR ${value.toLocaleString()}`, 'Net Profit']}
                        contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                      />
                      <Legend />
                      <Bar dataKey="netProfit" name="Net Profit (PKR)" radius={[4, 4, 0, 0]}>
                        {profitMarginData.slice(0, 20).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.netProfit >= 0 ? '#10B981' : '#EF4444'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* Monthly Expenses Management */}
          <TabsContent value="expenses">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="shadow-lg">
                <CardHeader>
                  <CardTitle>Monthly Expenses Management</CardTitle>
                  <CardDescription>
                    Manage monthly operating expenses that are deducted from gross profit to calculate net profit
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Month/Year Selector */}
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div>
                      <Label htmlFor="expense-month">Month</Label>
                      <Select value={selectedExpenseMonth.toString()} onValueChange={(value) => setSelectedExpenseMonth(parseInt(value))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">January</SelectItem>
                          <SelectItem value="2">February</SelectItem>
                          <SelectItem value="3">March</SelectItem>
                          <SelectItem value="4">April</SelectItem>
                          <SelectItem value="5">May</SelectItem>
                          <SelectItem value="6">June</SelectItem>
                          <SelectItem value="7">July</SelectItem>
                          <SelectItem value="8">August</SelectItem>
                          <SelectItem value="9">September</SelectItem>
                          <SelectItem value="10">October</SelectItem>
                          <SelectItem value="11">November</SelectItem>
                          <SelectItem value="12">December</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="expense-year">Year</Label>
                      <Select value={selectedExpenseYear.toString()} onValueChange={(value) => setSelectedExpenseYear(parseInt(value))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="2024">2024</SelectItem>
                          <SelectItem value="2025">2025</SelectItem>
                          <SelectItem value="2026">2026</SelectItem>
                          <SelectItem value="2027">2027</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Karachi Expenses */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Karachi Office</CardTitle>
                        <CardDescription>Total monthly expenses</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <Label htmlFor="kar-total">Total Expenses (PKR)</Label>
                          <Input
                            id="kar-total"
                            type="number"
                            value={expenseFormData.kar_total_expenses}
                            onChange={(e) => setExpenseFormData(prev => ({ ...prev, kar_total_expenses: parseFloat(e.target.value) || 0 }))}
                            placeholder="0"
                          />
                        </div>
                        <div className="p-3 bg-blue-50 rounded-lg">
                          <p className="text-sm text-blue-700">
                            <strong>Total: PKR {expenseFormData.kar_total_expenses.toLocaleString()}</strong>
                          </p>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Lahore Expenses */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Lahore Office</CardTitle>
                        <CardDescription>Detailed expense breakdown</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="lhr-electricity">Electricity</Label>
                            <Input
                              id="lhr-electricity"
                              type="number"
                              value={expenseFormData.lhr_electricity}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_electricity: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <Label htmlFor="lhr-telephone">Telephone</Label>
                            <Input
                              id="lhr-telephone"
                              type="number"
                              value={expenseFormData.lhr_telephone}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_telephone: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <Label htmlFor="lhr-entertainment">Entertainment</Label>
                            <Input
                              id="lhr-entertainment"
                              type="number"
                              value={expenseFormData.lhr_entertainment}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_entertainment: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <Label htmlFor="lhr-marketing">Marketing</Label>
                            <Input
                              id="lhr-marketing"
                              type="number"
                              value={expenseFormData.lhr_marketing}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_marketing: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <Label htmlFor="lhr-conveyance">Conveyance</Label>
                            <Input
                              id="lhr-conveyance"
                              type="number"
                              value={expenseFormData.lhr_conveyance}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_conveyance: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <Label htmlFor="lhr-salary">Salary</Label>
                            <Input
                              id="lhr-salary"
                              type="number"
                              value={expenseFormData.lhr_salary}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_salary: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                          <div className="col-span-2">
                            <Label htmlFor="lhr-house">House Expense</Label>
                            <Input
                              id="lhr-house"
                              type="number"
                              value={expenseFormData.lhr_house}
                              onChange={(e) => setExpenseFormData(prev => ({ ...prev, lhr_house: parseFloat(e.target.value) || 0 }))}
                              placeholder="0"
                            />
                          </div>
                        </div>
                        <div className="p-3 bg-green-50 rounded-lg">
                          <p className="text-sm text-green-700">
                            <strong>Total: PKR {(
                              expenseFormData.lhr_electricity +
                              expenseFormData.lhr_telephone +
                              expenseFormData.lhr_entertainment +
                              expenseFormData.lhr_marketing +
                              expenseFormData.lhr_conveyance +
                              expenseFormData.lhr_salary +
                              expenseFormData.lhr_house
                            ).toLocaleString()}</strong>
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Save Button */}
                  <div className="mt-6 flex justify-end">
                    <Button 
                      onClick={saveMonthlyExpenses} 
                      disabled={savingExpenses}
                      className="px-8"
                    >
                      {savingExpenses ? 'Saving...' : 'Save Expenses'}
                    </Button>
                  </div>

                  {/* Summary */}
                  <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                    <h3 className="font-semibold mb-2">Total Monthly Expenses</h3>
                    <div className="text-center">
                      <span className="text-2xl font-bold text-gray-900">
                        PKR {(
                          expenseFormData.kar_total_expenses +
                          expenseFormData.lhr_electricity +
                          expenseFormData.lhr_telephone +
                          expenseFormData.lhr_entertainment +
                          expenseFormData.lhr_marketing +
                          expenseFormData.lhr_conveyance +
                          expenseFormData.lhr_salary +
                          expenseFormData.lhr_house
                        ).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>

        {/* All-Time Statistics */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-8"
        >
          <Card className="shadow-lg bg-gradient-to-br from-indigo-50 to-purple-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                All-Time Statistics
              </CardTitle>
              <CardDescription>Lifetime revenue from all approved bills</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Revenue</p>
                  <p className="text-3xl font-bold text-gray-900">
                    PKR {bills.reduce((sum, bill) => sum + calculateServiceCharges(bill), 0).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Bills</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {bills.length}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Average Revenue/Bill</p>
                  <p className="text-3xl font-bold text-gray-900">
                    PKR {bills.length > 0 ? Math.round(bills.reduce((sum, bill) => sum + calculateServiceCharges(bill), 0) / bills.length).toLocaleString() : 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
