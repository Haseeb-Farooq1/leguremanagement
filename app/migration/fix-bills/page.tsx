"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle, CheckCircle } from "lucide-react"

export default function FixBillsPage() {
  const [loading, setLoading] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [summary, setSummary] = useState({ success: 0, errors: 0 })
  const supabase = createClient()

  const addLog = (message: string) => {
    setLogs(prev => [...prev, message])
  }

  const fixBillAmounts = async () => {
    setLoading(true)
    setLogs([])
    setSummary({ success: 0, errors: 0 })
    addLog('Starting bill amounts fix...')

    try {
      // Fetch all bills
      const { data: bills, error: billsError } = await supabase
        .from('bills')
        .select('id, bill_no, advance_amount')

      if (billsError) {
        addLog(`Error fetching bills: ${billsError.message}`)
        return
      }

      addLog(`Found ${bills?.length || 0} bills to process`)

      let successCount = 0
      let errorCount = 0

      // Process each bill
      for (const bill of bills || []) {
        try {
          // Fetch expenses for this bill
          const { data: expenses, error: expensesError } = await supabase
            .from('bill_expenses')
            .select('paid_by_us')
            .eq('bill_id', bill.id)

          if (expensesError) {
            addLog(`❌ Error fetching expenses for bill ${bill.bill_no}: ${expensesError.message}`)
            errorCount++
            continue
          }

          // Calculate correct totals
          const totalPaidByUs = expenses?.reduce((sum, exp) => sum + (exp.paid_by_us || 0), 0) || 0
          const totalAmount = totalPaidByUs
          const balanceAmount = totalPaidByUs - (bill.advance_amount || 0)

          // Update the bill with correct amounts
          const { error: updateError } = await supabase
            .from('bills')
            .update({
              total_amount: totalAmount,
              balance_amount: balanceAmount
            })
            .eq('id', bill.id)

          if (updateError) {
            addLog(`❌ Error updating bill ${bill.bill_no}: ${updateError.message}`)
            errorCount++
          } else {
            addLog(`✓ Fixed bill ${bill.bill_no}: total=${totalAmount.toLocaleString()}, balance=${balanceAmount.toLocaleString()}`)
            successCount++
          }
        } catch (error: any) {
          addLog(`❌ Error processing bill ${bill.bill_no}: ${error.message}`)
          errorCount++
        }
      }

      setSummary({ success: successCount, errors: errorCount })
      addLog('\n=== Summary ===')
      addLog(`Successfully updated: ${successCount} bills`)
      addLog(`Errors: ${errorCount} bills`)
      addLog('Migration complete!')

    } catch (error: any) {
      addLog(`Migration failed: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Fix Bill Amounts Migration</CardTitle>
          <p className="text-muted-foreground">
            This will recalculate all bill amounts based on the bill expenses.
            <br />
            <strong>total_amount</strong> will be set to the sum of "Paid By US" column.
            <br />
            <strong>balance_amount</strong> will be set to total_amount - advance_amount.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <Button 
              onClick={fixBillAmounts} 
              disabled={loading}
              size="lg"
            >
              {loading ? 'Processing...' : 'Run Migration'}
            </Button>
            {summary.success > 0 && (
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle className="h-5 w-5" />
                <span>Success: {summary.success}</span>
              </div>
            )}
            {summary.errors > 0 && (
              <div className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                <span>Errors: {summary.errors}</span>
              </div>
            )}
          </div>

          {logs.length > 0 && (
            <div className="border rounded-lg p-4 bg-muted max-h-[500px] overflow-y-auto">
              <pre className="text-sm font-mono whitespace-pre-wrap">
                {logs.join('\n')}
              </pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
