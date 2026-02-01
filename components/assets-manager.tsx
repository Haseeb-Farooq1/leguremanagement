"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import { 
  TrendingUp, 
  Plus, 
  Trash2,
  ArrowLeft,
  DollarSign,
  Calendar,
  Wallet,
  Users,
  Shield,
  HandCoins,
  AlertTriangle
} from "lucide-react"
import { motion } from "framer-motion"
import { useRouter } from "next/navigation"

interface LoanEntry {
  id: string
  description: string
  amount: number
}

interface LiabilityEntry {
  id: string
  description: string
  amount: number
}

interface MonthlyAssets {
  id?: string
  month: number
  year: number
  bank_balance: number
  outstandings: number
  shipping_security: number
  total_loans: number
  total_assets: number
  total_liabilities: number
  net_assets: number
}

export function AssetsManager() {
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createClient()

  // Selected month/year
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())

  // Assets data
  const [bankBalance, setBankBalance] = useState(0)
  const [outstandings, setOutstandings] = useState(0)
  const [shippingSecurity, setShippingSecurity] = useState(0)

  // Loans and liabilities
  const [loans, setLoans] = useState<LoanEntry[]>([])
  const [liabilities, setLiabilities] = useState<LiabilityEntry[]>([])

  // New entry forms
  const [newLoanDescription, setNewLoanDescription] = useState("")
  const [newLoanAmount, setNewLoanAmount] = useState("")
  const [newLiabilityDescription, setNewLiabilityDescription] = useState("")
  const [newLiabilityAmount, setNewLiabilityAmount] = useState("")

  // Loading state
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  // Fetch data when month/year changes
  useEffect(() => {
    fetchMonthlyData()
  }, [selectedMonth, selectedYear])

  const fetchMonthlyData = async () => {
    setLoading(true)
    try {
      // Fetch loans
      const { data: loansData, error: loansError } = await supabase
        .from('asset_loans')
        .select('*')
        .eq('month', selectedMonth)
        .eq('year', selectedYear)
        .order('created_at', { ascending: true })

      if (loansError && loansError.code !== 'PGRST116') {
        console.error('Error fetching loans:', loansError)
      }

      // Fetch liabilities
      const { data: liabilitiesData, error: liabilitiesError } = await supabase
        .from('asset_liabilities')
        .select('*')
        .eq('month', selectedMonth)
        .eq('year', selectedYear)
        .order('created_at', { ascending: true })

      if (liabilitiesError && liabilitiesError.code !== 'PGRST116') {
        console.error('Error fetching liabilities:', liabilitiesError)
      }

      // Fetch monthly assets summary
      const { data: assetsData, error: assetsError } = await supabase
        .from('monthly_assets')
        .select('*')
        .eq('month', selectedMonth)
        .eq('year', selectedYear)
        .single()

      if (assetsError && assetsError.code !== 'PGRST116') {
        console.error('Error fetching assets:', assetsError)
      }

      setLoans(loansData || [])
      setLiabilities(liabilitiesData || [])

      if (assetsData) {
        setBankBalance(assetsData.bank_balance || 0)
        setOutstandings(assetsData.outstandings || 0)
        setShippingSecurity(assetsData.shipping_security || 0)
      } else {
        setBankBalance(0)
        setShippingSecurity(0)
      }
    } catch (error) {
      console.error('Error fetching monthly data:', error)
    } finally {
      setLoading(false)
    }
  }



  const addLoan = async () => {
    if (!newLoanDescription.trim() || !newLoanAmount) {
      toast({
        title: "Error",
        description: "Please enter both description and amount",
        variant: "destructive"
      })
      return
    }

    try {
      const { data, error } = await supabase
        .from('asset_loans')
        .insert({
          month: selectedMonth,
          year: selectedYear,
          description: newLoanDescription,
          amount: parseFloat(newLoanAmount)
        })
        .select()
        .single()

      if (error) throw error

      // Add to local state instead of refetching
      setLoans([...loans, data])

      toast({
        title: "Success",
        description: "Loan entry added successfully"
      })

      setNewLoanDescription("")
      setNewLoanAmount("")
    } catch (error) {
      console.error('Error adding loan:', error)
      toast({
        title: "Error",
        description: "Failed to add loan entry",
        variant: "destructive"
      })
    }
  }

  const deleteLoan = async (id: string) => {
    try {
      const { error } = await supabase
        .from('asset_loans')
        .delete()
        .eq('id', id)

      if (error) throw error

      // Remove from local state instead of refetching
      setLoans(loans.filter(loan => loan.id !== id))

      toast({
        title: "Success",
        description: "Loan entry deleted"
      })
    } catch (error) {
      console.error('Error deleting loan:', error)
      toast({
        title: "Error",
        description: "Failed to delete loan entry",
        variant: "destructive"
      })
    }
  }

  const addLiability = async () => {
    if (!newLiabilityDescription.trim() || !newLiabilityAmount) {
      toast({
        title: "Error",
        description: "Please enter both description and amount",
        variant: "destructive"
      })
      return
    }

    try {
      const { data, error } = await supabase
        .from('asset_liabilities')
        .insert({
          month: selectedMonth,
          year: selectedYear,
          description: newLiabilityDescription,
          amount: parseFloat(newLiabilityAmount)
        })
        .select()
        .single()

      if (error) throw error

      // Add to local state instead of refetching
      setLiabilities([...liabilities, data])

      toast({
        title: "Success",
        description: "Liability entry added successfully"
      })

      setNewLiabilityDescription("")
      setNewLiabilityAmount("")
    } catch (error) {
      console.error('Error adding liability:', error)
      toast({
        title: "Error",
        description: "Failed to add liability entry",
        variant: "destructive"
      })
    }
  }

  const deleteLiability = async (id: string) => {
    try {
      const { error } = await supabase
        .from('asset_liabilities')
        .delete()
        .eq('id', id)

      if (error) throw error

      // Remove from local state instead of refetching
      setLiabilities(liabilities.filter(liability => liability.id !== id))

      toast({
        title: "Success",
        description: "Liability entry deleted"
      })
    } catch (error) {
      console.error('Error deleting liability:', error)
      toast({
        title: "Error",
        description: "Failed to delete liability entry",
        variant: "destructive"
      })
    }
  }

  const saveMonthlyAssets = async () => {
    setSaving(true)
    try {
      const totalLoans = loans.reduce((sum, loan) => sum + loan.amount, 0)
      const totalLiabilities = liabilities.reduce((sum, liability) => sum + liability.amount, 0)
      const totalAssets = bankBalance + outstandings + shippingSecurity + totalLoans
      const netAssets = totalAssets - totalLiabilities

      const assetsData = {
        month: selectedMonth,
        year: selectedYear,
        bank_balance: bankBalance,
        outstandings: outstandings,
        shipping_security: shippingSecurity,
        total_loans: totalLoans,
        total_assets: totalAssets,
        total_liabilities: totalLiabilities,
        net_assets: netAssets
      }

      const { error } = await supabase
        .from('monthly_assets')
        .upsert(assetsData, {
          onConflict: 'month,year'
        })

      if (error) throw error

      toast({
        title: "Success",
        description: "Monthly assets saved successfully"
      })

      fetchMonthlyData()
    } catch (error) {
      console.error('Error saving assets:', error)
      toast({
        title: "Error",
        description: "Failed to save monthly assets",
        variant: "destructive"
      })
    } finally {
      setSaving(false)
    }
  }

  // Calculate totals
  const totalLoans = loans.reduce((sum, loan) => sum + loan.amount, 0)
  const totalLiabilities = liabilities.reduce((sum, liability) => sum + liability.amount, 0)
  const totalAssets = bankBalance + outstandings + shippingSecurity + totalLoans
  const netAssets = totalAssets - totalLiabilities

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ]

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
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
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
                    <Wallet className="h-6 w-6 text-white" />
                  </div>
                  Total Assets Management
                </h1>
                <p className="text-blue-100 mt-1">Track monthly assets, liabilities, and net worth</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">

      {/* Month/Year Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Select Period
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 max-w-md">
            <div>
              <Label htmlFor="month">Month</Label>
              <Select value={selectedMonth.toString()} onValueChange={(value) => setSelectedMonth(parseInt(value))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {monthNames.map((name, index) => (
                    <SelectItem key={index + 1} value={(index + 1).toString()}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="year">Year</Label>
              <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024">2024</SelectItem>
                  <SelectItem value="2025">2025</SelectItem>
                  <SelectItem value="2026">2026</SelectItem>
                  <SelectItem value="2027">2027</SelectItem>
                  <SelectItem value="2028">2028</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Viewing: <strong>{monthNames[selectedMonth - 1]} {selectedYear}</strong>
          </p>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading data...</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-6"
        >
          {/* Assets Section */}
          <motion.div variants={itemVariants}>
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-green-600" />
                  Assets
                </CardTitle>
                <CardDescription>Fixed assets and receivables</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Fixed Assets */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="bank-balance" className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Bank Balance
                    </Label>
                    <Input
                      id="bank-balance"
                      type="number"
                      value={bankBalance}
                      onChange={(e) => setBankBalance(parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="outstandings" className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Outstandings (Parties Balance)
                    </Label>
                    <Input
                      id="outstandings"
                      type="number"
                      value={outstandings}
                      onChange={(e) => setOutstandings(parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="shipping-security" className="flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      Shipping Security
                    </Label>
                    <Input
                      id="shipping-security"
                      type="number"
                      value={shippingSecurity}
                      onChange={(e) => setShippingSecurity(parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      className="mt-1"
                    />
                  </div>
                </div>

                {/* Loans to Others */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold flex items-center gap-2">
                      <HandCoins className="h-5 w-5" />
                      Loan to Others
                    </Label>
                    <div className="text-sm font-medium text-blue-600">
                      Total: PKR {totalLoans.toLocaleString()}
                    </div>
                  </div>

                  {/* Loans Table */}
                  {loans.length > 0 && (
                    <div className="border rounded-lg overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Description</TableHead>
                            <TableHead className="text-right">Amount (PKR)</TableHead>
                            <TableHead className="w-16"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {loans.map((loan) => (
                            <TableRow key={loan.id}>
                              <TableCell>{loan.description}</TableCell>
                              <TableCell className="text-right font-medium">
                                {loan.amount.toLocaleString()}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteLoan(loan.id)}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {/* Add New Loan */}
                  <div className="flex gap-2">
                    <Input
                      placeholder="Description (e.g., Loan to ABC Company)"
                      value={newLoanDescription}
                      onChange={(e) => setNewLoanDescription(e.target.value)}
                      className="flex-1"
                    />
                    <Input
                      type="number"
                      placeholder="Amount"
                      value={newLoanAmount}
                      onChange={(e) => setNewLoanAmount(e.target.value)}
                      className="w-40"
                    />
                    <Button onClick={addLoan} className="gap-2">
                      <Plus className="h-4 w-4" />
                      Add
                    </Button>
                  </div>
                </div>

                {/* Total Assets Summary */}
                <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border-2 border-green-200">
                  <div className="text-sm text-green-700 mb-1">Total Assets</div>
                  <div className="text-3xl font-bold text-green-900">
                    PKR {totalAssets.toLocaleString()}
                  </div>
                  <div className="text-xs text-green-600 mt-2 space-y-1">
                    <div>Bank: {bankBalance.toLocaleString()} + Outstandings: {outstandings.toLocaleString()}</div>
                    <div>Shipping Security: {shippingSecurity.toLocaleString()} + Loans: {totalLoans.toLocaleString()}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Liabilities Section */}
          <motion.div variants={itemVariants}>
            <Card className="shadow-lg border-red-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  Liabilities
                </CardTitle>
                <CardDescription>Debts and obligations</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-semibold">Total Liabilities</Label>
                  <div className="text-sm font-medium text-red-600">
                    Total: PKR {totalLiabilities.toLocaleString()}
                  </div>
                </div>

                {/* Liabilities Table */}
                {liabilities.length > 0 && (
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Description</TableHead>
                          <TableHead className="text-right">Amount (PKR)</TableHead>
                          <TableHead className="w-16"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {liabilities.map((liability) => (
                          <TableRow key={liability.id}>
                            <TableCell>{liability.description}</TableCell>
                            <TableCell className="text-right font-medium">
                              {liability.amount.toLocaleString()}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteLiability(liability.id)}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Add New Liability */}
                <div className="flex gap-2">
                  <Input
                    placeholder="Description (e.g., Bank Loan)"
                    value={newLiabilityDescription}
                    onChange={(e) => setNewLiabilityDescription(e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    placeholder="Amount"
                    value={newLiabilityAmount}
                    onChange={(e) => setNewLiabilityAmount(e.target.value)}
                    className="w-40"
                  />
                  <Button onClick={addLiability} variant="outline" className="gap-2">
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>

                {/* Total Liabilities Summary */}
                <div className="p-4 bg-gradient-to-r from-red-50 to-orange-50 rounded-lg border-2 border-red-200">
                  <div className="text-sm text-red-700 mb-1">Total Liabilities</div>
                  <div className="text-3xl font-bold text-red-900">
                    PKR {totalLiabilities.toLocaleString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Net Assets Summary */}
          <motion.div variants={itemVariants}>
            <Card className={`shadow-lg border-2 ${netAssets >= 0 ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-indigo-50' : 'border-red-500 bg-gradient-to-br from-red-50 to-orange-50'}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="h-6 w-6" />
                  Net Assets (Net Worth)
                </CardTitle>
                <CardDescription>Total Assets minus Total Liabilities</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                  <div className="p-4 bg-white/70 rounded-lg">
                    <div className="text-sm text-gray-600 mb-1">Total Assets</div>
                    <div className="text-2xl font-bold text-green-700">
                      PKR {totalAssets.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-4 bg-white/70 rounded-lg">
                    <div className="text-sm text-gray-600 mb-1">Total Liabilities</div>
                    <div className="text-2xl font-bold text-red-700">
                      PKR {totalLiabilities.toLocaleString()}
                    </div>
                  </div>
                  <div className={`p-4 rounded-lg ${netAssets >= 0 ? 'bg-blue-500' : 'bg-red-500'}`}>
                    <div className="text-sm text-white mb-1">Net Assets</div>
                    <div className="text-2xl font-bold text-white">
                      PKR {netAssets.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="text-center text-sm text-gray-600">
                  Formula: Total Assets ({totalAssets.toLocaleString()}) - Total Liabilities ({totalLiabilities.toLocaleString()}) = Net Assets ({netAssets.toLocaleString()})
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Save Button */}
          <motion.div variants={itemVariants} className="flex justify-end">
            <Button 
              onClick={saveMonthlyAssets} 
              disabled={saving}
              size="lg"
              className="px-12"
            >
              {saving ? 'Saving...' : 'Save Monthly Assets'}
            </Button>
          </motion.div>
        </motion.div>
      )}
      </div>
    </div>
  )
}
