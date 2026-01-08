"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Printer, Download, X } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  location: string | null
  email?: string | null
}

interface BillExpense {
  id: string
  expense_type: string
  paid_by_party: number
  paid_by_us: number
  sort_order: number
}

interface Bill {
  id: string
  company_id: string
  city: string | null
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

interface ViewBillDialogProps {
  billId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ViewBillDialog({ billId, open, onOpenChange }: ViewBillDialogProps) {
  const [bill, setBill] = useState<Bill | null>(null)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    if (open && billId) {
      fetchBill()
    } else if (!open) {
      // Clear bill data when dialog is closed to prevent stale data
      setBill(null)
    }
  }, [open, billId])

  const fetchBill = async () => {
    if (!billId) return

    try {
      setLoading(true)

      const { data: billData, error: billError } = await supabase
        .from("bills")
        .select(`
          *,
          company:companies(id, name, location, email)
        `)
        .eq("id", billId)
        .single()

      if (billError) throw billError

      console.log("Bill data fetched:", billData) // Debug log to check city value

      const { data: expensesData, error: expensesError } = await supabase
        .from("bill_expenses")
        .select("*")
        .eq("bill_id", billId)
        .order("sort_order")

      if (expensesError) throw expensesError

      setBill({
        ...billData,
        bill_expenses: expensesData || []
      })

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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    // Parse date string directly to avoid timezone issues
    const [year, month, day] = dateString.split('T')[0].split('-')
    return `${day}/${month}/${year}`
  }

  const handlePrint = () => {
    const printContent = document.getElementById('bill-print-content')
    if (printContent) {
      const printWindow = window.open('', '_blank')
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Bill ${bill?.bill_no}</title>
              <style>
                @page {
                  margin: 0;
                  size: auto;
                }
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; padding-top: 50mm; padding-left: 25mm; padding-right: 25mm; font-size: 12px; line-height: 1.4; }
                table { width: 100%; border-collapse: collapse; margin: 5px 0; }
                th, td { border: 1px solid #000; padding: 3px 5px; text-align: left; vertical-align: middle; }
                th { background-color: #f0f0f0; font-weight: bold; text-align: center; font-size: 11px; }
                .text-center { text-align: center; }
                .text-right { text-align: right; }
                .font-bold { font-weight: bold; }
                .bg-gray { background-color: #f5f5f5; }
                .bill-header { text-align: center; margin-bottom: 10px; }
                .bill-header h1 { font-size: 12px; font-weight: bold; margin: 0; }
                .footer { margin-top: 80px; text-align: right; }
                .footer .signature { margin-bottom: 80px; }
                .footer .signature p { font-size: 14px; font-weight: bold; }
                .bill-details-compact td { font-size: 11px; padding: 3px 5px !important; line-height: 1.4; }
                .company-info-table td { font-size: 13px !important; padding: 4px 6px !important; }
                .expenses-header { text-align: center; margin: 5px 0; font-size: 11px; font-weight: bold; }
                .expenses-section { font-size: 11px; }
                .expenses-section td, .expenses-section th { font-size: 11px; padding: 3px 5px; }
              </style>
            </head>
            <body>
              ${printContent.innerHTML}
            </body>
          </html>
        `)
        printWindow.document.close()
        printWindow.print()
      }
    }
  }

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>View Bill</DialogTitle>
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

  if (!bill) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>View Bill</DialogTitle>
          </DialogHeader>
          <div className="text-center p-8">
            <p className="text-muted-foreground">Bill not found</p>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  const totals = {
    totalPaidByParty: bill.bill_expenses.reduce((sum, expense) => sum + expense.paid_by_party, 0),
    totalPaidByUs: bill.bill_expenses.reduce((sum, expense) => sum + expense.paid_by_us, 0)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[95vh] overflow-y-auto sm:!max-w-[90vw] md:!max-w-[90vw] lg:!max-w-[90vw] xl:!max-w-[90vw]">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>View Bill - {bill.bill_no}</DialogTitle>
            <div className="flex items-center gap-2">
              <Button onClick={handlePrint} size="sm" variant="outline">
                <Printer className="h-4 w-4 mr-2" />
                Print
              </Button>
              <Button onClick={() => onOpenChange(false)} size="sm" variant="ghost">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div id="bill-print-content" className="space-y-4">
          {/* Header */}
          <div className="flex justify-center items-center mb-5">
            <h1 className="text-xl font-bold text-center">BILL</h1>
          </div>

          {/* Company Info */}
          <table className="w-full border-collapse border border-black bill-details-compact company-info-table">
            <tbody>
              <tr>
                <td className="border border-black p-2 font-bold w-1/5">Messrs</td>
                <td className="border border-black p-2 w-2/5">{bill.company.name}</td>
                <td className="border border-black p-2 w-2/5"></td>
              </tr>
              <tr>
                <td className="border border-black p-2"></td>
                <td className="border border-black p-2">{bill.company.location || 'LAHORE'}</td>
                <td className="border border-black p-2"></td>
              </tr>
            </tbody>
          </table>

          {/* Bill Details */}
          <table className="w-full border-collapse border border-black bill-details-compact">
            <tbody>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100 w-1/6">SRO</td>
                <td className="border border-black p-2 w-1/6">EFS</td>
                <td className="border border-black p-2 font-bold bg-gray-100 w-1/6">BILL NO:</td>
                <td className="border border-black p-2 w-1/6">{(bill.city === 'KAR' || bill.city === null) ? 'KHI' : 'LHR'}-{bill.bill_no}</td>
                <td className="border border-black p-2 font-bold bg-gray-100 w-1/6">DATE</td>
                <td className="border border-black p-2 w-1/6">{formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100">inv.US$</td>
                <td className="border border-black p-2">{bill.in_class || ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">YOUR REF:</td>
                <td className="border border-black p-2" colSpan={3}>{bill.your_ref || ''}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100">PKGS</td>
                <td className="border border-black p-2">{bill.pkgs || ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">GD NO:</td>
                <td className="border border-black p-2">{bill.gd_no || ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">GD DATE</td>
                <td className="border border-black p-2">{bill.date_gd ? formatDate(bill.date_gd) : formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100">G.W</td>
                <td className="border border-black p-2">{bill.gw ? `${bill.gw} KG` : ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">DISPATCHED TO:</td>
                <td className="border border-black p-2">{bill.lc_no || ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">DATE</td>
                <td className="border border-black p-2">{bill.date_lc ? formatDate(bill.date_lc) : ''}</td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold bg-gray-100">Description</td>
                <td className="border border-black p-2">{bill.description || ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">MAWB NO:</td>
                <td className="border border-black p-2">{bill.mawb_no || ''}</td>
                <td className="border border-black p-2 font-bold bg-gray-100">HAWB NO.</td>
                <td className="border border-black p-2">{bill.hawb_no || ''}</td>
              </tr>
            </tbody>
          </table>

          {/* Expenses Header */}
          <div className="text-center my-2">
            <h3 className="text-sm font-bold">DETAILS OF EXPENSES:</h3>
          </div>

          {/* Expenses Table */}
          <table className="w-full border-collapse border border-black expenses-section">
            <thead>
              <tr>
                <th className="border border-black p-2 bg-gray-100 w-2/5"></th>
                <th className="border border-black p-2 bg-gray-100 w-1/3">Paid By Party</th>
                <th className="border border-black p-2 bg-gray-100 w-1/3">Paid By US</th>
              </tr>
            </thead>
            <tbody>
              {bill.bill_expenses
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((expense) => (
                <tr key={expense.id}>
                  <td className="border border-black p-2">{expense.expense_type}</td>
                  <td className="border border-black p-2 text-right">
                    {expense.paid_by_party > 0 ? formatCurrency(expense.paid_by_party).replace('PKR', '').trim() : ''}
                  </td>
                  <td className="border border-black p-2 text-right">
                    {expense.paid_by_us > 0 ? formatCurrency(expense.paid_by_us).replace('PKR', '').trim() : ''}
                  </td>
                </tr>
              ))}
              
              {/* Totals */}
              <tr>
                <td className="border border-black p-2 font-bold text-center bg-gray-100">TOTAL</td>
                <td className="border border-black p-2 text-right font-bold bg-gray-100">
                  {formatCurrency(totals.totalPaidByParty).replace('PKR', '').trim()}
                </td>
                <td className="border border-black p-2 text-right font-bold bg-gray-100">
                  {formatCurrency(totals.totalPaidByUs).replace('PKR', '').trim()}
                </td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold text-center bg-gray-100">ADV:</td>
                <td className="border border-black p-2 text-right font-bold bg-gray-100"></td>
                <td className="border border-black p-2 text-right font-bold bg-gray-100">
                  {formatCurrency(bill.advance_amount).replace('PKR', '').trim()}
                </td>
              </tr>
              <tr>
                <td className="border border-black p-2 font-bold text-center bg-gray-100">BALANCE</td>
                <td className="border border-black p-2 text-right font-bold bg-gray-100">
                  {formatCurrency(0).replace('PKR', '').trim()}
                </td>
                <td className="border border-black p-2 text-right font-bold bg-gray-100">
                  {formatCurrency(totals.totalPaidByUs - bill.advance_amount).replace('PKR', '').trim()}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Footer */}
          <div className="footer">
            <div className="signature">
              <p className="font-bold text-lg">FOR: White Way (Pvt) Ltd</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
