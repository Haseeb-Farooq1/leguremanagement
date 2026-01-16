"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertCircle, CheckCircle, Loader2, Undo2 } from "lucide-react"
import { revertIncorrectlyApprovedBills } from "@/lib/revert-bills"

export default function RevertBillsPage() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)

  const handleRevert = async () => {
    if (!confirm("Are you sure you want to revert bills without job expenses? This will:\n\n1. Delete their transactions from the ledger\n2. Change their status back to 'draft'\n\nThis action should be reviewed carefully.")) {
      return
    }

    setLoading(true)
    setResult(null)

    try {
      const revertResult = await revertIncorrectlyApprovedBills()
      setResult(revertResult)
    } catch (error: any) {
      setResult({ success: false, error: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-8">
      <Card className="max-w-3xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Undo2 className="h-6 w-6" />
            Revert Incorrectly Approved Bills
          </CardTitle>
          <CardDescription>
            This utility will identify and revert bills that were approved without matching job expenses.
            It will delete their ledger transactions and change their status back to 'draft'.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Warning</AlertTitle>
            <AlertDescription>
              This operation will:
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Find all bills with status 'sent' that have NO matching job expenses</li>
                <li>Delete their transaction records from the ledger</li>
                <li>Reset their status to 'draft'</li>
              </ul>
              <p className="mt-2 font-semibold">
                Review the results carefully. This is intended to fix bills that were incorrectly approved.
              </p>
            </AlertDescription>
          </Alert>

          <Button 
            onClick={handleRevert} 
            disabled={loading}
            className="w-full"
            variant="destructive"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Undo2 className="mr-2 h-4 w-4" />
                Revert Incorrectly Approved Bills
              </>
            )}
          </Button>

          {result && (
            <Alert variant={result.success ? "default" : "destructive"}>
              {result.success ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <AlertTitle>
                {result.success ? "Operation Complete" : "Error"}
              </AlertTitle>
              <AlertDescription>
                {result.success ? (
                  <div className="space-y-2">
                    <p className="font-semibold">
                      Successfully reverted {result.reverted} bill(s)
                    </p>
                    {result.revertedBills && result.revertedBills.length > 0 && (
                      <div>
                        <p className="font-semibold mt-2">Reverted bills:</p>
                        <ul className="list-disc list-inside">
                          {result.revertedBills.map((billNo: string) => (
                            <li key={billNo}>{billNo}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {result.errors && result.errors.length > 0 && (
                      <div className="mt-2">
                        <p className="font-semibold text-red-600">Errors encountered:</p>
                        <ul className="list-disc list-inside text-red-600">
                          {result.errors.map((err: any, idx: number) => (
                            <li key={idx}>Bill {err.bill}: {err.error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {result.reverted === 0 && (
                      <p className="text-green-600">No bills needed to be reverted. All sent bills have matching job expenses.</p>
                    )}
                  </div>
                ) : (
                  <p>Error: {result.error}</p>
                )}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
