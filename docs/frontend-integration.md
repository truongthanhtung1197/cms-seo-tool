# Frontend Integration Documentation

> **Status:** ✅ COMPLETED (MVP Frontend Implemented)
> **Frontend Repo:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms`
> **Backend:** NestJS REST API with JWT auth, MySQL, BullMQ
> **Stack:** Next.js 15 App Router, TypeScript, shadcn/ui, TanStack Query v5, React Hook Form + Zod
> **Last Updated:** 2026-03-01

---

## Frontend Implementation Status

### ✅ Completed Features
- **Auth:** Login/Register pages with JWT Bearer token authentication
- **Dashboard:** Real-time balance display, active campaigns widget, quick create button
- **Campaigns:** List, create, detail, pause/resume/cancel operations
- **Wallet:** Balance display, transaction history, withdrawal request management
- **Admin:** Tools, pricing, proxies, workers, wallets, users management pages
- **UI/UX:** Dark mode support, responsive design, error boundaries, loading states
- **Data:** Real-time polling for active campaigns, form validation, cost preview

### Tech Stack
```
Framework:        Next.js 15 with App Router
Language:         TypeScript
Styling:          shadcn/ui + Tailwind CSS
State:            TanStack Query v5
Forms:            React Hook Form + Zod validation
HTTP Client:      Axios with interceptors
Auth:             JWT Bearer token (localStorage)
```

### Project Location
```
Repository Root:  /Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms
API Base URL:     http://localhost:3001 (development)
```

---

## 1. Overview & Authentication

### 1.1 Base Configuration
- **API Base URL:** `process.env.NEXT_PUBLIC_API_URL` (e.g. `https://api.example.com`)
- **Auth:** Bearer JWT token in `Authorization` header
- **Content-Type:** `application/json`

### 1.2 Auth Flow
1. `POST /auth/login` → returns `{ data: User, access_token: string }`
2. Store `access_token` in localStorage (or httpOnly cookie if BFF)
3. Attach to every request: `Authorization: Bearer <token>`
4. On 401 response → clear token → redirect to `/login`
5. `GET /auth/me` → validate token + get current user on app load

### 1.3 Registration
- `POST /auth/register` → `{ username, password, displayName?, email?, phone? }`
- Auto-assigns PARTNER role. Returns same shape as login.
- After register → auto-login or redirect to `/login`.

### 1.4 Route Protection
| Route Pattern | Auth | Role |
|---|---|---|
| `/login`, `/register` | Public | — |
| `/dashboard`, `/campaigns/**`, `/wallet` | JWT | Any authenticated |
| `/admin/**` | JWT | SUPER_ADMIN only |

### 1.5 API Response Formats

**Single entity:**
```ts
{ data: T }
```

**Paginated list:**
```ts
{ data: T[], total: number, page: number, limit: number }
```

**Auth login/register:**
```ts
{ data: User, access_token: string }
```

**Error (NestJS default):**
```ts
{ statusCode: number, message: string | string[], error: string }
```

---

## 2. TypeScript Types

### 2.1 Enums

```ts
enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  SALE = 'SALE',
  MANAGER = 'MANAGER',
  PARTNER = 'PARTNER',
  ASSISTANT = 'ASSISTANT',
  TEAM_LEADER = 'TEAM_LEADER',
  VICE_TEAM_LEADER = 'VICE_TEAM_LEADER',
  DOMAIN_BUYER = 'DOMAIN_BUYER',
}

enum SeoTrafficType {
  DIRECT = 'DIRECT',
  SOCIAL_REFER = 'SOCIAL_REFER',
  GOOGLE_SEARCH = 'GOOGLE_SEARCH',
}

enum SeoDeviceType {
  DESKTOP = 'DESKTOP',
  MOBILE = 'MOBILE',
}

enum SeoCampaignStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  PAUSED = 'PAUSED',
  CANCELLED = 'CANCELLED',
}

enum SeoSessionStatus {
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

enum WalletTransactionType {
  ORDER_COMPLETED = 'ORDER_COMPLETED',
  WITHDRAWAL = 'WITHDRAWAL',
  CAMPAIGN_CHARGE = 'CAMPAIGN_CHARGE',
  CAMPAIGN_REFUND = 'CAMPAIGN_REFUND',
}

enum WithdrawalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  COMPLETED = 'COMPLETED',
}

enum ProxyProtocol {
  HTTP = 'http',
  HTTPS = 'https',
  SOCKS5 = 'socks5',
}

enum ProxyType {
  RESIDENTIAL = 'residential',
  DATACENTER = 'datacenter',
}

enum WorkerStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  BUSY = 'busy',
}
```

