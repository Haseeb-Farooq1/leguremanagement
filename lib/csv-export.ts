/**
 * Excel Export Utilities for Ledger Data
 */

import * as XLSX from 'xlsx'

interface Transaction {
  serial_number: number
  transaction_date: string
  description: string
  receipt_amount: number
  payment_amount: number
  your_ref: string | null
  balance?: number
}

interface CompanyLedgerData {
  company_name: string
  company_location: string | null
  transactions: Transaction[]
}

/**
 * Convert ledger data to Excel workbook with multiple sheets
 */
export function convertLedgerToExcel(data: CompanyLedgerData[]): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new()

  // Create Summary Sheet
  const summaryData: (string | number)[][] = [
    ['Company Summary Report'],
    ['Generated on: ' + new Date().toLocaleString()],
    [],
    ['#', 'Company Name', 'Location', 'Total Transactions', 'Total Receipts', 'Total Payments', 'Balance']
  ]

  data.forEach((company, index) => {
    const totalReceipts = company.transactions.reduce((sum, t) => sum + (t.receipt_amount || 0), 0)
    const totalPayments = company.transactions.reduce((sum, t) => sum + (t.payment_amount || 0), 0)
    const balance = totalReceipts - totalPayments

    summaryData.push([
      index + 1,
      company.company_name,
      company.company_location || 'N/A',
      company.transactions.length,
      totalReceipts,
      totalPayments,
      balance
    ])
  })

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)

  // Set column widths for summary sheet
  summarySheet['!cols'] = [
    { wch: 5 },   // #
    { wch: 30 },  // Company Name
    { wch: 40 },  // Location
    { wch: 18 },  // Total Transactions
    { wch: 15 },  // Total Receipts
    { wch: 15 },  // Total Payments
    { wch: 15 }   // Balance
  ]

  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')

  // Create individual sheets for each company
  data.forEach((company, index) => {
    const sheetData: (string | number)[][] = [
      [company.company_name],
      ['Location: ' + (company.company_location || 'N/A')],
      [],
      ['Serial No.', 'Date', 'Description', 'Your Ref', 'Receipt', 'Payment', 'Balance']
    ]

    let runningBalance = 0

    company.transactions.forEach((transaction) => {
      runningBalance += (transaction.receipt_amount || 0) - (transaction.payment_amount || 0)
      
      sheetData.push([
        transaction.serial_number,
        transaction.transaction_date,
        transaction.description,
        transaction.your_ref || '',
        transaction.receipt_amount,
        transaction.payment_amount,
        runningBalance
      ])
    })

    // Add totals row
    const totalReceipts = company.transactions.reduce((sum, t) => sum + (t.receipt_amount || 0), 0)
    const totalPayments = company.transactions.reduce((sum, t) => sum + (t.payment_amount || 0), 0)
    
    sheetData.push([])
    sheetData.push(['', '', 'TOTALS:', '', totalReceipts, totalPayments, runningBalance])

    const companySheet = XLSX.utils.aoa_to_sheet(sheetData)

    // Set column widths
    companySheet['!cols'] = [
      { wch: 10 },  // Serial No.
      { wch: 12 },  // Date
      { wch: 50 },  // Description
      { wch: 20 },  // Your Ref
      { wch: 15 },  // Receipt
      { wch: 15 },  // Payment
      { wch: 15 }   // Balance
    ]

    // Sanitize sheet name (Excel has restrictions)
    let sheetName = company.company_name
      .replace(/[:\\\/\?\*\[\]]/g, '') // Remove invalid characters
      .substring(0, 31) // Max 31 characters for sheet names
    
    // Ensure unique sheet name
    let finalSheetName = sheetName
    let counter = 1
    while (workbook.SheetNames.includes(finalSheetName)) {
      finalSheetName = `${sheetName.substring(0, 28)}_${counter}`
      counter++
    }

    XLSX.utils.book_append_sheet(workbook, companySheet, finalSheetName)
  })

  return workbook
}

/**
 * Download Excel file
 */
export function downloadExcel(workbook: XLSX.WorkBook, filename: string): void {
  XLSX.writeFile(workbook, filename)
}

/**
 * Convert ledger data to CSV format (legacy support)
 */
export function convertLedgerToCSV(data: CompanyLedgerData[]): string {
  if (data.length === 0) {
    return "No data available"
  }

  // CSV Header
  const headers = [
    "Company Name",
    "Location",
    "Serial No.",
    "Date",
    "Description",
    "Your Ref",
    "Receipt Amount",
    "Payment Amount",
    "Balance"
  ]

  // Start with header row
  let csv = headers.join(",") + "\n"

  // Add data rows
  for (const company of data) {
    if (company.transactions.length === 0) {
      // Add company row even if no transactions
      csv += `"${company.company_name}","${company.company_location || "N/A"}","","","","","","",""\n`
    } else {
      let runningBalance = 0
      
      for (const transaction of company.transactions) {
        // Calculate running balance
        runningBalance += (transaction.receipt_amount || 0) - (transaction.payment_amount || 0)
        
        // Escape quotes in strings and wrap in quotes
        const companyName = `"${(company.company_name || "").replace(/"/g, '""')}"`
        const location = `"${(company.company_location || "N/A").replace(/"/g, '""')}"`
        const description = `"${(transaction.description || "").replace(/"/g, '""')}"`
        const yourRef = `"${(transaction.your_ref || "").replace(/"/g, '""')}"`
        const date = transaction.transaction_date || ""
        
        csv += [
          companyName,
          location,
          transaction.serial_number,
          date,
          description,
          yourRef,
          transaction.receipt_amount.toFixed(2),
          transaction.payment_amount.toFixed(2),
          runningBalance.toFixed(2)
        ].join(",") + "\n"
      }
    }
  }

  return csv
}

/**
 * Download CSV file (legacy support)
 */
export function downloadCSV(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  
  if (link.download !== undefined) {
    // Create a link to the file
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", filename)
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
}

/**
 * Generate filename with timestamp
 */
export function generateLedgerFilename(filterType: string): string {
  const now = new Date()
  const dateStr = now.toISOString().split("T")[0] // YYYY-MM-DD
  const timeStr = now.toTimeString().split(" ")[0].replace(/:/g, "-") // HH-MM-SS
  
  return `ledger_${filterType}_${dateStr}_${timeStr}.csv`
}

/**
 * Filter transactions by date range
 */
export function filterTransactionsByDateRange(
  transactions: Transaction[],
  filterType: "overall" | "yearly" | "monthly",
  year?: number,
  month?: number
): Transaction[] {
  if (filterType === "overall") {
    return transactions
  }

  return transactions.filter(transaction => {
    const transactionDate = new Date(transaction.transaction_date)
    const transactionYear = transactionDate.getFullYear()
    const transactionMonth = transactionDate.getMonth() + 1 // 1-12

    if (filterType === "yearly" && year) {
      return transactionYear === year
    }

    if (filterType === "monthly" && year && month) {
      return transactionYear === year && transactionMonth === month
    }

    return true
  })
}
