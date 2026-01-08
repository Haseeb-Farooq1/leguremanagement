"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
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
  const [supabase] = useState(() => createClient())
  const [rows, setRows] = useState<CompanySummaryRow[]>([])
  const [loading, setLoading] = useState(true)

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
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Companies Summary</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div>Loading...</div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead className="text-right">Bills</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                    <TableHead className="text-right">Advance</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(r => (
                    <TableRow key={r.company_id}>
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="p-3 border rounded-md bg-muted/30">
                  <div className="font-medium">Total Companies</div>
                  <div className="text-xl font-bold">{rows.length}</div>
                </div>
                <div className="p-3 border rounded-md bg-muted/30">
                  <div className="font-medium">Total Bills</div>
                  <div className="text-xl font-bold">{totals.total_bills}</div>
                </div>
                <div className="p-3 border rounded-md bg-muted/30">
                  <div className="font-medium">Total Amount</div>
                  <div className="text-xl font-bold">{format(totals.total_amount)}</div>
                </div>
                <div className="p-3 border rounded-md bg-muted/30">
                  <div className="font-medium">Total Balance</div>
                  <div className={`text-xl font-bold ${totals.total_balance>0? 'text-red-600':'text-green-600'}`}>{format(totals.total_balance)}</div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
