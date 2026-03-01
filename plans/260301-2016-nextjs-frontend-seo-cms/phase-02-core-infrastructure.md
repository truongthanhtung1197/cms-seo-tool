# Phase 02 — Core Infrastructure

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: [phase-01](./phase-01-project-setup.md)
- Reference: `docs/frontend-integration.md` §2, §6

## Overview
- **Priority:** P0 (blocker for all feature phases)
- **Status:** completed
- **Description:** Build types, API client, auth context, query provider, and route protection middleware.

## Key Insights
- JWT token in localStorage, attached via Axios request interceptor
- 401 response → clear token → redirect `/login`
- Auth state via React Context (not TanStack Query) for synchronous access
- Route protection via Next.js middleware (check token existence + decode role)
- TanStack Query for all server data fetching

## Implementation Steps

### 1. Types & Enums (`lib/types/`)

Create `enums.ts` — copy all enums from `docs/frontend-integration.md` §2.1:
- `Role`, `SeoTrafficType`, `SeoDeviceType`, `SeoCampaignStatus`, `SeoSessionStatus`
- `WalletTransactionType`, `WithdrawalStatus`, `ProxyProtocol`, `ProxyType`, `WorkerStatus`

Create `index.ts` — copy all interfaces from `docs/frontend-integration.md` §2.2:
- `User`, `SeoCampaign`, `SeoSession`, `Tool`, `ToolPricing`, `Proxy`, `Worker`
- `Wallet`, `WalletTransaction`, `WithdrawalRequest`
- `PaginatedResponse<T>`, `PaginationQuery`, `ApiError`

### 2. API Client (`lib/api/client.ts`)

```ts
// Axios instance with baseURL from env
// Request interceptor: attach Bearer token from localStorage
// Response interceptor: on 401 → localStorage.removeItem('token') → window.location.href = '/login'
// Export: apiClient (axios instance)
```

### 3. API Modules (`lib/api/*.ts`)

Each module exports typed functions. Pattern:
```ts
// lib/api/campaigns.ts
export const campaignsApi = {
  list: (params: CampaignListParams) => apiClient.get<PaginatedResponse<SeoCampaign>>('/seo/campaigns', { params }),
  getById: (id: number) => apiClient.get<SeoCampaign>(`/seo/campaigns/${id}`),
  create: (data: CreateCampaignDto) => apiClient.post<SeoCampaign>('/seo/campaigns', data),
  getSessions: (id: number, params) => apiClient.get<PaginatedResponse<SeoSession>>(`/seo/campaigns/${id}/sessions`, { params }),
  pause: (id: number) => apiClient.patch<SeoCampaign>(`/seo/campaigns/${id}/pause`),
  resume: (id: number) => apiClient.patch<SeoCampaign>(`/seo/campaigns/${id}/resume`),
  cancel: (id: number) => apiClient.patch<SeoCampaign>(`/seo/campaigns/${id}/cancel`),
  adminList: (params) => apiClient.get<PaginatedResponse<SeoCampaign>>('/seo/campaigns/admin', { params }),
}
```

Create similar modules for: `auth.ts`, `wallet.ts`, `tools.ts`, `proxies.ts`, `workers.ts`, `users.ts`
- All endpoints documented in `docs/frontend-integration.md` §3

### 4. Auth Provider (`components/providers/auth-provider.tsx`)

```ts
// AuthContext: { user: User | null, token: string | null, isLoading: boolean, isAdmin: boolean, login, logout }
// On mount: check localStorage for token → if exists, call GET /auth/me → set user
// login(username, password): call POST /auth/login → store token + set user
// logout(): clear token + user → redirect /login
// isAdmin: user?.role?.roleName === 'SUPER_ADMIN'
// Export: useAuth() hook
```

### 5. Query Provider (`components/providers/query-provider.tsx`)

```ts
// QueryClientProvider with default options:
// - staleTime: 30s
// - retry: 1
// - refetchOnWindowFocus: false
```

