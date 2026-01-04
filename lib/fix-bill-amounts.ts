import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

// Load environment variables
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing environment variables!')
  console.error('NEXT_PUBLIC_SUPABASE_URL:', supabaseUrl ? 'Set' : 'Missing')
  console.error('NEXT_PUBLIC_SUPABASE_ANON_KEY:', supabaseKey ? 'Set' : 'Missing')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function fixBillAmounts() {
  console.log('Starting bill amounts fix...')

  try {
    // Fetch all bills
    const { data: bills, error: billsError } = await supabase
      .from('bills')
      .select('id, bill_no, advance_amount')

    if (billsError) {
      console.error('Error fetching bills:', billsError)
      return
    }

    console.log(`Found ${bills?.length || 0} bills to process`)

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
          console.error(`Error fetching expenses for bill ${bill.bill_no}:`, expensesError)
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
          console.error(`Error updating bill ${bill.bill_no}:`, updateError)
          errorCount++
        } else {
          console.log(`✓ Fixed bill ${bill.bill_no}: total=${totalAmount}, balance=${balanceAmount}`)
          successCount++
        }
      } catch (error) {
        console.error(`Error processing bill ${bill.bill_no}:`, error)
        errorCount++
      }
    }

    console.log('\n=== Summary ===')
    console.log(`Successfully updated: ${successCount} bills`)
    console.log(`Errors: ${errorCount} bills`)
    console.log('Migration complete!')

  } catch (error) {
    console.error('Migration failed:', error)
  }
}

// Run the migration
fixBillAmounts()