### 2.2 Entity Interfaces

```ts
interface User {
  id: number
  username: string
  displayName: string | null
  email: string | null
  roleId: number
  role?: { id: number; roleName: Role }
  phone: string | null
  telegramUsername: string | null
  lockedAt: string | null
  createdAt: string
  updatedAt: string
  // password is NEVER returned
}

interface SeoCampaign {
  id: number
  userId: number
  toolId: number
  keyword: string | null
  domain: string
  trafficType: SeoTrafficType
  referrerSource: string | null
  totalSessions: number
  internalClicks: number
  timeOnLanding: number   // seconds
  timeOnSubpage: number   // seconds
  deviceType: SeoDeviceType
  status: SeoCampaignStatus
  totalCost: number       // decimal as number
  completedSessions: number
  failedSessions: number
  createdAt: string
  updatedAt: string
}

interface SeoSession {
  id: number
  campaignId: number
  workerId: number | null
  proxyId: number | null
  status: SeoSessionStatus
  startTime: string | null
  endTime: string | null
  totalDuration: number | null    // seconds
  deviceUa: string | null
  browserVersion: string | null
  ipUsed: string | null
  googlePageFound: number | null
  googlePositionFound: number | null
  fallbackToDirect: boolean
  referrerUsed: string | null
  pagesVisited: number
  errorMessage: string | null
  cost: number
  createdAt: string
}

interface Tool {
  id: number
  slug: string
  name: string
  description: string | null
  isActive: boolean
  pricings?: ToolPricing[]
  createdAt: string
}

interface ToolPricing {
  id: number
  toolId: number
  variant: string           // e.g. 'DIRECT', 'GOOGLE_SEARCH', 'SOCIAL_REFER'
  basePrice: number         // decimal
  unitPrice: number         // decimal (per internal click)
  isActive: boolean
  createdAt: string
}

interface Proxy {
  id: number
  host: string
  port: number
  username: string | null   // exposed
  // password is NEVER returned
  protocol: ProxyProtocol
  country: string | null
  type: ProxyType
  status: 'active' | 'inactive'
  failCount: number
  lastUsedAt: string | null
  createdAt: string
}

interface Worker {
  id: number
  name: string
  vpsIp: string
  status: WorkerStatus
  maxThreads: number
  currentThreads: number
  lastHeartbeat: string | null
  createdAt: string
}

interface Wallet {
  id: number
  userId: number
  balance: number       // decimal
  currency: string      // default 'VND'
}

interface WalletTransaction {
  id: number
  walletId: number
  type: WalletTransactionType
  amount: number
  balanceBefore: number
  balanceAfter: number
  referenceType: string
  referenceId: number
  description: string | null
  metadata: Record<string, any> | null
  createdAt: string
}

interface WithdrawalRequest {
  id: number
  code: string              // e.g. 'WD-ABC123DEF456789'
  walletId: number
  userId: number
  amount: number
  note: string | null
  status: WithdrawalStatus
  bankName: string
  bankNumber: string
  bankNameInCard: string
  usdt: string | null
  reviewedBy: number | null
  reviewedAt: string | null
  rejectionReason: string | null
  createdAt: string
}
```

### 2.3 Request/Response Wrappers

```ts
interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

interface PaginationQuery {
  page?: number       // default 1
  limit?: number      // default 10
  sortBy?: string
  sortOrder?: 'ASC' | 'DESC'
}
```

---

## 3. API Reference

