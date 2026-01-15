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
  sro: string | null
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
    // Parse date string directly to avoid timezone issues
    const [year, month, day] = dateString.split('T')[0].split('-')
    return `${day}/${month}/${year}`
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
          @page {
            margin: 0;
            size: auto;
          }
          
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
          padding-top: ${bill.city === 'KAR' ? '62.7mm' : '50mm'};
          padding-left: 25mm;
          padding-right: 25mm;
        }

        .bill-table {
          width: 100%;
          border-collapse: collapse;
          margin: 5px 0;
        }
        
        .bill-table th,
        .bill-table td {
          border: 1px solid #000;
          padding: 3px 5px;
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
        
        .bill-details-compact td {
          font-size: 11px;
          padding: 3px 5px !important;
          line-height: 1.4;
        }
        
        .bill-details-compact .font-bold {
          font-size: 11px;
        }
        
        .company-info-table td {
          font-size: 13px !important;
          padding: 4px 6px !important;
        }
        
        .expenses-section {
          font-size: 11px;
        }
        
        .expenses-section td,
        .expenses-section th {
          font-size: 11px;
          padding: 3px 5px;
        }      `}</style>

      <div className="print-bill-content">
        <div className="bill-container">
          {/* Company Info */}
          <table className="bill-table bill-details-compact company-info-table" style={{ marginBottom: '5px' }}>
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
          <table className="bill-table bill-details-compact" style={{ marginBottom: '5px' }}>
            <tbody>
              <tr>
                <td className="font-bold bg-gray" style={{ width: '15%' }}>SRO</td>
                <td style={{ width: '15%' }}>{bill.sro || 'EFS'}</td>
                <td className="font-bold bg-gray" style={{ width: '15%' }}>BILL NO:</td>
                <td style={{ width: '20%' }}>{(bill.city === 'KAR' || bill.city === null) ? 'KHI' : 'LHR'}-{bill.bill_no}</td>
                <td className="font-bold bg-gray" style={{ width: '15%' }}>DATE</td>
                <td style={{ width: '20%' }}>{formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">inv.US$</td>
                <td>{bill.in_class || ''}</td>
                <td className="font-bold bg-gray">YOUR REF:</td>
                <td colSpan={3}>{bill.your_ref || ''}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">PKGS</td>
                <td>{bill.pkgs || ''}</td>
                <td className="font-bold bg-gray">GD NO:</td>
                <td>{bill.gd_no || ''}</td>
                <td className="font-bold bg-gray">GD DATE</td>
                <td>{bill.date_gd ? formatDate(bill.date_gd) : formatDate(bill.date)}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">G.W</td>
                <td>{bill.gw ? `${bill.gw} KG` : ''}</td>
                <td className="font-bold bg-gray">DISPATCHED TO:</td>
                <td>{bill.lc_no || ''}</td>
                <td className="font-bold bg-gray">DATE</td>
                <td>{bill.date_lc ? formatDate(bill.date_lc) : ''}</td>
              </tr>
              <tr>
                <td className="font-bold bg-gray">Description</td>
                <td>{bill.description || ''}</td>
                <td className="font-bold bg-gray">MAWB NO:</td>
                <td>{bill.mawb_no || ''}</td>
                <td className="font-bold bg-gray">HAWB NO.</td>
                <td>{bill.hawb_no || ''}</td>
              </tr>
            </tbody>
          </table>

          {/* Expenses Header */}
          <div style={{ textAlign: 'center', margin: '5px 0 5px 0' }}>
            <h3 style={{ fontSize: '10px', fontWeight: 'bold', margin: '0' }}>DETAILS OF EXPENSES:</h3>
          </div>

          {/* Expenses Table */}
          <table className="bill-table expenses-section">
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
                <td className="text-right font-bold bg-gray"></td>
                <td className="text-right font-bold bg-gray">
                  {formatCurrency(bill.advance_amount).replace('PKR', '').trim()}
                </td>
              </tr>
              <tr>
                <td className="font-bold text-center bg-gray">BALANCE</td>
                <td className="text-right font-bold bg-gray">
                  {formatCurrency(0).replace('PKR', '').trim()}
                </td>
                <td className="text-right font-bold bg-gray">
                  {formatCurrency(totals.totalPaidByUs - bill.advance_amount).replace('PKR', '').trim()}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Footer */}
          <div style={{ marginTop: '80px', textAlign: 'right' }}>
            <div style={{ marginBottom: '80px' }}>
              <p style={{ margin: '0', fontWeight: 'bold', fontSize: '14px' }}>FOR: White Way (Pvt) Ltd</p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
