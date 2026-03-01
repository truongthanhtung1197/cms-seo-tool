# Phase 05 — User Dashboard & Campaigns

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: [phase-04](./phase-04-layout-shell.md)
- Reference: `docs/frontend-integration.md` §3.2, §4.2, §5

## Overview
- **Priority:** P1
- **Status:** completed
- **Description:** Build dashboard home, campaign list, create campaign (with cost calculator), and campaign detail with sessions.

## Key Insights
- Cost formula: `costPerSession = basePrice + (internalClicks × unitPrice)`, `totalCost = totalSessions × costPerSession`
- Pricing fetched from `GET /tools` → find slug `seo-traffic` → nested pricings
- Campaign detail polls every 10s while status=RUNNING
- Campaigns have ownership — user can only see own campaigns
- Conditional form fields based on trafficType

## Implementation Steps

### 1. Dashboard Page (`app/(dashboard)/dashboard/page.tsx`)
- **Components:** WalletBalanceCard, ActiveCampaignsCard, RecentCampaignsList, QuickCreateButton
- **API calls:**
  - `useWallet()` → display balance in card
  - `useCampaigns({ limit: 5, sortOrder: 'DESC' })` → recent campaigns list
- **WalletBalanceCard:** Show balance formatted as VND, link to `/wallet`
- **ActiveCampaignsCard:** Count campaigns where status=RUNNING from recent list
- **RecentCampaignsList:** Mini table — Domain, Traffic Type, Status badge, Progress (completed/total)
- **QuickCreateButton:** Link to `/campaigns/new`
- **Admin extra:** If `isAdmin`, show summary card linking to `/admin/workers`

### 2. Campaign List Page (`app/(dashboard)/campaigns/page.tsx`)
- **Components:** PageHeader (title + "New Campaign" button), CampaignFilters, DataTable
- **Hooks:** `useCampaigns(params)` with pagination
- **Filters:**
  - Status: Select → `SeoCampaignStatus` options + "All"
  - Traffic Type: Select → `SeoTrafficType` options + "All"
  - Sort: ASC/DESC by createdAt
- **Table columns:**
  | Column | Field | Format |
  |--------|-------|--------|
  | ID | id | number |
  | Domain | domain | text, truncate if long |
  | Traffic Type | trafficType | Badge |
  | Status | status | StatusBadge |
  | Progress | completedSessions/totalSessions | "25/100" + mini progress bar |
  | Cost | totalCost | formatCurrency |
  | Created | createdAt | formatDate |
  | Actions | — | Dropdown: View, Pause, Resume, Cancel |
- **Actions logic:**
  - View: navigate to `/campaigns/:id`
  - Pause: show confirm → `usePauseCampaign()` (only if RUNNING)
  - Resume: `useResumeCampaign()` (only if PAUSED)
  - Cancel: show confirm → `useCancelCampaign()` (only if RUNNING or PAUSED)

### 3. Create Campaign Page (`app/(dashboard)/campaigns/new/page.tsx`)
- **Components:** CampaignForm, CostPreviewCard
- **Hooks:** `useTools()` (fetch pricing), `useWallet()` (balance), `useCreateCampaign()`
- **Form (React Hook Form + Zod):**

  | Field | Type | Condition | Validation |
  |-------|------|-----------|------------|
  | trafficType | RadioGroup | Always | Required, enum |
  | keyword | Input | Show if GOOGLE_SEARCH | Required if GOOGLE_SEARCH |
  | domain | Input | Always | Required, valid URL/hostname |
  | referrerSource | Select | Show if SOCIAL_REFER | Optional (facebook, x, tiktok, reddit, or custom) |
  | totalSessions | NumberInput | Always | 1–10000 |
  | internalClicks | NumberInput | Always | min 0 |
  | timeOnLanding | NumberInput | Always | min 3, default 10 |
  | timeOnSubpage | NumberInput | Always | min 3, default 10 |
  | deviceType | RadioGroup/Toggle | Always | DESKTOP/MOBILE, default DESKTOP |

