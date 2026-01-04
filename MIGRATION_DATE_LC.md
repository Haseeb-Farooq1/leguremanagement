# Database Migration: Add L/C Date Column

## Summary
This migration adds a new `date_lc` column to the `bills` table to store the Letter of Credit (L/C) date.

## Changes Made

### 1. Database Schema
Added `date_lc DATE` column to the `bills` table.

### 2. Updated Components
The following files have been updated to support the new L/C date field:

- ✅ `components/create-bill-dialog.tsx` - Added date_lc field to form and database insert
- ✅ `components/edit-bill-dialog.tsx` - Added date_lc field to form, fetch, and database update
- ✅ `components/view-bill-dialog.tsx` - Added date_lc to interface and display
- ✅ `components/printable-bill.tsx` - Added date_lc to interface and print view
- ✅ `components/bill-manager.tsx` - Added date_lc to Bill interface
- ✅ `lib/setup-database.ts` - Added date_lc column to bills table creation script

### 3. Label Updates
- Changed "DATE" label next to GD NO to "GD DATE" for clarity
- Changed "DATE" label next to L/C NO to "L/C DATE" and now displays the date_lc value

## How to Run the Migration

### Option 1: Using Supabase SQL Editor (Recommended)
1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Run the following SQL command:

```sql
-- Add date_lc column to bills table
ALTER TABLE public.bills ADD COLUMN IF NOT EXISTS date_lc DATE;
```

### Option 2: Using the Migration File
A migration SQL file has been created at:
`migrations/add-date-lc-column.sql`

You can copy and paste its contents into your Supabase SQL editor.

## Verification
After running the migration, you should be able to:
1. Create new bills with an L/C date
2. Edit existing bills to add an L/C date
3. View the L/C date in the bill view and print dialogs
4. See "GD DATE" and "L/C DATE" labels instead of generic "DATE" labels

## Notes
- The `date_lc` field is optional and can be left empty
- Existing bills will have NULL values for date_lc until updated
- The field appears in the form between "L/C No." and "MAWB No." fields