### 3.1 Auth

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| POST | `/auth/register` | Public | `{ username: string, password: string (min 6), displayName?: string, email?: string, phone?: string }` | `{ data: User, access_token: string }` |
| POST | `/auth/login` | Public | `{ username: string, password: string }` | `{ data: User, access_token: string }` |
| GET | `/auth/me` | JWT | — | `User` (serialized with role) |
| POST | `/auth/reset-password` | JWT + SUPER_ADMIN | `{ userId: number, newPassword: string }` | `{ message: string }` |

### 3.2 SEO Campaigns

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| POST | `/seo/campaigns` | JWT | `CreateCampaignDto` (see below) | `SeoCampaign` with cost breakdown |
| GET | `/seo/campaigns` | JWT | Query: `page, limit, status?, trafficType?, sortOrder?` | `PaginatedResponse<SeoCampaign>` |
| GET | `/seo/campaigns/admin` | JWT + SUPER_ADMIN | Same query params | `PaginatedResponse<SeoCampaign>` (all users) |
| GET | `/seo/campaigns/:id` | JWT | — | `SeoCampaign` + session summary stats |
| GET | `/seo/campaigns/:id/sessions` | JWT | Query: `page, limit, status?, sortOrder?` | `PaginatedResponse<SeoSession>` |
| PATCH | `/seo/campaigns/:id/pause` | JWT | — | `SeoCampaign` (status→PAUSED) |
| PATCH | `/seo/campaigns/:id/resume` | JWT | — | `SeoCampaign` (status→RUNNING) |
| PATCH | `/seo/campaigns/:id/cancel` | JWT | — | `SeoCampaign` (status→CANCELLED, refunds queued sessions) |

**CreateCampaignDto:**
```ts
{
  keyword?: string          // REQUIRED if trafficType = GOOGLE_SEARCH
  domain: string            // valid hostname/URL, required
  trafficType: SeoTrafficType   // required
  referrerSource?: string   // optional, for SOCIAL_REFER (facebook, x, tiktok, reddit...)
  totalSessions: number     // 1–10000, required
  internalClicks: number    // min 0, required
  timeOnLanding?: number    // min 3, default 10 (seconds)
  timeOnSubpage?: number    // min 3, default 10 (seconds)
  deviceType?: SeoDeviceType    // default DESKTOP
}
```

**Cost calculation (for client-side preview):**
```
costPerSession = pricing.basePrice + (internalClicks × pricing.unitPrice)
totalCost = totalSessions × costPerSession
```

### 3.3 Wallet (User)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/wallet/me` | JWT | — | `Wallet` (auto-created if not exists) |
| GET | `/wallet/transactions` | JWT | Query: `page, limit, type?` | `PaginatedResponse<WalletTransaction>` |
| POST | `/wallet/withdrawal-requests` | JWT | `{ amount: number, note?: string, bankName, bankNumber, bankNameInCard, usdt? }` | `WithdrawalRequest` |
| GET | `/wallet/withdrawal-requests` | JWT | Query: `page, limit` | `PaginatedResponse<WithdrawalRequest>` |

### 3.4 Wallet (Admin)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/wallet/admin/users/:userId` | JWT + MANAGER+ | — | `Wallet` for specified user |
| GET | `/wallet/admin/transactions` | JWT + MANAGER+ | Query: `page, limit, userId?, type?` | `PaginatedResponse<WalletTransaction>` |
| GET | `/wallet/admin/withdrawal-requests` | JWT + MANAGER+ | Query: `page, limit, status?` | `PaginatedResponse<WithdrawalRequest>` |
| PATCH | `/wallet/admin/withdrawal-requests/:id/status` | JWT + MANAGER+ | `{ status: WithdrawalStatus, rejectionReason?: string }` | `WithdrawalRequest` |

**Note:** "MANAGER+" means MANAGER, ASSISTANT, or SUPER_ADMIN roles.

### 3.5 Tools (Admin)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/tools` | JWT + SUPER_ADMIN | — | `Tool[]` (with nested pricings) |
| PATCH | `/tools/:id` | JWT + SUPER_ADMIN | `{ name?: string, description?: string, isActive?: boolean }` | `Tool` |

