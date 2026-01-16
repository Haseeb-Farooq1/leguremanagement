/**
 * Utility script to revert bills that were incorrectly approved
 * (bills without job expenses that were approved)
 * 
 * This script will:
 * 1. Find all bills with status 'sent' that don't have matching job expenses
 * 2. Delete their transactions from the ledger
 * 3. Revert their status back to 'draft'
 */

import { createClient } from "@supabase/supabase-js"

// Helper function to normalize city codes
function normalizeCityCode(city: string): string {
  const normalized = city.toLowerCase().trim()
  if (normalized === 'kar' || normalized === 'karachi' || normalized === 'khi') {
    return 'kar'
  }
  if (normalized === 'lhr' || normalized === 'lahore' || normalized === 'lah') {
    return 'lhr'
  }
  return normalized
}

export async function revertIncorrectlyApprovedBills() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  const supabase = createClient(supabaseUrl, supabaseKey)

  console.log("Starting to identify and revert incorrectly approved bills...")

  try {
    // Fetch all bills with 'sent' status
    const { data: sentBills, error: billsError } = await supabase
      .from("bills")
      .select("*")
      .eq("status", "sent")

    if (billsError) {
      console.error("Error fetching sent bills:", billsError)
      return { success: false, error: billsError }
    }

    console.log(`Found ${sentBills?.length || 0} sent bills`)

    // Fetch all job expenses
    const { data: jobExpenses, error: expensesError } = await supabase
      .from("job_expenses")
      .select("bill_number, city, total_expenses")

    if (expensesError) {
      console.error("Error fetching job expenses:", expensesError)
      return { success: false, error: expensesError }
    }

    // Create a map of job expenses
    const expensesMap = new Map<string, number>()
    if (jobExpenses) {
      jobExpenses.forEach(expense => {
        const normalizedCity = normalizeCityCode(expense.city)
        const key = `${expense.bill_number}-${normalizedCity}`
        expensesMap.set(key, expense.total_expenses)
      })
    }

    console.log(`Found ${expensesMap.size} job expenses`)

    // Find bills without job expenses
    const billsToRevert = []
    for (const bill of sentBills || []) {
      const expenseKey = `${bill.bill_no}-${normalizeCityCode(bill.city)}`
      const jobExpense = expensesMap.get(expenseKey) || 0
      
      if (jobExpense === 0) {
        billsToRevert.push(bill)
        console.log(`Bill ${bill.bill_no} (${bill.city}) has no job expense - will revert`)
      }
    }

    console.log(`Found ${billsToRevert.length} bills to revert`)

    if (billsToRevert.length === 0) {
      console.log("No bills need to be reverted")
      return { success: true, reverted: 0, message: "No bills needed reverting" }
    }

    // Revert each bill
    const revertedBills = []
    const errors = []

    for (const bill of billsToRevert) {
      try {
        console.log(`Reverting bill ${bill.bill_no}...`)

        // Find and delete the transaction(s) for this bill
        const { data: transactions, error: findError } = await supabase
          .from("transactions")
          .select("*")
          .eq("company_id", bill.company_id)
          .ilike("description", `%Bill ${bill.bill_no}%`)

        if (findError) {
          console.error(`Error finding transactions for bill ${bill.bill_no}:`, findError)
          errors.push({ bill: bill.bill_no, error: findError.message })
          continue
        }

        if (transactions && transactions.length > 0) {
          for (const transaction of transactions) {
            const { error: deleteError } = await supabase
              .from("transactions")
              .delete()
              .eq("id", transaction.id)

            if (deleteError) {
              console.error(`Error deleting transaction for bill ${bill.bill_no}:`, deleteError)
              errors.push({ bill: bill.bill_no, error: deleteError.message })
              continue
            }
            console.log(`Deleted transaction ${transaction.id} for bill ${bill.bill_no}`)
          }
        }

        // Revert bill status to draft
        const { error: updateError } = await supabase
          .from("bills")
          .update({ status: "draft" })
          .eq("id", bill.id)

        if (updateError) {
          console.error(`Error reverting bill ${bill.bill_no} status:`, updateError)
          errors.push({ bill: bill.bill_no, error: updateError.message })
          continue
        }

        console.log(`Successfully reverted bill ${bill.bill_no}`)
        revertedBills.push(bill.bill_no)
      } catch (error: any) {
        console.error(`Unexpected error reverting bill ${bill.bill_no}:`, error)
        errors.push({ bill: bill.bill_no, error: error.message })
      }
    }

    console.log(`\nRevert complete:`)
    console.log(`- Successfully reverted: ${revertedBills.length} bills`)
    console.log(`- Errors: ${errors.length}`)
    
    if (revertedBills.length > 0) {
      console.log(`\nReverted bills: ${revertedBills.join(", ")}`)
    }
    
    if (errors.length > 0) {
      console.log(`\nErrors:`, errors)
    }

    return {
      success: true,
      reverted: revertedBills.length,
      revertedBills,
      errors
    }

  } catch (error: any) {
    console.error("Unexpected error during revert process:", error)
    return { success: false, error: error.message }
  }
}
