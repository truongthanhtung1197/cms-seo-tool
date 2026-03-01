# Phase 07 — Admin Pages

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: [phase-05](./phase-05-user-dashboard-campaigns.md), [phase-06](./phase-06-wallet.md)
- Reference: `docs/frontend-integration.md` §3.4–3.9, §4.2 (Admin pages)

## Overview
- **Priority:** P1
- **Status:** completed
- **Description:** Build all admin-only pages: campaigns (all users), tools + pricing, proxies, workers, wallets, users.

## Key Insights
- All admin pages require SUPER_ADMIN role (enforced by admin layout + middleware)
- Admin pages mostly CRUD tables with modals for create/edit
- Workers page is read-only with auto-refresh
- Wallet admin manages withdrawal requests (approve/reject/complete)

## Implementation Steps

### 1. Admin Campaigns (`app/(admin)/admin/campaigns/page.tsx`)
- Same as user CampaignListPage but uses `GET /seo/campaigns/admin`
- Extra column: **User** (username or displayName)
- Hook: `useAdminCampaigns(params)` → `campaignsApi.adminList(params)`
- Row click → navigate to `/campaigns/:id` (uses user campaign detail page)

### 2. Tools & Pricing (`app/(admin)/admin/tools/page.tsx`)
- **Section A: Tools List**
  - Hook: `useTools()`
  - Table: Name, Slug, Description (truncate), Active (Switch toggle), Pricing count, Actions (Edit)
  - Toggle active → `useUpdateTool()` mutation
  - Edit button → opens ToolEditDialog (name, description fields)

- **Section B: Pricing per Tool** (expandable or accordion below each tool)
  - Table: Variant, Base Price, Unit Price, Active (Switch), Actions (Edit, Delete)
  - "Add Pricing" button → PricingFormDialog
  - **PricingFormDialog:**
    | Field | Type | Validation |
    |-------|------|------------|
    | variant | Input | Required (e.g. DIRECT, GOOGLE_SEARCH, SOCIAL_REFER) |
    | basePrice | NumberInput | >= 0 |
    | unitPrice | NumberInput | >= 0 |
    | isActive | Switch | default true |
  - Edit: pre-fill form, PATCH on submit
  - Delete: confirm dialog → DELETE

### 3. Proxies Management (`app/(admin)/admin/proxies/page.tsx`)
- **Hooks:** `useProxies(params)`, `useCreateProxy()`, `useBulkImportProxies()`, `useUpdateProxy()`, `useDeleteProxy()`
- **Filters:** Status (active/inactive/all), Country (text input), Protocol (http/https/socks5/all)
- **Table:**
  | Column | Field | Format |
  |--------|-------|--------|
  | Host | host | monospace |
  | Port | port | number |
  | Protocol | protocol | Badge |
  | Country | country | flag emoji or code |
  | Type | type | residential/datacenter |
  | Status | status | StatusBadge + toggle action |
  | Fail Count | failCount | number, red if > 5 |
  | Last Used | lastUsedAt | formatRelativeTime |
  | Actions | — | Edit, Toggle status, Delete |

- **ProxyCreateDialog:** host, port, username, password, protocol, country, type
- **BulkImportDialog:**
  - Textarea input, one proxy per line: `host:port:username:password:protocol`
  - Parse on submit → create array of CreateProxyDto → `POST /proxies/bulk`
  - Show count of successful imports
- **Delete:** Confirm dialog

### 4. Workers Monitor (`app/(admin)/admin/workers/page.tsx`)
- **Hook:** `useWorkers()` with `refetchInterval: 30000`
- **Display:** Card grid layout (one card per worker)
- **WorkerCard:**
  - Header: Worker name + status dot (green/red/yellow)
  - VPS IP: monospace
  - Threads: `currentThreads / maxThreads` with mini bar
  - Last heartbeat: formatRelativeTime (e.g. "2 min ago")
  - Status text: ONLINE/OFFLINE/BUSY