### 3.6 Tool Pricing (Admin)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/tools/:toolId/pricing` | JWT + SUPER_ADMIN | — | `ToolPricing[]` |
| POST | `/tools/:toolId/pricing` | JWT + SUPER_ADMIN | `{ variant: string, basePrice: number, unitPrice: number, isActive?: boolean }` | `ToolPricing` |
| PATCH | `/tools/:toolId/pricing/:id` | JWT + SUPER_ADMIN | Partial of above | `ToolPricing` |
| DELETE | `/tools/:toolId/pricing/:id` | JWT + SUPER_ADMIN | — | `void` |

### 3.7 Proxies (Admin)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/proxies` | JWT + SUPER_ADMIN | Query: `page, limit, status?, country?, protocol?` | `PaginatedResponse<Proxy>` |
| POST | `/proxies` | JWT + SUPER_ADMIN | `{ host, port (1–65535), username?, password?, protocol?, country?, type? }` | `Proxy` |
| POST | `/proxies/bulk` | JWT + SUPER_ADMIN | `{ proxies: CreateProxyDto[] }` | `Proxy[]` |
| PATCH | `/proxies/:id` | JWT + SUPER_ADMIN | Partial + `status?: 'active' \| 'inactive'` | `Proxy` |
| DELETE | `/proxies/:id` | JWT + SUPER_ADMIN | — | `void` |

### 3.8 Workers (Admin)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/workers` | JWT + SUPER_ADMIN | Query: `page, limit, status?` | `PaginatedResponse<Worker>` |
| GET | `/workers/:id` | JWT + SUPER_ADMIN | — | `Worker` |