### 6. Theme Provider (`components/providers/theme-provider.tsx`)

```ts
// next-themes ThemeProvider with attribute="class", defaultTheme="system"
```

### 7. Root Layout (`app/layout.tsx`)

Wrap children in: ThemeProvider → QueryProvider → AuthProvider

### 8. Middleware (`middleware.ts`)

```ts
// Check token in localStorage (via cookie or header — middleware runs on edge)
// NOTE: Since localStorage not accessible in middleware, use a cookie approach:
//   - On login, also set cookie 'auth-token' (non-httpOnly for middleware read)
//   - Middleware reads cookie
// Routes:
//   /login, /register → if token exists, redirect to /dashboard
//   /dashboard/**, /campaigns/**, /wallet → if no token, redirect to /login
//   /admin/** → if no token, redirect to /login; decode JWT, check role === SUPER_ADMIN, else redirect /dashboard
```

### 9. TanStack Query Hooks (`lib/hooks/`)

Pattern per module:
```ts
// lib/hooks/use-campaigns.ts
export const useCampaigns = (params) => useQuery({
  queryKey: ['campaigns', 'list', params],
  queryFn: () => campaignsApi.list(params).then(r => r.data),
})

export const useCampaign = (id: number) => useQuery({
  queryKey: ['campaigns', 'detail', id],
  queryFn: () => campaignsApi.getById(id).then(r => r.data),
})

export const useCreateCampaign = () => useMutation({
  mutationFn: campaignsApi.create,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['campaigns', 'list'] })
    queryClient.invalidateQueries({ queryKey: ['wallet', 'me'] })
  },
})
// ... pause, resume, cancel mutations
```

Query keys follow convention from `docs/frontend-integration.md` §6.1.
Invalidation map from §6.2.

### 10. Zod Validation Schemas (`lib/validations/schemas.ts`)

```ts
// loginSchema: { username: z.string().min(1), password: z.string().min(6) }
// registerSchema: extends login + displayName?, email?, phone?
// createCampaignSchema: conditional validation (keyword required if GOOGLE_SEARCH)
// createWithdrawalSchema: amount > 0, bankName, bankNumber, bankNameInCard required
// createProxySchema: host, port (1-65535), protocol, etc.
// createPricingSchema: variant, basePrice >= 0, unitPrice >= 0
// createUserSchema: username, password min 6, roleId
```

### 11. Utility Functions (`lib/utils.ts`)

```ts
// cn() — clsx + tailwind-merge (shadcn default)
// formatCurrency(amount: number) → "40,000 ₫" (VND format)
// formatDate(dateStr: string) → "Mar 1, 2026 20:16"
// formatRelativeTime(dateStr: string) → "5 minutes ago"
// formatDuration(seconds: number) → "2m 30s"
// getStatusColor(status: string) → tailwind color class (from §6.5)
```

## Todo
- [x] Create all enums and type interfaces
- [x] Build Axios client with interceptors
- [x] Create API modules (8 files)
- [x] Build AuthProvider with login/logout/me
- [x] Setup QueryProvider + ThemeProvider
- [x] Wire providers in root layout
- [x] Implement middleware for route protection
- [x] Create TanStack Query hooks (7 hook files)
- [x] Write Zod schemas
- [x] Create utility functions
- [x] Verify: login flow works end-to-end

## Success Criteria
- Types match backend entities exactly
- API client attaches JWT and handles 401
- Auth context persists across page navigation
- Protected routes redirect unauthenticated users
- Admin routes reject non-SUPER_ADMIN users

## Risk Assessment
- **Middleware + localStorage:** Next.js middleware can't read localStorage. Must sync token to cookie on login/logout. Alternative: check auth client-side in layout components.
- **Token expiry:** Backend JWT has expiry (default 1d). No refresh token endpoint exists — user must re-login.

## Security Considerations
- Never store password in client state
- Sanitize user input in forms
- Token cookie should be SameSite=Strict
