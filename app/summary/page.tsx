"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { useAuth } from "@/hooks/use-auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"

interface CompanySummaryRow {
  company_id: string
  company_name: string
  total_bills: number
  total_amount: number
  total_advance: number
  total_balance: number
}

export default function SummaryPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [supabase] = useState(() => createClient())
  const [rows, setRows] = useState<CompanySummaryRow[]>([])
  const [loading, setLoading] = useState(true)

  // Block job expense users
  const isJobExpenseUser = user && (user.email === "user2@whiteway.com" || user.email === "userKar@whiteway.com" || user.email === "userLah@whiteway.com")

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login")
    }
    if (!authLoading && isJobExpenseUser) {
      router.push("/job-expenses")
    }
  }, [user, authLoading, router, isJobExpenseUser])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      // Fetch bills joined with companies then aggregate on client
      const { data, error } = await supabase
        .from("bills")
        .select("id, company_id, total_amount, advance_amount, balance_amount, companies(name)")

      if (error) {
        console.error(error)
        setLoading(false)
        return
      }

      const map = new Map<string, CompanySummaryRow>()
      data?.forEach(b => {
        const key = b.company_id!
        if (!map.has(key)) {
          map.set(key, {
            company_id: key,
            company_name: (b as any).companies?.name || "Unknown",
            total_bills: 0,
            total_amount: 0,
            total_advance: 0,
            total_balance: 0,
          })
        }
        const row = map.get(key)!
        row.total_bills += 1
        row.total_amount += b.total_amount || 0
        row.total_advance += b.advance_amount || 0
        row.total_balance += b.balance_amount || 0
      })
      setRows(Array.from(map.values()))
      setLoading(false)
    }
    load()
  }, [])

  const totals = rows.reduce((acc, r) => {
    acc.total_bills += r.total_bills
    acc.total_amount += r.total_amount
    acc.total_advance += r.total_advance
    acc.total_balance += r.total_balance
    return acc
  }, { total_bills:0, total_amount:0, total_advance:0, total_balance:0 })

  const format = (n:number) => new Intl.NumberFormat("en-PK", { style:"currency", currency:"PKR"}).format(n)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Professional Header */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 3v18h18" />
                <path d="M18 17V9" />
                <path d="M13 17V5" />
                <path d="M8 17v-3" />
              </svg>
            </div>
            Companies Summary
          </h1>
          <p className="text-blue-100 mt-1">Overview of all company transactions and balances</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="space-y-6">
          <Card className="bg-white shadow-elevated card-hover-effect">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Companies Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading summary...</p>
                </div>
              </div>
            ) : (
            <>
              <Table>
                <TableHeader className="bg-gradient-to-r from-blue-50 to-indigo-50">
                  <TableRow>
                    <TableHead className="font-semibold">Company</TableHead>
                    <TableHead className="text-right font-semibold">Bills</TableHead>
                    <TableHead className="text-right font-semibold">Total Amount</TableHead>
                    <TableHead className="text-right font-semibold">Advance</TableHead>
                    <TableHead className="text-right font-semibold">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(r => (
                    <TableRow key={r.company_id} className="hover:bg-blue-50/50 transition-colors">
                      <TableCell>{r.company_name}</TableCell>
                      <TableCell className="text-right">{r.total_bills}</TableCell>
                      <TableCell className="text-right">{format(r.total_amount)}</TableCell>
                      <TableCell className="text-right">{format(r.total_advance)}</TableCell>
                      <TableCell className="text-right">{format(r.total_balance)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Separator className="my-4" />
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-xl">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="p-4 border border-blue-200 rounded-lg bg-white shadow-sm">
                    <div className="font-medium text-muted-foreground mb-1">Total Companies</div>
                    <div className="text-2xl font-bold text-blue-600">{rows.length}</div>
                  </div>
                  <div className="p-4 border border-blue-200 rounded-lg bg-white shadow-sm">
                    <div className="font-medium text-muted-foreground mb-1">Total Bills</div>
                    <div className="text-2xl font-bold text-indigo-600">{totals.total_bills}</div>
                  </div>
                  <div className="p-4 border border-blue-200 rounded-lg bg-white shadow-sm">
                    <div className="font-medium text-muted-foreground mb-1">Total Amount</div>
                    <div className="text-2xl font-bold text-purple-600">{format(totals.total_amount)}</div>
                  </div>
                  <div className="p-4 border border-blue-200 rounded-lg bg-white shadow-sm">
                    <div className="font-medium text-muted-foreground mb-1">Total Balance</div>
                    <div className={`text-2xl font-bold ${totals.total_balance>0? 'text-red-600':'text-green-600'}`}>{format(totals.total_balance)}</div>
                  </div>
                </div>
              </div>
            </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  </div>
  )
}