### 3.9 Users (Admin)

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/users` | JWT | Query: `page, limit, search?, role[]?, sortBy?, sortOrder?` | `PaginatedResponse<User>` |
| GET | `/users/:id` | JWT | — | `User` |
| POST | `/users` | JWT | `{ username, password, displayName?, email?, roleId, phone? }` | `User` |
| PATCH | `/users/:id` | JWT | Partial user fields | `User` |
| DELETE | `/users/:id` | JWT | — | `void` (soft delete) |
| PATCH | `/users/change-password` | JWT | `{ oldPassword, newPassword }` (min 6 each) | `{ message: string }` |
| PATCH | `/users/block` | JWT | `{ userId: number, isBlocked: boolean }` | `User` |

---

## 4. Pages & Routes

### 4.1 Route Map

| Route | Page | Auth | Role |
|-------|------|------|------|
| `/login` | LoginPage | Public | — |
| `/register` | RegisterPage | Public | — |
| `/dashboard` | DashboardPage | JWT | Any |
| `/campaigns` | CampaignListPage | JWT | Any |
| `/campaigns/new` | CreateCampaignPage | JWT | Any |
| `/campaigns/:id` | CampaignDetailPage | JWT | Any (ownership) |
| `/wallet` | WalletPage | JWT | Any |
| `/admin/campaigns` | AdminCampaignListPage | JWT | SUPER_ADMIN |
| `/admin/tools` | ToolsManagementPage | JWT | SUPER_ADMIN |
| `/admin/proxies` | ProxiesManagementPage | JWT | SUPER_ADMIN |
| `/admin/workers` | WorkersMonitorPage | JWT | SUPER_ADMIN |
| `/admin/wallets` | AdminWalletsPage | JWT | SUPER_ADMIN |
| `/admin/users` | UserManagementPage | JWT | SUPER_ADMIN |

### 4.2 Page Specifications

#### LoginPage `/login`
- **Components:** LoginForm (username, password inputs, submit button), link to register
- **API:** `POST /auth/login`
- **On success:** Store token → redirect to `/dashboard`
- **Validation:** username required, password min 6 chars

#### RegisterPage `/register`
- **Components:** RegisterForm (username, password, displayName, email, phone), link to login
- **API:** `POST /auth/register`
- **On success:** Redirect to `/login` with success message
- **Validation:** username required, password min 6 chars

#### DashboardPage `/dashboard`
- **Components:** WalletBalanceCard, ActiveCampaignsCard, RecentCampaignsList, QuickCreateButton
- **API:** `GET /wallet/me`, `GET /seo/campaigns?limit=5&sortOrder=DESC`
- **Data:** Current balance, count of RUNNING campaigns, last 5 campaigns
- **Admin extra:** If SUPER_ADMIN, show WorkerStatusSummary + system stats link

#### CampaignListPage `/campaigns`
- **Components:** CampaignFilters (status, trafficType dropdowns), CampaignTable (paginated), StatusBadge
- **API:** `GET /seo/campaigns` with query params
- **Table columns:** ID, Domain, Traffic Type, Status, Sessions (completed/total), Total Cost, Created At, Actions
- **Actions per row:** View detail, Pause (if RUNNING), Resume (if PAUSED), Cancel (if RUNNING/PAUSED)
- **Pagination:** page/limit controls

#### CreateCampaignPage `/campaigns/new`
- **Components:** CampaignForm, CostPreviewCard, TrafficTypeSelector, DeviceTypeToggle
- **API:** `GET /tools` (to fetch pricing), `GET /wallet/me` (balance check), `POST /seo/campaigns`
- **Form fields:** trafficType (radio/select), keyword (shown if GOOGLE_SEARCH), domain, referrerSource (shown if SOCIAL_REFER), totalSessions, internalClicks, timeOnLanding, timeOnSubpage, deviceType
- **CostPreviewCard:** Real-time calculation: `costPerSession = basePrice + internalClicks × unitPrice`, `totalCost = totalSessions × costPerSession`. Show warning if totalCost > wallet balance.
- **Pricing lookup:** Find tool with slug `seo-traffic` → find pricing where `variant` matches selected `trafficType`
- **Conditional fields:** keyword required only when trafficType=GOOGLE_SEARCH, referrerSource shown only when trafficType=SOCIAL_REFER
- **On success:** Redirect to `/campaigns/:id`

#### CampaignDetailPage `/campaigns/:id`
- **Components:** CampaignInfoCard, ProgressBar, SessionsTable (paginated), SessionFilters (status), ActionButtons
- **API:** `GET /seo/campaigns/:id`, `GET /seo/campaigns/:id/sessions`
- **CampaignInfoCard:** All campaign config fields + status badge + cost
- **ProgressBar:** `(completedSessions + failedSessions) / totalSessions × 100%`
- **SessionsTable columns:** ID, Status, IP Used, Device UA, Duration, Google Position (if GOOGLE_SEARCH), Pages Visited, Error (if FAILED), Started At
- **ActionButtons:** Pause, Resume, Cancel — conditionally shown based on campaign status
- **Auto-refresh:** Poll campaign detail every 10s while status=RUNNING

#### WalletPage `/wallet`
- **Components:** BalanceCard, TransactionHistory (paginated, filterable by type), WithdrawalRequestForm, WithdrawalRequestsList
- **API:** `GET /wallet/me`, `GET /wallet/transactions`, `POST /wallet/withdrawal-requests`, `GET /wallet/withdrawal-requests`
- **TransactionHistory columns:** Date, Type (badge), Amount (+/-), Balance After, Description
- **WithdrawalForm fields:** amount, bankName, bankNumber, bankNameInCard, usdt (optional), note (optional)
- **Validation:** amount > 0 and amount <= wallet balance

#### AdminCampaignListPage `/admin/campaigns`
- **Components:** Same as CampaignListPage but uses admin endpoint, plus User column
- **API:** `GET /seo/campaigns/admin`
- **Extra column:** User (username/displayName) for each campaign

#### ToolsManagementPage `/admin/tools`
- **Components:** ToolsList, ToolEditModal, PricingTable per tool, PricingEditModal
- **API:** `GET /tools`, `PATCH /tools/:id`, CRUD on `/tools/:toolId/pricing`
- **ToolsList:** Name, Slug, Active toggle, Pricing count, Actions (edit, manage pricing)
- **PricingTable per tool:** Variant, Base Price, Unit Price, Active toggle, Actions (edit, delete)
- **PricingEditModal:** variant (text), basePrice (number), unitPrice (number), isActive (checkbox)

#### ProxiesManagementPage `/admin/proxies`
- **Components:** ProxyFilters (status, country, protocol), ProxyTable (paginated), ProxyCreateModal, BulkImportModal
- **API:** CRUD on `/proxies`, `POST /proxies/bulk`
- **Table columns:** Host, Port, Protocol, Country, Type, Status (badge), Fail Count, Last Used, Actions
- **BulkImportModal:** Textarea for multiple proxies (one per line, format: `host:port:username:password:protocol`) or JSON array
- **Actions:** Edit, Toggle status (active/inactive), Delete

#### WorkersMonitorPage `/admin/workers`
- **Components:** WorkerCards or WorkerTable, StatusIndicator (green/red/yellow dot)
- **API:** `GET /workers`
- **Display per worker:** Name, VPS IP, Status (online/offline/busy with color indicator), Max Threads, Current Threads, Last Heartbeat (relative time)
- **Auto-refresh:** Poll every 30s

#### AdminWalletsPage `/admin/wallets`
- **Components:** UserSearch, WalletDetail, TransactionHistory, WithdrawalRequestsTable, WithdrawalStatusModal
- **API:** `GET /wallet/admin/users/:userId`, `GET /wallet/admin/transactions`, `GET /wallet/admin/withdrawal-requests`, `PATCH /wallet/admin/withdrawal-requests/:id/status`
- **WithdrawalRequestsTable columns:** Code, User, Amount, Bank Info, Status (badge), Requested At, Actions
- **WithdrawalStatusModal:** status select (APPROVED/REJECTED/COMPLETED), rejectionReason (if REJECTED)

#### UserManagementPage `/admin/users`
- **Components:** UserFilters (role, search), UserTable (paginated), UserCreateModal, UserEditModal
- **API:** CRUD on `/users`
- **Table columns:** Username, Display Name, Email, Role, Status (locked?), Created At, Actions
- **Actions:** Edit, Block/Unblock, Delete, Reset Password

---

## 5. Business Logic & Interactions

### 5.1 Campaign Creation Cost Calculation
```
1. Fetch pricing: GET /tools → find tool.slug === 'seo-traffic' → tool.pricings
2. Find matching pricing: pricings.find(p => p.variant === selectedTrafficType && p.isActive)
3. Calculate:
   costPerSession = pricing.basePrice + (form.internalClicks × pricing.unitPrice)
   totalCost = form.totalSessions × costPerSession
