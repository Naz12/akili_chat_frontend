# Backend Issue: Payment Status Not Updated After Successful Payment

## Problem Description

When a payment is successfully processed through Chapa (or other payment gateways), the payment record in the database remains with status `"pending"` even though:
1. The payment was successfully completed at the payment gateway
2. The webhook was received and processed
3. The subscription was activated successfully

This causes the frontend payment success page to show "Payment Pending" even though the subscription is active and the payment was successful.

## Affected Endpoints

### Primary Issue: Chapa Webhook Handler
**Endpoint:** `POST /api/v1/payments/webhook/chapa`

**Current Behavior:**
- Webhook is received and processed
- Subscription is activated
- Payment record status is NOT updated from `"pending"` to `"success"`

**Expected Behavior:**
- When webhook confirms successful payment, update the payment record:
  - Set `status` to `"success"`
  - Set `transaction_id` if provided by webhook
  - Update `updated_at` timestamp
  - Link payment to subscription if applicable

### Secondary Issue: Payment Verification Endpoint
**Endpoint:** `POST /api/v1/{region}/payments/verify`

**Current Behavior:**
- Verifies payment with payment gateway
- Returns payment status from database (which may still be `"pending"`)

**Expected Behavior:**
- After verifying with payment gateway, if payment is confirmed successful:
  - Update payment record in database to `"success"`
  - Return updated payment status

## Root Cause

The webhook handler processes the payment and activates the subscription, but fails to update the payment record status in the database. This creates a data inconsistency where:
- Subscription is active (payment succeeded)
- Payment record shows pending (incorrect status)

## Required Fixes

### 1. Fix Chapa Webhook Handler (`POST /api/v1/payments/webhook/chapa`)

**Action Required:**
When webhook confirms successful payment:
1. Find the payment record by reference (`tx_ref` or `reference`)
2. Update payment status to `"success"`
3. Update `transaction_id` if provided
4. Update `updated_at` timestamp
5. Ensure payment is linked to subscription if subscription was activated

**Example Flow:**
```
1. Receive webhook with status = "success"
2. Extract payment reference (tx_ref)
3. Find payment record in database
4. Update payment.status = "success"
5. Update payment.transaction_id = webhook.transaction_id
6. Update payment.updated_at = now()
7. If subscription was activated, ensure payment.subscription_id is set
8. Save payment record
```

### 2. Fix Payment Verification Endpoint (`POST /api/v1/{region}/payments/verify`)

**Action Required:**
When verification confirms payment is successful:
1. Verify payment with payment gateway (Chapa/Stripe)
2. If gateway confirms success:
   - Update payment record in database to `"success"`
   - Update `transaction_id` if available
   - Update `updated_at` timestamp
3. Return updated payment record

**Example Flow:**
```
1. Receive verification request with reference
2. Verify payment with payment gateway API
3. If gateway returns "success":
   - Find payment record in database
   - Update payment.status = "success"
   - Update payment.transaction_id = gateway.transaction_id
   - Update payment.updated_at = now()
   - Save payment record
4. Return updated payment record
```

### 3. Fix Stripe Webhook Handler (if applicable)
**Endpoint:** `POST /api/v1/payments/webhook/stripe`

**Action Required:**
Same as Chapa webhook - ensure payment status is updated when webhook confirms successful payment.

## Testing Scenarios

### Test Case 1: Chapa Payment Success
1. User initiates payment
2. User completes payment on Chapa
3. Chapa webhook is sent to backend
4. **Verify:** Payment record status is `"success"` in database
5. **Verify:** Subscription is active
6. **Verify:** Frontend payment success page shows "Payment Successful"

### Test Case 2: Payment Verification
1. Payment is completed but webhook hasn't arrived yet
2. Frontend calls `/payments/verify` with reference
3. Backend verifies with Chapa API
4. **Verify:** Payment record status is updated to `"success"` in database
5. **Verify:** Frontend receives `status: "success"` in response

### Test Case 3: Webhook After Verification
1. Payment is verified manually (status updated)
2. Webhook arrives later
3. **Verify:** Webhook handler doesn't duplicate update but handles gracefully
4. **Verify:** Payment status remains `"success"`

## Database Schema Check

Ensure the `payments` table has the following fields:
- `id` (primary key)
- `reference` (unique, used to find payment)
- `status` (enum: pending, success, failed, refunded)
- `transaction_id` (nullable, from payment gateway)
- `subscription_id` (nullable, link to subscription)
- `updated_at` (timestamp)

## Priority

**HIGH** - This affects user experience and payment confirmation flow. Users see incorrect payment status even after successful payments.

## Impact

- Users see "Payment Pending" on success page even after successful payment
- Payment history shows incorrect status
- Frontend has to implement workarounds (checking subscription status)
- Data inconsistency between payment records and subscription status

## Notes

- Frontend has implemented a workaround that checks subscription status when payment shows pending
- This workaround should be removed once backend is fixed
- The fix should ensure atomic updates: if subscription is activated, payment status must also be updated

## Related Frontend Code

- Frontend payment success page: `src/app/payment/success/page.tsx`
- Frontend workaround: Checks `subscription.is_active` when `payment.status === "pending"`
- Once backend is fixed, the workaround can be removed

---

**Created:** [Current Date]
**Issue Type:** Bug Fix
**Severity:** High
**Status:** Pending Backend Fix

