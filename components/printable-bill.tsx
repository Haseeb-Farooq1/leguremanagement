"use client"

import { useMemo } from "react"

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
  description: string | null
  mawb_no: string | null
  hawb_no: string | null
  total_amount: number
  advance_amount: number
  balance_amount: number
  status: string
  company: Company
  bill_expenses: BillExpense[]
}

interface PrintableBillProps {
  bill: Bill
}

export function PrintableBill({ bill }: PrintableBillProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit", 
      year: "numeric"
    })
  }

  const totals = useMemo(() => {
    const totalPaidByParty = bill.bill_expenses.reduce((sum, expense) => sum + expense.paid_by_party, 0)
    const totalPaidByUs = bill.bill_expenses.reduce((sum, expense) => sum + expense.paid_by_us, 0)
    return {
      totalPaidByParty,
      totalPaidByUs,
      grandTotal: totalPaidByParty + totalPaidByUs
    }
  }, [bill.bill_expenses])

  return (
    <>
      <style jsx global>{`
        @media print {
          .print-bill-content {
            display: block !important;
            position: static !important;
            padding: 20px !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            margin: 0;
            padding: 0;
          }
          * {
            box-sizing: border-box;
          }
        }
        
        @media screen {
          .print-bill-content {
            display: none !important;
          }
        }

        .bill-container {
          max-width: 210mm;
          margin: 0 auto;
          font-family: Arial, sans-serif;
          font-size: 12px;
          line-height: 1.4;
          background: white;
        }

        .bill-table {
          width: 100%;
          border-collapse: collapse;
          margin: 5px 0;
        }
        
        .bill-table th,
        .bill-table td {
          border: 1px solid #000;
          padding: 4px 6px;
          text-align: left;
          vertical-align: middle;
        }
        
        .bill-table th {
          background-color: #f0f0f0;
          font-weight: bold;
          text-align: center;
          font-size: 11px;
        }

        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .bg-gray { background-color: #f5f5f5; }
      `}</style>

      <div className="print-bill-content">
        <div className="bill-container">
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div style={{ flex: 1 }}></div>
            <h1 style={{ fontSize: '18px', fontWeight: 'bold', margin: '0', flex: 1, textAlign: 'center' }}>BILL</h1>
            <div style={{ 
              flex: 1, 
              textAlign: 'right',
              fontSize: '12px', 
              fontWeight: 'bold',
              padding: '4px 8px',
              border: '2px solid #000',
              backgroundColor: '#f0f0f0',
              display: 'inline-block'
            }}>
              {(bill.city === 'KAR' || bill.city === null) ? 'KARACHI' : 'LAHORE'}
            </div>
          </div>

          {/* Company Info */}
          <table className="bill-table" style={{ marginBottom: '15px' }}>
            <tbody>
              <tr>
                <td className="font-bold" style={{ width: '20%' }}>Messrs</td>
                <td style={{ width: '40%' }}>{bill.company.name}</td>
                <td style={{ width: '40%' }}></td>
              </tr>
              <tr>
                <td></td>
                <td>{bill.company.location || 'LAHORE'}</td>
                <td></td>
              </tr>
            </tbody>
          </table>

          {/* Bill Details */}
          <table className="bill-table" style={{ marginBottom: '15px' }}>
            <tbody>
              <tr>
                <td className="font-bold bg-gray" style={{ width: '12%' }}>SRO</td>
                <td style={{ width: '12%' }}>{bill.in_class || 'HC'}</td>
                <td className="font-bold bg-gray" style={{ width: '15%' }}>BILL NO:</td>
                <td style={{ width: '12%' }}>{(bill.city === 'KAR' || bill.city === null) ? 'KHI' : 'LHR'}-{bill.bill_no}</td>
                <td className="font-bold bg-gray" style={{ width: '12%', backgroundColor: '#e0e0e0' }}>LOCATION:</td>
                <td style={{ width: '12%', fontWeight: 'bold', backgroundColor: '#f5f5f5' }}>{(bill.city === 'KAR' || bill.city === null) ? 'KARACHI' : 'LAHORE'}</td>
                <td className="font-bold bg-gray" style={{ width: '10%' }}>DATE</td>
                <td style={{ width: '15%' }}>{formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">IN CLASS</td>
                <td>{bill.your_ref || '3772.00'}</td>
                <td className="font-bold bg-gray">YOUR REF:</td>
                <td>IMP-LI</td>
                <td className="font-bold bg-gray" colSpan={2}>DATE</td>
                <td colSpan={2}>{formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">PKGS</td>
                <td>{bill.pkgs || 1}</td>
                <td className="font-bold bg-gray">GD NO:</td>
                <td>{bill.gd_no || 'LPFLHC-5101'}</td>
                <td className="font-bold bg-gray" colSpan={2}>DATE</td>
                <td colSpan={2}>{bill.date_gd ? formatDate(bill.date_gd) : formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">G.W</td>
                <td>{bill.gw ? `${bill.gw} KG` : '1.16 KG'}</td>
                <td className="font-bold bg-gray">L/C NO:</td>
                <td>{bill.lc_no || ''}</td>
                <td colSpan={4}></td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">Description</td>
                <td>{bill.description || 'Protection Window'}</td>
                <td className="font-bold bg-gray">MAWB NO:</td>
                <td>{bill.mawb_no || '155-0708-7916'}</td>
                <td className="font-bold bg-gray" colSpan={2}>HAWB NO.</td>
                <td colSpan={2}>{bill.hawb_no || '4604265503'}</td>
              </tr>
            </tbody>
          </table>

          {/* Expenses Header */}
          <div style={{ textAlign: 'center', margin: '15px 0 10px 0' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 'bold', margin: '0' }}>DETAILS OF EXPENSES:</h3>
          </div>

          {/* Expenses Table */}
          <table className="bill-table">
            <thead>
              <tr>
                <th style={{ width: '40%' }}></th>
                <th style={{ width: '30%' }}>Paid By Party</th>
                <th style={{ width: '30%' }}>Paid By US</th>
              </tr>
            </thead>
            <tbody>
              {bill.bill_expenses
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.expense_type}</td>
                  <td className="text-right">
                    {expense.paid_by_party > 0 ? formatCurrency(expense.paid_by_party).replace('PKR', '').trim() : ''}
                  </td>
                  <td className="text-right">
                    {expense.paid_by_us > 0 ? formatCurrency(expense.paid_by_us).replace('PKR', '').trim() : ''}
                  </td>
                </tr>
              ))}
              
              {/* Totals */}
              <tr>
                <td className="font-bold text-center bg-gray">TOTAL</td>
                <td className="text-right font-bold bg-gray">
                  {formatCurrency(totals.totalPaidByParty).replace('PKR', '').trim()}
                </td>
                <td className="text-right font-bold bg-gray">
                  {formatCurrency(totals.totalPaidByUs).replace('PKR', '').trim()}
                </td>
              </tr>
              <tr>
                <td className="font-bold text-center bg-gray">ADV:</td>
                <td className="text-right font-bold bg-gray" colSpan={2}>
                  {formatCurrency(bill.advance_amount).replace('PKR', '').trim()}
                </td>
              </tr>
              <tr>
                <td className="font-bold text-center bg-gray">BALANCE</td>
                <td className="text-right font-bold bg-gray" colSpan={2}>
                  {formatCurrency(bill.balance_amount).replace('PKR', '').trim()}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Footer */}
          <div style={{ marginTop: '40px', textAlign: 'right' }}>
            <div style={{ marginBottom: '60px' }}>
              <p style={{ margin: '0', fontWeight: 'bold' }}>White Way (Pvt) Ltd</p>
            </div>
            <div>
              <p style={{ margin: '0', fontWeight: 'bold' }}>Manager</p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