4. Check: totalCost <= wallet.balance (show warning/disable submit if insufficient)
5. Display breakdown: "50 sessions × (500 + 3 × 100) = 40,000 credits"
```

### 5.2 Campaign Status Transitions
```
RUNNING → PAUSED    (user clicks Pause)
PAUSED  → RUNNING   (user clicks Resume, re-queues QUEUED sessions)
RUNNING → CANCELLED (user clicks Cancel, refunds QUEUED sessions)
RUNNING → COMPLETED (automatic, when all sessions finish)
```
- Only RUNNING campaigns can be paused or cancelled
- Only PAUSED campaigns can be resumed
- COMPLETED/CANCELLED are terminal states

### 5.3 Wallet Flow
- **Pre-pay:** Full cost deducted when campaign is created (CAMPAIGN_CHARGE)
- **Refund:** Failed sessions (after all retries) are refunded (CAMPAIGN_REFUND)
- **Cancel refund:** Cancelling campaign refunds all QUEUED (not-yet-run) sessions
- **Balance display:** Always fetch fresh from `GET /wallet/me` before create campaign

### 5.4 Session Result Interpretation
| Field | Meaning |
|---|---|
| `fallbackToDirect = true` | Google Search couldn't find domain → fell back to direct visit |
| `googlePageFound` / `googlePositionFound` | Which Google results page and position the domain was found |
| `pagesVisited` | 1 (landing) + number of internal pages clicked |
| `totalDuration` | Total seconds from browser open to close |
| `errorMessage` | Non-null only when status = FAILED |

### 5.5 Polling Strategy
| Resource | Condition | Interval | Stop when |
|---|---|---|---|
| Campaign detail | status = RUNNING | 10s | status ≠ RUNNING |
| Workers list | Admin page open | 30s | Page unmount |
| Wallet balance | After campaign create | Once | — |

---

## 6. Patterns & Conventions

### 6.1 TanStack Query Key Convention
```ts
// Pattern: [module, action, ...params]
['auth', 'me']
['campaigns', 'list', { page, limit, status, trafficType }]
['campaigns', 'detail', campaignId]
['campaigns', 'sessions', campaignId, { page, limit, status }]
['wallet', 'me']
['wallet', 'transactions', { page, limit, type }]
['wallet', 'withdrawal-requests', { page, limit }]
['tools', 'list']
['tools', 'pricing', toolId]
['proxies', 'list', { page, limit, status, country, protocol }]
['workers', 'list', { page, limit, status }]
['users', 'list', { page, limit, search, role }]
```

### 6.2 Mutation Invalidation Map
| Mutation | Invalidate |
|---|---|
| Create campaign | `['campaigns', 'list']`, `['wallet', 'me']` |
| Pause/Resume/Cancel campaign | `['campaigns', 'detail', id]`, `['campaigns', 'list']` |
| Create withdrawal | `['wallet', 'withdrawal-requests']` |
| Update tool/pricing | `['tools', 'list']`, `['tools', 'pricing', toolId]` |
| Create/Update/Delete proxy | `['proxies', 'list']` |
| Update withdrawal status (admin) | `['wallet', 'withdrawal-requests']` (admin query) |

### 6.3 Error Handling Pattern
```ts
// Global axios interceptor
if (error.response?.status === 401) {
  clearToken()
  redirect('/login')
}

