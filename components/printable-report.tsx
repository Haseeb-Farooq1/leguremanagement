"use client"

import { useMemo } from "react"

interface Company {
  id: string
  name: string
  location: string | null
  email?: string | null
}

interface Transaction {
  id: string
  serial_number: number
  transaction_date: string
  description: string
  receipt_amount: number
  payment_amount: number
}

interface TransactionWithBalance extends Transaction {
  running_balance: number
}

interface PrintableReportProps {
  company: Company
  transactions: TransactionWithBalance[]
}

export function PrintableReport({ company, transactions }: PrintableReportProps) {
  // Calculate running balances correctly
  const transactionsWithRunningBalance = useMemo(() => {
    let runningBalance = 0
    return transactions.map((transaction) => {
      runningBalance += (transaction.receipt_amount || 0) - (transaction.payment_amount || 0)
      return {
        ...transaction,
        running_balance: runningBalance
      }
    })
  }, [transactions])

  const summary = useMemo(() => {
    const totalReceipts = transactions.reduce((sum, t) => sum + (t.receipt_amount || 0), 0)
    const totalPayments = transactions.reduce((sum, t) => sum + (t.payment_amount || 0), 0)
    const finalBalance = totalReceipts - totalPayments
    
    return {
      totalReceipts,
      totalPayments,
      finalBalance,
      transactionCount: transactions.length
    }
  }, [transactions])

  const formatCurrency = (amount: number) => {
    // Ensure amount is a valid number
    const validAmount = isNaN(amount) ? 0 : amount
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(validAmount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit", 
      year: "numeric"
    })
  }

  return (
    <>
      <style jsx global>{`
        @page {
          size: A4;
          margin: 15mm 10mm;
        }
        
        @media print {
          .print-report-content {
            display: block !important;
            position: static !important;
            padding: 0 !important;
            background: white !important;
            width: 100% !important;
            min-height: 100vh !important;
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
          .print-report-content {
            display: block !important;
            min-height: 100vh !important;
            padding: 20px !important;
            background: white !important;
          }
        }
        .print-container {
          width: 100%;
          max-width: 100%;
          margin: 0;
          font-family: Arial, sans-serif;
          font-size: 11px;
          line-height: 1.4;
        }
        .print-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 15px;
          margin-bottom: 15px;
          page-break-inside: auto;
        }
        .print-table tr {
          page-break-inside: avoid;
          page-break-after: auto;
        }
        .print-table th,
        .print-table td {
          border: 1px solid #333;
          padding: 6px 4px;
          text-align: left;
          vertical-align: top;
          word-wrap: break-word;
        }
        .print-table th {
          background-color: #f5f5f5;
          font-weight: bold;
          text-align: center;
          font-size: 10px;
        }
        .summary-table {
          width: 100%;
          max-width: 350px;
          border-collapse: collapse;
          margin: 10px 0 20px 0;
        }
        .summary-table td {
          border: 1px solid #333;
          padding: 8px 10px;
        }
        .summary-table td:first-child {
          width: 65%;
          font-weight: bold;
          font-size: 11px;
        }
        .summary-table td:last-child {
          width: 35%;
          text-align: right;
          font-weight: bold;
          font-size: 12px;
        }
        .text-right {
          text-align: right;
        }
        .text-center {
          text-align: center;
        }
        .font-bold {
          font-weight: bold;
        }
      `}</style>
      <div className="print-report-content">
        <div className="print-container">
          <table className="summary-table">
            <tbody>
              <tr>
                <td className="font-bold">Total Bill Amount:</td>
                <td className="text-right font-bold" style={{ color: '#059669' }}>
                  {formatCurrency(summary.totalReceipts)}
                </td>
              </tr>
              <tr>
                <td className="font-bold">Total Payments Received:</td>
                <td className="text-right font-bold" style={{ color: '#DC2626' }}>
                  {formatCurrency(summary.totalPayments)}
                </td>
              </tr>
              <tr>
                <td className="font-bold">Final Balance:</td>
                <td className="text-right font-bold" style={{ color: summary.finalBalance >= 0 ? '#059669' : '#DC2626' }}>
                  {formatCurrency(summary.finalBalance)}
                </td>
              </tr>
            </tbody>
          </table>
          {transactions.length > 0 && (
            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>S.NO</th>
                  <th style={{ width: '12%' }}>DATE</th>
                  <th style={{ width: '35%' }}>DESCRIPTION</th>
                  <th style={{ width: '15%' }}>RECEIPT</th>
                  <th style={{ width: '15%' }}>PAYMENTS</th>
                  <th style={{ width: '15%' }}>BALANCE</th>
                </tr>
              </thead>
              <tbody>
                {transactionsWithRunningBalance.map((transaction) => (
                  <tr key={transaction.id}>
                    <td className="text-center font-bold">{transaction.serial_number}</td>
                    <td className="text-center" style={{ fontSize: '10px' }}>
                      {formatDate(transaction.transaction_date)}
                    </td>
                    <td style={{ fontSize: '11px' }}>{transaction.description}</td>
                    <td className="text-right">
                      {transaction.receipt_amount > 0 ? formatCurrency(transaction.receipt_amount) : '-'}
                    </td>
                    <td className="text-right">
                      {transaction.payment_amount > 0 ? formatCurrency(transaction.payment_amount) : '-'}
                    </td>
                    <td className={`text-right font-bold`} style={{ color: transaction.running_balance >= 0 ? '#059669' : '#DC2626' }}>
                      {formatCurrency(transaction.running_balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {transactions.length === 0 && (
            <div className="text-center" style={{ padding: '30px 0' }}>
              <p style={{ fontSize: '14px' }}>No transactions found for this company.</p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}