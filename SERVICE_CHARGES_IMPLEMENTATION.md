# Service Charges & City-Based Billing Implementation

## Overview
This update implements city-based billing with automatic service charges management for the clearing management system.

## Features Implemented

### 1. City Selection for Bills
- Added `city` field to bills (KAR/LHR)
- Bills can now be created for either Karachi or Lahore operations
- City selection appears in both Create Bill and Edit Bill dialogs
- City information is displayed in the bills list with a badge

### 2. Company Service Charges Management
- Added `service_charges_kar` and `service_charges_lhr` columns to companies table
- Each company can have different service charges for Karachi and Lahore
- Service charges are configurable per company and per city

### 3. Add Company Dialog Enhanced
- Added service charges input fields for both KAR and LHR
- Service charges are set during company creation
- Input validation for numeric values

### 4. Automatic Service Charges Population
- When creating a bill, service charges are automatically added based on:
  - Selected company
  - Selected city (KAR/LHR)
- Service charges appear as the last line item in bills
- Automatic population only occurs if service charges don't already exist in the bill

### 5. Service Charges Management Interface
- New "Service Charges" tab for admins
- View all companies and their service charges
- Edit service charges for any company with a dedicated dialog
- Real-time updates and validation

### 6. Bill Display & Sorting
- Service charges always appear at the end of bill line items
- Special sort_order (9999) ensures service charges are last
- Consistent display across Create, Edit, View, and Print bill interfaces

## Database Changes

### SQL Migrations Required
Run these SQL commands in your Supabase dashboard:

1. **Add service charges to companies table:**
```sql
ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS service_charges_kar DECIMAL(12,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS service_charges_lhr DECIMAL(12,2) DEFAULT 0;

COMMENT ON COLUMN companies.service_charges_kar IS 'Service charges for Karachi operations';
COMMENT ON COLUMN companies.service_charges_lhr IS 'Service charges for Lahore operations';
```

2. **Add city to bills table:**
```sql
ALTER TABLE bills 
ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'KAR';

ALTER TABLE bills 
ADD CONSTRAINT check_valid_city CHECK (city IN ('KAR', 'LHR'));

COMMENT ON COLUMN bills.city IS 'City where the bill is processed - either KAR (Karachi) or LHR (Lahore)';
```

## New Components Created

1. **EditServiceChargesDialog** (`components/edit-service-charges-dialog.tsx`)
   - Modal for editing company service charges
   - Form validation and error handling
   - Success feedback

2. **ServiceChargesManager** (`components/service-charges-manager.tsx`)
   - Main interface for managing all company service charges
   - Grid layout showing all companies
   - Quick edit access for each company

## Updated Components

1. **AddCompanyDialog**
   - Added service charges input fields
   - Updated form schema and validation

2. **CreateBillDialog**
   - Added city selection field
   - Auto-population logic for service charges
   - Enhanced company interface

3. **EditBillDialog**
   - Added city selection field
   - Updated to handle city in form and database operations

4. **BillManager**
   - Added city column to bills table
   - Updated Bill interface to include city

5. **Main App Page**
   - Added Service Charges tab for admins
   - Updated tab layout to accommodate new tab

## Usage Instructions

### For Admins:
1. **Setting up companies:** When adding a new company, enter service charges for both Karachi and Lahore
2. **Managing service charges:** Use the "Service Charges" tab to view and edit charges for existing companies
3. **Monitoring bills:** Bills now show the city (KAR/LHR) they were created for

### For Users:
1. **Creating bills:** Select both company and city when creating a bill
2. **Automatic charges:** Service charges will be automatically added based on your selections
3. **Editing bills:** City can be changed when editing, which may affect service charges

## Technical Details

- Service charges are identified by expense type containing "service charges" or "services charges"
- Sort order 9999 ensures service charges always appear last
- City field defaults to 'KAR' for backward compatibility
- All existing bills will default to Karachi until manually updated
- Form validation ensures only KAR or LHR can be selected as cities

## Next Steps

1. Run the database migrations in Supabase
2. Test the new functionality:
   - Create a company with service charges
   - Create a bill and verify auto-population
   - Use the Service Charges tab to edit charges
   - Verify bills display correctly with city information

The implementation ensures that service charges are always included and appear at the end of bills, making the billing process more streamlined and consistent.