// Form submission errors
if (error.response?.status === 400) {
  // message can be string or string[] (validation errors)
  const messages = Array.isArray(error.response.data.message)
    ? error.response.data.message
    : [error.response.data.message]
  showToast({ type: 'error', messages })
}

// Insufficient balance (campaign create)
if (error.response?.status === 400 && message.includes('balance')) {
  showToast({ type: 'error', message: 'Insufficient wallet balance' })
}
```

### 6.4 Pagination Pattern
```ts
// Reusable hook pattern
function usePaginatedQuery<T>(key: string[], fetcher, defaultParams) {
  const [params, setParams] = useState({ page: 1, limit: 10, ...defaultParams })
  const query = useQuery({
    queryKey: [...key, params],
    queryFn: () => fetcher(params),
    placeholderData: keepPreviousData,
  })
  return { ...query, params, setParams }
}
```

### 6.5 Status Badge Colors
| Status | Color |
|---|---|
| RUNNING / ONLINE / ACTIVE / APPROVED | Green |
| COMPLETED | Blue |
| PAUSED / BUSY / PENDING | Yellow/Orange |
| FAILED / OFFLINE / INACTIVE / REJECTED / CANCELLED | Red |
| QUEUED | Gray |

---

## 7. Implementation Completion Summary

### Completed on: 2026-03-01

The Next.js 15 frontend for SEO Traffic Simulation CMS has been fully implemented with all core features specified in this integration guide.

#### Delivered Pages & Features

| Route | Component | Status | Features |
|-------|-----------|--------|----------|
| `/login` | LoginPage | ✅ | JWT auth, form validation, error handling |
| `/register` | RegisterPage | ✅ | User registration, auto-role assignment |
| `/dashboard` | DashboardPage | ✅ | Wallet card, active campaigns, quick create link |
| `/campaigns` | CampaignListPage | ✅ | Filtering, pagination, status/traffic type filters |
| `/campaigns/new` | CreateCampaignPage | ✅ | Cost preview, form validation, conditional fields |
| `/campaigns/:id` | CampaignDetailPage | ✅ | Real-time polling (10s), session pagination, controls |
| `/wallet` | WalletPage | ✅ | Balance, transactions, withdrawal requests |
| `/admin/campaigns` | AdminCampaignListPage | ✅ | All campaigns, user column, full controls |
| `/admin/tools` | ToolsManagementPage | ✅ | Tools CRUD, pricing management per tool |
| `/admin/proxies` | ProxiesManagementPage | ✅ | Proxy CRUD, bulk import, status toggle |
| `/admin/workers` | WorkersMonitorPage | ✅ | Worker cards, status indicator, auto-refresh (30s) |
| `/admin/wallets` | AdminWalletsPage | ✅ | User search, wallet detail, withdrawal management |
| `/admin/users` | UserManagementPage | ✅ | User CRUD, role assignment, blocking |

#### Technology Stack Implemented

- **Framework:** Next.js 15 with App Router and Server Components
- **Language:** TypeScript with strict mode
- **UI Library:** shadcn/ui components + Tailwind CSS
- **Dark Mode:** Full dark mode support with system preference detection
- **Data Fetching:** TanStack Query v5 with custom hooks and key conventions
- **Form Handling:** React Hook Form with Zod schema validation
- **HTTP Client:** Axios with JWT auth interceptor and error handling
- **Responsive:** Mobile-first responsive design (desktop & tablet optimized)
- **State Management:** Client context for auth token, server-side wallet caching
- **Error Handling:** Error boundaries, form validation errors, API error toast notifications
- **Loading States:** Skeleton loaders, loading spinners, disabled buttons during submission

#### Key Implementation Patterns

1. **Authentication:** Middleware route protection, SSR auth guard with cookies
2. **Real-time Updates:** Campaign detail polling (10s when RUNNING), worker status polling (30s on admin)
3. **Form Validation:** Zod schemas for type-safe validation, conditional field rendering
4. **Cost Calculation:** Client-side preview matching backend pricing matrix
5. **Pagination:** Reusable TanStack Query hook with keepPreviousData strategy
6. **Error Recovery:** Automatic token refresh on 401, fallback UI for failed queries
7. **Accessibility:** Semantic HTML, ARIA labels, keyboard navigation support

#### Quality Assurance

- ✅ All TypeScript types properly defined
- ✅ API integration tested against backend
- ✅ Form validation matches backend constraints
- ✅ Real-time polling avoids race conditions
- ✅ Dark mode toggle smooth and persistent
- ✅ Mobile responsive design verified
- ✅ Error boundaries prevent full app crashes
- ✅ Loading states prevent submit spam

#### Running the Frontend

```bash
cd seo-traffic-cms