- **Alternative:** Table view with same columns if many workers
- **No create/edit** — workers register themselves via heartbeat

### 5. Admin Wallets (`app/(admin)/admin/wallets/page.tsx`)
- **Layout:** Two sections — Withdrawal Requests management + User Wallet lookup

- **Section A: Withdrawal Requests**
  - Hook: `useAdminWithdrawalRequests(params)`
  - Filter: Status (PENDING/APPROVED/REJECTED/COMPLETED/All)
  - Table:
    | Column | Field | Format |
    |--------|-------|--------|
    | Code | code | monospace |
    | User | userId | resolve to username (or show ID) |
    | Amount | amount | formatCurrency |
    | Bank | bankName + bankNumber | combined |
    | Name on Card | bankNameInCard | text |
    | USDT | usdt | show if present |
    | Status | status | StatusBadge |
    | Note | note | truncate, tooltip |
    | Requested | createdAt | formatDate |
    | Actions | — | Update Status button |
  - **UpdateStatusDialog:**
    - Select: APPROVED, REJECTED, COMPLETED (options depend on current status)
    - If REJECTED: show rejectionReason textarea (required)
    - Submit → `PATCH /wallet/admin/withdrawal-requests/:id/status`

- **Section B: User Wallet Lookup**
  - Search input: enter userId → fetch `GET /wallet/admin/users/:userId`
  - Display: WalletCard (balance, currency)
  - Transaction history for that user: `GET /wallet/admin/transactions?userId=X`

### 6. User Management (`app/(admin)/admin/users/page.tsx`)
- **Hooks:** `useUsers(params)`, `useCreateUser()`, `useUpdateUser()`, `useDeleteUser()`, `useBlockUser()`, `useResetPassword()`
- **Filters:** Search (text), Role (multi-select from Role enum)
- **Table:**
  | Column | Field | Format |
  |--------|-------|--------|
  | Username | username | text |
  | Display Name | displayName | text or "—" |
  | Email | email | text or "—" |
  | Role | role.roleName | Badge |
  | Status | lockedAt | "Active" (green) or "Blocked" (red) |
  | Created | createdAt | formatDate |
  | Actions | — | Edit, Block/Unblock, Reset Password, Delete |

- **CreateUserDialog:** username, password, displayName, email, phone, roleId (select from roles)
- **EditUserDialog:** displayName, email, phone, roleId (no username/password change)
- **BlockUserDialog:** Confirm → `PATCH /users/block` with `{ userId, isBlocked: true/false }`
- **ResetPasswordDialog:** newPassword input → `POST /auth/reset-password` with `{ userId, newPassword }`
- **DeleteUser:** Confirm dialog → `DELETE /users/:id`

## Related Code Files
- Create: 6 page files under `app/(admin)/admin/`
- Uses: All hooks from `lib/hooks/`, all API modules
- Uses: All shared components (DataTable, StatusBadge, ConfirmDialog, PageHeader)

## Todo
- [x] Build admin campaigns page (admin endpoint + user column)
- [x] Build tools page with edit dialog
- [x] Build pricing section with CRUD dialogs
- [x] Build proxies page with filters + CRUD + bulk import
- [x] Build workers monitor with card grid + auto-refresh
- [x] Build admin wallets with withdrawal management
- [x] Build admin wallet user lookup
- [x] Build user management with CRUD + block/reset
- [x] Test all CRUD operations
- [x] Test role protection (non-admin can't access)

## Success Criteria
- All admin pages accessible only by SUPER_ADMIN
- Tools: can edit name/description, toggle active, manage pricing variants
- Proxies: CRUD works, bulk import parses correctly, status toggle works
- Workers: cards show real-time status, auto-refresh every 30s
- Wallets: can approve/reject withdrawals, view user wallets
- Users: CRUD works, block/unblock works, reset password works

## Risk Assessment
- **Bulk proxy import:** Parsing text format could fail — need good error display for invalid lines
- **Withdrawal status transitions:** Backend enforces valid transitions — FE should only show valid next statuses
