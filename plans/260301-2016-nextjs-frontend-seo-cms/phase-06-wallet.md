# Phase 06 — Wallet

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: [phase-04](./phase-04-layout-shell.md)
- Reference: `docs/frontend-integration.md` §3.3, §4.2 (WalletPage)

## Overview
- **Priority:** P1
- **Status:** completed
- **Description:** Build wallet page with balance display, transaction history, and withdrawal requests.

## Implementation Steps

### 1. Wallet Page (`app/(dashboard)/wallet/page.tsx`)
- Layout: BalanceCard on top, then tabbed view (Transactions | Withdrawals)
- **Hooks:** `useWallet()`, `useWalletTransactions(params)`, `useWithdrawalRequests(params)`, `useCreateWithdrawal()`

### 2. BalanceCard
- Large balance display: `formatCurrency(wallet.balance)` + currency label
- Quick actions: "Create Campaign" → `/campaigns/new`, "Request Withdrawal" → opens form

### 3. Transaction History Tab
- **Filter:** Type select → WalletTransactionType values + "All"
- **Table columns:**
  | Column | Field | Format |
  |--------|-------|--------|
  | Date | createdAt | formatDate |
  | Type | type | Badge (color-coded) |
  | Amount | amount | +/- prefix, green for credit, red for debit |
  | Balance After | balanceAfter | formatCurrency |
  | Description | description | text or "—" |
  | Reference | referenceType + referenceId | link to campaign if SEO_CAMPAIGN/SEO_SESSION |
- **Type badge colors:**
  - ORDER_COMPLETED → Green
  - CAMPAIGN_CHARGE → Red
  - CAMPAIGN_REFUND → Green
  - WITHDRAWAL → Red
- **Pagination:** standard DataTable pagination

### 4. Withdrawal Requests Tab
- Split layout: WithdrawalRequestForm (card) + WithdrawalRequestsList (table)

- **WithdrawalRequestForm:**
  | Field | Type | Validation |
  |-------|------|------------|
  | amount | NumberInput | > 0, <= wallet.balance |
  | bankName | Input | Required |
  | bankNumber | Input | Required |
  | bankNameInCard | Input | Required |
  | usdt | Input | Optional |
  | note | Textarea | Optional |
  - Submit → `useCreateWithdrawal()` → toast success → invalidate list
  - Show current balance for reference

- **WithdrawalRequestsList:**
  | Column | Field | Format |
  |--------|-------|--------|
  | Code | code | monospace |
  | Amount | amount | formatCurrency |
  | Bank | bankName + bankNumber | combined |
  | Status | status | StatusBadge |
  | Reason | rejectionReason | show if REJECTED |
  | Requested | createdAt | formatDate |

## Related Code Files
- Create: `app/(dashboard)/wallet/page.tsx`
- Uses: `lib/hooks/use-wallet.ts`, `lib/api/wallet.ts`
- Uses: `components/shared/data-table.tsx`, `status-badge.tsx`

## Todo
- [x] Build wallet page layout with balance card
- [x] Build transaction history table with type filter
- [x] Build withdrawal request form with validation
- [x] Build withdrawal requests list
- [x] Wire up mutations + invalidation
- [x] Test: view balance, filter transactions, create withdrawal

## Success Criteria
- Balance displays correctly in VND format
- Transaction history filters by type, paginates
- Amount shows +/- with color coding
- Withdrawal form validates (amount <= balance)
- Withdrawal list shows status badges
- New withdrawal appears in list after creation
