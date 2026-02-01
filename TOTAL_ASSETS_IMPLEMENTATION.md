# Total Assets Management Feature

## Overview
A new admin-only feature for tracking monthly total assets, liabilities, and net worth. Similar to the Monthly Expenses feature in Analytics, this allows admins to manage and track the company's financial position on a monthly basis.

## Access Control
- **Only accessible to**: `admin@whiteway.com`
- Other admin users can see the navigation but only this specific email can access the page
- Redirects unauthorized users to home page with an access denied message

## Features

### 1. Assets Tracking
The system tracks four main categories of assets:

#### a) **Bank Balance**
- Manually entered by admin
- Current cash and bank account balances

#### b) **Outstandings (Parties Balance)**
- **Auto-calculated** from Client Summary
- Represents total receivables from all approved bills up to the selected month
- Read-only field (automatically updated based on bills data)

#### c) **Shipping Security**
- Manually entered by admin
- Security deposits held with shipping companies

#### d) **Loan to Others**
- Dynamic table with unlimited entries
- Each entry has:
  - Description (e.g., "Loan to ABC Company")
  - Amount (PKR)
- Can add/delete multiple loan entries
- Total automatically calculated

### 2. Liabilities Tracking
- Dynamic table similar to Loans
- Each entry has:
  - Description (e.g., "Bank Loan", "Credit Line")
  - Amount (PKR)
- Can add/delete multiple liability entries
- Total automatically calculated

### 3. Calculations

**Total Assets** = Bank Balance + Outstandings + Shipping Security + Total Loans

**Net Assets** = Total Assets - Total Liabilities

### 4. Month/Year Selection
- Select any month from January to December
- Select year from 2024 to 2028
- Data is saved per month/year combination
- Each month maintains its own independent set of data

## Database Schema

### Tables Created

#### 1. `asset_loans`
```sql
- id (uuid, primary key)
- month (integer, 1-12)
- year (integer, 2020-2100)
- description (text)
- amount (numeric)
- created_at (timestamp)
- updated_at (timestamp)
```

#### 2. `asset_liabilities`
```sql
- id (uuid, primary key)
- month (integer, 1-12)
- year (integer, 2020-2100)
- description (text)
- amount (numeric)
- created_at (timestamp)
- updated_at (timestamp)
```

#### 3. `monthly_assets`
```sql
- id (uuid, primary key)
- month (integer, 1-12)
- year (integer, 2020-2100)
- bank_balance (numeric)
- outstandings (numeric)
- shipping_security (numeric)
- total_loans (numeric)
- total_assets (numeric)
- total_liabilities (numeric)
- net_assets (numeric)
- created_at (timestamp)
- updated_at (timestamp)
- UNIQUE constraint on (month, year)
```

## Installation Steps

### 1. Run Database Migration
```bash
# Option 1: Using Node.js script
npx tsx lib/setup-assets-tables.ts

# Option 2: Execute SQL directly in Supabase Dashboard
# Copy contents of migrations/create_monthly_assets.sql and run in SQL Editor
```

### 2. Verify Tables Created
Check in Supabase Dashboard that these tables exist:
- `asset_loans`
- `asset_liabilities`
- `monthly_assets`

### 3. Test Access
1. Login as `admin@whiteway.com`
2. Click "Total Assets" button in navigation
3. Verify page loads correctly

## Usage Guide

### Adding Monthly Assets Data

1. **Select Month/Year**
   - Choose the month and year you want to manage

2. **Enter Fixed Assets**
   - Bank Balance: Enter current bank balance
   - Outstandings: Auto-calculated (view only)
   - Shipping Security: Enter security deposit amount

3. **Add Loans to Others**
   - Click in the description field
   - Enter description (e.g., "Loan to XYZ Company")
   - Enter amount
   - Click "Add" button
   - Repeat for multiple loans

4. **Add Liabilities**
   - Click in the description field
   - Enter description (e.g., "Bank Loan from ABC Bank")
   - Enter amount
   - Click "Add" button
   - Repeat for multiple liabilities

5. **Review Calculations**
   - Total Assets shown in green card
   - Total Liabilities shown in red card
   - Net Assets shown in blue/red card (blue if positive, red if negative)

6. **Save**
   - Click "Save Monthly Assets" button
   - Success toast notification appears
   - Data is saved for the selected month/year

### Editing Existing Data

1. Select the month/year you want to edit
2. Existing data loads automatically
3. Modify any fields
4. Add or delete loan/liability entries
5. Click "Save Monthly Assets"

### Deleting Entries

- **Loans**: Click trash icon next to any loan entry
- **Liabilities**: Click trash icon next to any liability entry
- Changes are immediate (no need to save)

## UI/UX Features

### Design
- Matches the overall website theme
- Uses gradient cards for visual hierarchy
- Color coding:
  - Green for assets
  - Red for liabilities
  - Blue/Red for net assets (positive/negative)

### Animations
- Smooth fade-in animations using Framer Motion
- Staggered entry animations for better UX
- Loading states with spinner

### Visual Indicators
- Icons for each section (Wallet, Dollar Sign, Users, Shield, etc.)
- Color-coded cards for easy identification
- Real-time calculation updates

## Navigation

### Location
- Navigation button appears in the main tabs area
- Positioned after "Analytics" button
- Only visible to `admin@whiteway.com`

### Icon
- Uses DollarSign icon (from lucide-react)
- Label: "Total Assets"

## Files Created/Modified

### New Files
1. `app/assets/page.tsx` - Main assets page with auth check
2. `components/assets-manager.tsx` - Complete assets management interface
3. `migrations/create_monthly_assets.sql` - Database schema
4. `lib/setup-assets-tables.ts` - Migration helper script
5. `TOTAL_ASSETS_IMPLEMENTATION.md` - This documentation

### Modified Files
1. `app/page.tsx` - Added navigation button for admin

## API Interactions

### Supabase Queries Used
- `SELECT` from `asset_loans`, `asset_liabilities`, `monthly_assets`
- `INSERT` for new loan/liability entries
- `DELETE` for removing entries
- `UPSERT` for saving monthly assets summary
- Join with `bills` table for calculating outstandings

## Error Handling
- Toast notifications for all actions (success/error)
- Graceful handling of missing data
- Validation for required fields
- Console logging for debugging

## Security
- Row Level Security (RLS) enabled on all tables
- Policies for authenticated users only
- Client-side route protection
- Admin email verification

## Future Enhancements (Optional)
- Historical trends chart showing net assets over time
- Export to PDF/Excel functionality
- Comparison between months/years
- Budget vs actual tracking
- Alert notifications for negative net assets

## Troubleshooting

### "Access Denied" Message
- Verify logged in as `admin@whiteway.com`
- Check browser console for errors
- Clear cache and retry

### Tables Not Found Error
- Run migration: `npx tsx lib/setup-assets-tables.ts`
- Or manually execute SQL in Supabase Dashboard

### Outstandings Not Calculating
- Ensure bills table has data
- Check bills have 'approved' status
- Verify date filter is correct

### Save Not Working
- Check browser console for errors
- Verify Supabase connection
- Check RLS policies are applied

## Support
For issues or questions, contact the development team or check the application logs in Supabase Dashboard.
