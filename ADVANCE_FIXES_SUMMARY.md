# Advance Fixes Summary

## Issues Fixed

### 1. **Advance Creation Issue - Fixed**
**Problem**: When creating a new advance, it appeared to overwrite the previous one instead of adding to a new line.

**Root Cause**: The issue was not in the creation logic itself, but in the advance workflow. Advances were being created with "pending_review" status instead of following the same workflow as bills.

**Solution**:
- Changed advance creation status from "pending_review" to "draft" in `create-advance-dialog.tsx`
- This ensures advances follow the same workflow as bills: Draft → Pending Review → In Ledger
- Advances are now properly added as new rows in the advance manager table

### 2. **Missing Discard Functionality - Added**
**Problem**: In the ledger section, there was only an "Approve" button for bills and advances pending review, but no way to discard/reject them.

**Solution**:
- Added `discardReviewBills()` function to move bills from "pending_review" back to "draft" status
- Added `discardReviewAdvances()` function to move advances from "pending_review" back to "draft" status
- Updated UI to show both "Approve" and "Discard" buttons side by side for both bills and advances
- Discard buttons are styled with red color to indicate rejection action

### 3. **Transaction Ledger Logic - Corrected**
**Problem**: Advances were being recorded incorrectly in the transaction ledger (as payments instead of receipts).

**Solution**:
- Fixed advance transaction recording: advances are now recorded as `receipt_amount` (money received from client) instead of `payment_amount`
- This correctly represents that advances are payments received from clients, not payments made by the company

## Changes Made

### Files Modified:

1. **`app/page.tsx`**:
   - Added import for `X` icon from lucide-react
   - Added `discardReviewBills()` function
   - Added `discardReviewAdvances()` function
   - Updated UI to show Approve/Discard buttons for both bills and advances
   - Fixed advance transaction recording logic in `addAdvancesToLedger()` and `approveReviewAdvances()`

2. **`components/create-advance-dialog.tsx`**:
   - Changed initial advance status from "pending_review" to "draft"

## Workflow Now:

### Bills:
1. **Create** → Status: "draft" → Shows in Bills tab
2. **Edit & Submit for Review** → Status: "pending_review" → Shows in Ledger "Bills Pending Review"
3. **Approve** → Status: "sent" → Added to transaction ledger
4. **Discard** → Status: "draft" → Moved back to Bills tab

### Advances:
1. **Create** → Status: "draft" → Shows in Advances tab
2. **Edit & Submit for Review** → Status: "pending_review" → Shows in Ledger "Advances Pending Review"
3. **Approve** → Status: "sent" → Added to transaction ledger as receipt
4. **Discard** → Status: "draft" → Moved back to Advances tab

## Testing Recommendations:

1. **Test Advance Creation**:
   - Create multiple advances for the same company
   - Verify each advance appears as a new row in the Advances tab
   - Verify advances have "Draft" status initially

2. **Test Ledger Workflow**:
   - Edit an advance to put it in "Pending Review"
   - Check that it appears in Ledger tab
   - Test both "Approve" and "Discard" buttons
   - Verify proper status transitions

3. **Test Transaction Recording**:
   - Approve an advance and verify it appears correctly in company ledger
   - Check that advance appears as a positive receipt amount (green)
   - Verify running balance calculations are correct

All fixes maintain backward compatibility and preserve existing data.