- **CostPreviewCard (live calculation):**
  ```
  Watch form values (trafficType, totalSessions, internalClicks)
  → lookup pricing: tools.find(t => t.slug === 'seo-traffic').pricings.find(p => p.variant === trafficType && p.isActive)
  → costPerSession = pricing.basePrice + (internalClicks × pricing.unitPrice)
  → totalCost = totalSessions × costPerSession
  Display:
    Base price: 500/session
    Click cost: 3 × 100 = 300/session
    Cost per session: 800
    Total: 50 × 800 = 40,000 credits
    Your balance: 100,000 credits ✓ (or ⚠ Insufficient)
  ```
- **Submit:** Disable if balance insufficient. On success → toast + redirect `/campaigns/:id`
- **Error handling:** Show API errors (e.g. "Insufficient wallet balance", "Tool not active")

### 4. Campaign Detail Page (`app/(dashboard)/campaigns/[id]/page.tsx`)
- **Components:** CampaignInfoCard, ProgressSection, ActionButtons, SessionsTable
- **Hooks:** `useCampaign(id)`, `useCampaignSessions(id, params)`, pause/resume/cancel mutations
- **Auto-refresh:** `refetchInterval: campaign.status === 'RUNNING' ? 10000 : false`

- **CampaignInfoCard:**
  - Status badge (large)
  - Grid layout: keyword, domain, traffic type, device, referrer source
  - Times: timeOnLanding, timeOnSubpage, internalClicks
  - Cost: totalCost formatted

- **ProgressSection:**
  - Progress bar: `(completedSessions + failedSessions) / totalSessions × 100%`
  - Stats row: Total, Completed (green), Failed (red), Remaining (gray)
  - Text: "45 of 100 sessions completed (5 failed)"

- **ActionButtons:**
  - Pause (if RUNNING) → confirm dialog
  - Resume (if PAUSED) → no confirm needed
  - Cancel (if RUNNING/PAUSED) → confirm dialog with warning "This will refund X remaining sessions"

- **SessionsTable:**
  - Filter by status (select)
  - Paginated via `useCampaignSessions()`
  - Columns:
    | Column | Field | Notes |
    |--------|-------|-------|
    | ID | id | |
    | Status | status | StatusBadge |
    | IP | ipUsed | monospace |
    | Device | deviceUa | truncate, tooltip for full |
    | Duration | totalDuration | formatDuration |
    | Google Position | googlePageFound/googlePositionFound | "Page 1, #3" or "—" |
    | Fallback | fallbackToDirect | "Yes"/"No" (only for GOOGLE_SEARCH) |
    | Pages | pagesVisited | number |
    | Error | errorMessage | truncate, tooltip (only if FAILED) |
    | Started | startTime | formatDate |

## Related Code Files
- Create: `app/(dashboard)/dashboard/page.tsx`
- Create: `app/(dashboard)/campaigns/page.tsx`, `new/page.tsx`, `[id]/page.tsx`
- Uses: `lib/hooks/use-campaigns.ts`, `use-wallet.ts`, `use-tools.ts`
- Uses: `components/shared/data-table.tsx`, `status-badge.tsx`, `confirm-dialog.tsx`

## Todo
- [x] Build dashboard page with wallet + campaign cards
- [x] Build campaign list with filters + paginated table
- [x] Build create campaign form with conditional fields
- [x] Build cost preview card with live calculation
- [x] Build campaign detail page with info card + progress
- [x] Build sessions table with pagination + filters
- [x] Implement pause/resume/cancel with confirm dialogs
- [x] Add auto-refresh polling for RUNNING campaigns
- [x] Test full flow: create → view list → detail → pause/resume/cancel

## Success Criteria
- Dashboard shows wallet balance + recent campaigns
- Campaign list filters and paginates correctly
- Create form shows/hides fields based on trafficType
- Cost calculator matches backend formula exactly
- Submit disabled when balance insufficient
- Campaign detail auto-refreshes while RUNNING
- Sessions table loads and paginates
- Pause/Resume/Cancel work with proper state transitions

## Risk Assessment
- **Pricing lookup:** If tool `seo-traffic` doesn't exist or has no active pricing, form should show error state
- **Race condition:** User creates campaign while balance changes — backend handles this (pessimistic lock), FE just shows error