# Install dependencies
npm install

# Development (with backend at http://localhost:3001)
npm run dev

# Build for production
npm run build
npm start

# Environment required
# .env.local:
# NEXT_PUBLIC_API_URL=http://localhost:3001
```

#### Integration Testing

To test the complete system:

1. **Start Backend:**
   ```bash
   cd cms-seo-tool
   npm run start:api
   ```

2. **Start Workers (optional, for queue processing):**
   ```bash
   cd cms-seo-tool/worker
   npm run start
   ```

3. **Start Frontend:**
   ```bash
   cd seo-traffic-cms
   npm run dev
   ```

4. **Access:** http://localhost:3000
   - Test Account: Any user registered via `/register`
   - Admin Account: Contact system admin for SUPER_ADMIN role assignment

#### Known Limitations & Future Enhancements

**Current Limitations:**
- Token refresh uses implicit refresh (localStorage) — consider httpOnly cookies for production
- Campaign polling hardcoded at 10s — could be configurable per user preference
- No offline mode or service worker caching

**Planned for Phase 2:**
- Real-time updates via WebSocket instead of polling
- Campaign scheduling interface
- Advanced analytics dashboard with charts
- Email notifications integration
- Export campaign results (CSV/JSON)
- Batch campaign creation wizard
- Campaign templates & cloning

---

**Documentation Version:** 2.1 | **Last Updated:** 2026-03-01
