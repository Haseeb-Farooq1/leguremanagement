"use client"

import { useState, useEffect, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Edit, Trash2, Building2, MapPin, Printer } from "lucide-react"
import { AddTransactionDialog } from "./add-transaction-dialog"
import { EditTransactionDialog } from "./edit-transaction-dialog"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
}

interface Transaction {
  id: string
  serial_number: number
  transaction_date: string
  description: string
  receipt_amount: number
  payment_amount: number
  your_ref: string | null
  checked: boolean
}

interface TransactionWithBalance extends Transaction {
  running_balance: number
}

interface TransactionTableProps {
  company: Company
}

export function TransactionTable({ company }: TransactionTableProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [editingTransaction, setEditingTransaction] = useState<TransactionWithBalance | null>(null)
  const [fromDate, setFromDate] = useState<string>("")
  const [toDate, setToDate] = useState<string>("")
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    if (company.id) {
      fetchTransactions()
    }
  }, [company.id])

  // Helper function to extract transaction type from description
  const getTransactionType = (description: string): string => {
    const lowerDesc = description.toLowerCase()
    if (lowerDesc.startsWith('bill ')) {
      return 'Bill'
    } else if (lowerDesc.includes('advance')) {
      return 'Advance'
    } else if (lowerDesc.includes('payment received') || lowerDesc.includes('check')) {
      return 'Payment'
    } else {
      return 'Other'
    }
  }

  // Helper function to extract bill number from description
  const getBillNumber = (description: string): string => {
    const lowerDesc = description.toLowerCase()
    if (lowerDesc.startsWith('bill ')) {
      // Extract everything between "Bill " and " - " 
      const match = description.match(/^Bill\s+(.+?)\s*-/)
      return match ? match[1].trim() : ''
    }
    return ''
  }

  // Helper function to clean description by removing prefixes
  const getCleanDescription = (description: string): string => {
    let cleaned = description
    
    // Remove "Bill [number] - " from start
    cleaned = cleaned.replace(/^Bill\s+.+?\s*-\s*/, '')
    
    // Remove "Payment Received" prefix
    cleaned = cleaned.replace(/^Payment Received\s*\(.*?\)\s*-\s*/, '')
    
    // Remove "Advance Payment - " prefix
    cleaned = cleaned.replace(/^Advance Payment\s*-\s*/, '')
    
    return cleaned.trim()
  }

  // Calculate individual transaction balances (not cumulative)
  const transactionsWithBalance = useMemo(() => {
    // Sort transactions by serial number to ensure correct order
    const sortedTransactions = [...transactions].sort((a, b) => a.serial_number - b.serial_number)
    
    return sortedTransactions.map((transaction): TransactionWithBalance => {
      // Calculate individual transaction balance: receipts minus payments
      const individualBalance = (transaction.receipt_amount || 0) - (transaction.payment_amount || 0)
      
      return {
        ...transaction,
        running_balance: individualBalance
      }
    })
  }, [transactions])

  // Filter transactions by date range
  const filteredTransactions = useMemo(() => {
    let filtered = transactionsWithBalance
    
    // Apply date filter
    if (fromDate || toDate) {
      filtered = filtered.filter(transaction => {
        const transactionDate = new Date(transaction.transaction_date)
        
        if (fromDate && toDate) {
          const from = new Date(fromDate)
          const to = new Date(toDate)
          return transactionDate >= from && transactionDate <= to
        } else if (fromDate) {
          const from = new Date(fromDate)
          return transactionDate >= from
        } else if (toDate) {
          const to = new Date(toDate)
          return transactionDate <= to
        }
        
        return true
      })
    }
    
    return filtered
  }, [transactionsWithBalance, fromDate, toDate])
  
  // Separate filtered transactions for printing (exclude checked)
  const printableTransactions = useMemo(() => {
    return filteredTransactions.filter(t => !t.checked)
  }, [filteredTransactions])
  
  // Calculate summary for printable transactions
  const printableSummary = useMemo(() => {
    const totalReceipts = printableTransactions.reduce((sum, t) => sum + (t.receipt_amount || 0), 0)
    const totalPayments = printableTransactions.reduce((sum, t) => sum + (t.payment_amount || 0), 0)
    const finalBalance = totalReceipts - totalPayments
    
    return {
      totalReceipts,
      totalPayments,
      finalBalance
    }
  }, [printableTransactions])

  // Calculate summary totals based on filtered transactions
  const summary = useMemo(() => {
    const totalReceipts = filteredTransactions.reduce((sum, t) => sum + (t.receipt_amount || 0), 0)
    const totalPayments = filteredTransactions.reduce((sum, t) => sum + (t.payment_amount || 0), 0)
    const finalBalance = totalReceipts - totalPayments
    
    return {
      totalReceipts,
      totalPayments,
      finalBalance
    }
  }, [filteredTransactions])

  const fetchTransactions = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from("transactions")
        .select("id, serial_number, transaction_date, description, receipt_amount, payment_amount, your_ref, checked")
        .eq("company_id", company.id)
        .order("serial_number")

      if (error) {
        console.error("Error fetching transactions:", error)
        toast({
          title: "Error",
          description: "Failed to load transactions",
          variant: "destructive",
        })
        return
      }

      setTransactions(data || [])
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteTransaction = async (transactionId: string) => {
    if (!confirm("Are you sure you want to delete this transaction?")) {
      return
    }

    try {
      const { error } = await supabase.from("transactions").delete().eq("id", transactionId)

      if (error) {
        toast({
          title: "Error",
          description: "Failed to delete transaction",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Success",
        description: "Transaction deleted successfully",
      })

      fetchTransactions()
    } catch (error) {
      console.error("Error deleting transaction:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    }
  }

  const handleToggleChecked = async (transactionId: string, currentChecked: boolean) => {
    try {
      const { error } = await supabase
        .from("transactions")
        .update({ checked: !currentChecked })
        .eq("id", transactionId)

      if (error) {
        toast({
          title: "Error",
          description: "Failed to update transaction",
          variant: "destructive",
        })
        return
      }

      fetchTransactions()
    } catch (error) {
      console.error("Error updating transaction:", error)
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const formatCurrency = (amount: number) => {
    if (isNaN(amount)) return "Rs 0"
    
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit", 
      year: "numeric"
    })
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="text-muted-foreground">Loading transactions...</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <style jsx global>{`
        /* Hide scrollbar */
        .hide-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        
        /* Checked transaction styling */
        .transaction-row-checked {
          background-color: #e8e8e8 !important;
        }
        
        .transaction-row-checked:hover {
          background-color: #d8d8d8 !important;
        }
        
        @media print {
          /* Hide checked transactions in print */
          .transaction-row-checked {
            display: none !important;
          }
          
          /* Force portrait orientation */
          @page {
            size: portrait;
            margin: 12mm 18mm;
          }
          
          /* Hide everything by default */
          body * {
            visibility: hidden;
          }
          
          /* Show only the print area and its children */
          .print-area,
          .print-area * {
            visibility: visible;
          }
          
          /* Position the print area at the top */
          .print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            background: white !important;
            border: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          
          /* Hide no-print elements even within print area */
          .no-print {
            visibility: hidden !important;
            display: none !important;
          }
          
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            margin: 0;
            padding: 0;
          }

          /* Compact header styling */
          .print-area h1,
          .print-area h2,
          .print-area h3 {
            margin: 0 0 4px 0 !important;
            padding: 0 !important;
          }

          /* Compact card styling */
          .print-area .border-primary {
            border: 1px solid #333 !important;
            margin-bottom: 8px !important;
            padding: 6px !important;
          }

          /* Summary section - more compact */
          .print-area .grid {
            display: grid !important;
            grid-template-columns: repeat(3, 1fr) !important;
            gap: 4px !important;
            margin: 4px 0 !important;
          }

          .print-area .grid > div {
            padding: 4px !important;
            font-size: 9px !important;
            border: 1px solid #ddd !important;
          }

          .print-area .grid > div > div:first-child {
            font-size: 8px !important;
            margin-bottom: 2px !important;
          }

          .print-area .grid > div > div:last-child {
            font-size: 11px !important;
            font-weight: bold !important;
          }

          /* Table styling for portrait - very compact */
          .print-area table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 7px !important;
            margin-top: 6px !important;
            table-layout: fixed !important;
          }

          .print-area table th,
          .print-area table td {
            border: 1px solid #333 !important;
            padding: 2px 1px !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
          }

          .print-area table th {
            background-color: #f0f0f0 !important;
            font-weight: bold !important;
            font-size: 7px !important;
          }

          /* Column widths optimized for portrait - checkbox column is hidden via no-print */
          .print-area table th:nth-child(2),
          .print-area table td:nth-child(2) { width: 4% !important; } /* S.NO */
          .print-area table th:nth-child(3),
          .print-area table td:nth-child(3) { width: 8% !important; } /* DATE */
          .print-area table th:nth-child(4),
          .print-area table td:nth-child(4) { width: 6% !important; } /* TYPE */
          .print-area table th:nth-child(5),
          .print-area table td:nth-child(5) { width: 8% !important; } /* BILL NO */
          .print-area table th:nth-child(6),
          .print-area table td:nth-child(6) { width: 10% !important; } /* YOUR REF */
          .print-area table th:nth-child(7),
          .print-area table th:nth-child(7),
          .print-area table td:nth-child(7) { width: 24% !important; } /* DESCRIPTION */
          .print-area table th:nth-child(8),
          .print-area table td:nth-child(8) { width: 13% !important; } /* BILL AMOUNT */
          .print-area table th:nth-child(9),
          .print-area table td:nth-child(9) { width: 13% !important; } /* PAYMENTS */
          .print-area table th:nth-child(10),
          .print-area table td:nth-child(10) { width: 13% !important; } /* BALANCE */

          /* Hide actions column */
          .print-area table th:nth-child(11),
          .print-area table td:nth-child(11) {
            display: none !important;
          }

          /* Company header styling */
          .print-area .text-xl {
            font-size: 14px !important;
          }

          .print-area .text-sm {
            font-size: 8px !important;
          }

          /* Compact spacing */
          .space-y-3 > * + * {
            margin-top: 4px !important;
          }

          /* Badge styling */
          .print-area .badge,
          .print-area [class*="badge"] {
            font-size: 6px !important;
            padding: 1px 2px !important;
          }
          
          /* Show print-only elements */
          .print-only {
            display: block !important;
          }
        }
        @media screen {
          .print-only {
            display: none;
          }
        }
      `}</style>
      <div className="space-y-3 min-h-screen max-w-7xl mx-auto px-6">

      <div className="print-area">
        <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <div>
                <div className="text-xl font-bold text-primary">{company.name}</div>
                {company.location && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {company.location}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 no-print">
              {transactions.length > 0 && (
                <Button size="sm" variant="outline" onClick={handlePrint} className="gap-2 bg-transparent">
                  <Printer className="h-4 w-4" />
                  Print Report
                </Button>
              )}
              <AddTransactionDialog company={company} onSuccess={fetchTransactions} />
            </div>
          </CardTitle>
        </CardHeader>
      </Card>

      {/* Date Range Filter */}
      {transactions.length > 0 && (
        <Card className="no-print">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Filter by Date Range</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="from-date" className="text-sm whitespace-nowrap">From:</Label>
                <Input
                  id="from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="to-date" className="text-sm whitespace-nowrap">To:</Label>
                <Input
                  id="to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-40"
                />
              </div>
              {(fromDate || toDate) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFromDate("")
                    setToDate("")
                  }}
                >
                  Clear Filter
                </Button>
              )}
              <div className="text-sm text-muted-foreground ml-auto">
                Showing {filteredTransactions.length} of {transactions.length} transactions
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Card */}
      {transactions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Summary {(fromDate || toDate) && '(Filtered)'}</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            {/* Screen view - show filtered summary */}
            <div className="mb-2">
              <div className="text-sm font-semibold text-yellow-700 bg-yellow-100 px-3 py-1 rounded inline-block mb-2">Till Date</div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 no-print">
              <div className="text-center p-2 bg-green-50 rounded border border-green-200">
                <div className="text-xs text-green-600 font-medium mb-1">Total Bill Amount</div>
                <div className="text-lg font-bold text-green-700">{formatCurrency(summary.totalReceipts)}</div>
              </div>
              <div className="text-center p-2 bg-red-50 rounded border border-red-200">
                <div className="text-xs text-red-600 font-medium mb-1">Total Payments Received</div>
                <div className="text-lg font-bold text-red-700">{formatCurrency(summary.totalPayments)}</div>
              </div>
              <div className="text-center p-2 bg-blue-50 rounded border border-blue-200">
                <div className="text-xs text-blue-600 font-medium mb-1">Final Balance</div>
                <div className={`text-lg font-bold ${summary.finalBalance >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {formatCurrency(summary.finalBalance)}
                </div>
              </div>
            </div>
            
            {/* Print view - show printable summary (excluding checked) */}
            <div className="print-only" style={{ display: 'none' }}>
              <div className="text-sm font-semibold text-yellow-700 bg-yellow-100 px-3 py-1 rounded inline-block mb-2">Current Bills</div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print-only" style={{ display: 'none' }}>
              <div className="text-center p-2 bg-green-50 rounded border border-green-200">
                <div className="text-xs text-green-600 font-medium mb-1">Total Bill Amount</div>
                <div className="text-lg font-bold text-green-700">{formatCurrency(printableSummary.totalReceipts)}</div>
              </div>
              <div className="text-center p-2 bg-red-50 rounded border border-red-200">
                <div className="text-xs text-red-600 font-medium mb-1">Total Payments Received</div>
                <div className="text-lg font-bold text-red-700">{formatCurrency(printableSummary.totalPayments)}</div>
              </div>
              <div className="text-center p-2 bg-blue-50 rounded border border-blue-200">
                <div className="text-xs text-blue-600 font-medium mb-1">Final Balance</div>
                <div className={`text-lg font-bold ${printableSummary.finalBalance >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {formatCurrency(printableSummary.finalBalance)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Transaction Records</span>
            <Badge variant="secondary">
              {filteredTransactions.length} {filteredTransactions.length !== transactions.length && `of ${transactions.length}`} transactions
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="text-muted-foreground mb-4">
                {transactions.length === 0 ? 'No transactions found' : 'No transactions in selected date range'}
              </div>
              {transactions.length === 0 && <AddTransactionDialog company={company} onSuccess={fetchTransactions} />}
            </div>
          ) : (
            <div>
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-8 text-center font-semibold no-print">✓</TableHead>
                    <TableHead className="w-12 text-center font-semibold">S.NO</TableHead>
                    <TableHead className="w-24 font-semibold">DATE</TableHead>
                    <TableHead className="w-16 font-semibold">TYPE</TableHead>
                    <TableHead className="w-24 font-semibold">BILL NO</TableHead>
                    <TableHead className="w-48 font-semibold">YOUR REF</TableHead>
                    <TableHead className="font-semibold max-w-xs">DESCRIPTION</TableHead>
                    <TableHead className="w-28 text-right font-semibold">BILL AMT</TableHead>
                    <TableHead className="w-28 text-right font-semibold">PAYMENTS</TableHead>
                    <TableHead className="w-28 text-right font-semibold">BALANCE</TableHead>
                    <TableHead className="w-20 text-center font-semibold no-print">ACTIONS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((transaction) => (
                    <TableRow 
                      key={transaction.id} 
                      className={transaction.checked ? "transaction-row-checked hover:bg-muted/30" : "hover:bg-muted/30"}
                    >
                      <TableCell className="text-center no-print">
                        <Checkbox
                          checked={transaction.checked}
                          onCheckedChange={() => handleToggleChecked(transaction.id, transaction.checked)}
                        />
                      </TableCell>
                      <TableCell className="text-center font-medium text-sm">{transaction.serial_number}</TableCell>
                      <TableCell className="font-mono text-sm">{formatDate(transaction.transaction_date)}</TableCell>
                      <TableCell className="text-center">
                        <Badge 
                          variant={
                            getTransactionType(transaction.description) === 'Bill' ? 'default' :
                            getTransactionType(transaction.description) === 'Advance' ? 'secondary' :
                            getTransactionType(transaction.description) === 'Payment' ? 'outline' : 'destructive'
                          }
                          className="text-xs"
                        >
                          {getTransactionType(transaction.description)}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-center">
                        {getBillNumber(transaction.description) ? (
                          <Badge variant="outline" className="font-mono text-xs">
                            {getBillNumber(transaction.description)}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {transaction.your_ref || '-'}
                      </TableCell>
                      <TableCell className="font-medium text-sm max-w-xs truncate">{getCleanDescription(transaction.description)}</TableCell>
                      <TableCell className="text-right font-mono">
                        {transaction.receipt_amount > 0 ? (
                          <span className="text-green-600 font-semibold text-[15px]">
                            {formatCurrency(transaction.receipt_amount)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {transaction.payment_amount > 0 ? (
                          <span className="text-red-600 font-semibold text-[15px]">
                            {formatCurrency(transaction.payment_amount)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold">
                        <span className={`text-[15px] ${transaction.running_balance >= 0 ? "text-green-700" : "text-red-700"}`}>
                          {formatCurrency(transaction.running_balance)}
                        </span>
                      </TableCell>
                      <TableCell className="text-center no-print">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingTransaction(transaction)}
                            className="h-8 w-8 p-0"
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteTransaction(transaction.id)}
                            className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      {editingTransaction && (
        <EditTransactionDialog
          transaction={{
            ...editingTransaction,
            balance: editingTransaction.running_balance
          }}
          company={company}
          onSuccess={() => {
            fetchTransactions()
            setEditingTransaction(null)
          }}
          onClose={() => setEditingTransaction(null)}
        />
      )}
    </div>
    </>
  )
}