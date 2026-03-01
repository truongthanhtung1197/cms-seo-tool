# Code Review: SEO Traffic CMS Frontend

**Date:** 2026-03-01
**Reviewer:** code-reviewer
**Project:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms`

---

## Code Review Summary

### Scope
- **Files:** 73 TypeScript/TSX files (src/)
- **Focus:** Full codebase review -- auth flow, security, API patterns, forms, components
- **Stack:** Next.js 16.1.6, React 19, TanStack Query v5, React Hook Form v7, Zod v4, Axios, shadcn/ui

### Overall Assessment

Well-structured MVP frontend. Clean separation between API layer, hooks, validation schemas, and UI components. The component composition follows good patterns (shared DataTable, StatusBadge, PageHeader, ConfirmDialog). TanStack Query hooks properly invalidate related queries on mutations. Zod schemas enforce client-side validation. However, several security issues need attention before production, primarily around JWT token storage and cookie configuration.

**Build Status:** Clean -- zero TypeScript errors, zero ESLint errors.

---

## Critical Issues

### 1. JWT stored in localStorage -- XSS token theft risk

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/lib/api/client.ts` (line 10)
**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/components/providers/auth-provider.tsx` (line 53)

The access token is stored in `localStorage`, which is accessible to any JavaScript running on the page. If an XSS vulnerability is introduced (e.g., via a third-party script, browser extension, or future feature rendering user content), the attacker can steal the JWT.

```typescript
// Current
localStorage.setItem('token', access_token)
// ...
const token = localStorage.getItem('token')
```

**Impact:** Full account takeover via token theft if any XSS vector is introduced.

**Recommendation:** Store the token only in an `httpOnly` cookie set by the backend. The frontend should never have direct access to the JWT string. If you must use `localStorage` short-term, consider:
- Adding a short token expiry (15 min) with refresh token rotation via httpOnly cookie
- CSP headers to mitigate XSS surface

### 2. Auth cookie missing `Secure` and `HttpOnly` flags

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/components/providers/auth-provider.tsx` (line 54)

```typescript
document.cookie = `auth-token=${access_token}; path=/; max-age=${60 * 60 * 24}; SameSite=Strict`
```

The `auth-token` cookie used by the middleware:
- **Missing `Secure` flag** -- cookie will be sent over plain HTTP, allowing MITM interception
- **Missing `HttpOnly` flag** -- accessible to JavaScript (same risk as localStorage)
- **Set via `document.cookie`** -- JS-visible by design

Since this cookie is needed by Next.js middleware (server-side, where `httpOnly` cookies are accessible), the backend should set it as `Secure; HttpOnly; SameSite=Strict` via `Set-Cookie` response header on login.

**Impact:** Token interception over HTTP; XSS can read/exfiltrate the cookie value.

### 3. Middleware JWT admin check is client-decodable and bypassable

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/middleware.ts` (line 27)

```typescript
const payload = JSON.parse(atob(token.split('.')[1]))
if (payload.role !== 'SUPER_ADMIN' && payload.roleName !== 'SUPER_ADMIN') {
  return NextResponse.redirect(new URL('/dashboard', request.url))
}
```

The middleware decodes the JWT payload without verifying the signature. This means:
- An attacker could craft a fake JWT with `role: 'SUPER_ADMIN'` in the payload to bypass the middleware guard
- Middleware only provides a UI-level guard; real protection must come from the backend API

**Impact:** Middleware-level admin guard can be bypassed by crafting a forged JWT. However, since the actual API endpoints should validate tokens server-side, this is a defense-in-depth gap rather than a direct data breach -- but it still allows unauthorized rendering of admin pages.

**Recommendation:**
- Accept this as a client-side UX guard (it already is) and ensure all admin API endpoints validate JWT signatures server-side
- Document that middleware is NOT a security boundary
- Consider using `jose` library to verify JWT signature in middleware if a shared secret is available via env var

---

## High Priority

### 4. Auth provider useEffect missing `token` dependency

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/components/providers/auth-provider.tsx` (lines 32-48)

```typescript
useEffect(() => {
  if (!token) {
    setIsLoading(false)
    return
  }
  // ... fetch user
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [])
```

The `token` variable is captured in the closure but not in the dependency array (suppressed with eslint-disable). If `token` changes after initial mount (e.g., login called from a child component), the effect won't re-run to fetch the user profile, potentially leaving stale user state.

**Recommendation:** The current code works because `login()` already calls `setUser(userData)` directly. But consider adding `token` to the dependency array and removing the eslint suppression to be correct by React rules, or add a clear comment explaining why the intentional mount-only behavior is safe.

### 5. Race condition: 401 interceptor vs AuthProvider logout

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/lib/api/client.ts` (lines 21-25)

The 401 response interceptor does `window.location.href = '/login'` (hard navigation), while `AuthProvider.logout()` does `router.push('/login')` (soft navigation). Both clear localStorage and cookies, but:
- Hard navigation in the interceptor will remount the entire app, losing all React state
- Multiple concurrent requests failing with 401 will each trigger `window.location.href` independently
- The AuthProvider's `setUser(null)` / `setToken(null)` won't execute because the interceptor bypasses React

**Recommendation:** Add a flag to prevent multiple redirects:

```typescript
let isRedirecting = false
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined' && !isRedirecting) {
      isRedirecting = true
      localStorage.removeItem('token')
      document.cookie = 'auth-token=; path=/; max-age=0'
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)
```

### 6. Workers page claims "auto-refreshes every 30s" but has no polling

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(admin)/admin/workers/page.tsx` (line 24)

```typescript
<PageHeader title="Workers" description="Monitor worker nodes (auto-refreshes every 30s)" />
```

No `refetchInterval` is set on the query. The `staleTime` from QueryProvider is 30s, but that only affects refetch-on-mount, not automatic polling.

**Recommendation:** Add `refetchInterval: 30_000` to the workers query:

```typescript
export function useWorkers(params?: WorkerListParams) {
  return useQuery({
    queryKey: ['workers', 'list', params],
    queryFn: () => workersApi.list(params).then((r) => r.data),
    refetchInterval: 30_000,
  })
}
```

### 7. Number inputs pass string values to Zod, causing potential type mismatch

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(dashboard)/campaigns/new/page.tsx` (lines 177, 190, etc.)

HTML `<Input type="number">` returns string values via React Hook Form's `onChange`. The Zod schemas expect `z.number()`, but React Hook Form with `zodResolver` typically handles coercion. However, in some edge cases (empty field, backspace to empty), the value could be `NaN` or `""`, which Zod would reject ungracefully.

**Recommendation:** Use `z.coerce.number()` in schemas for number fields, or add `valueAsNumber: true` to the field registration to ensure consistent numeric typing.

---

## Medium Priority

### 8. Duplicated navigation items between Sidebar and MobileNav

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/components/layout/sidebar.tsx` (lines 13-26)
**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/components/layout/mobile-nav.tsx` (lines 13-26)

The `userNavItems` and `adminNavItems` arrays are identically defined in both files.

**Recommendation:** Extract to a shared `nav-config.ts` file:

```typescript
// src/components/layout/nav-config.ts
export const userNavItems = [...]
export const adminNavItems = [...]
```

### 9. User role-to-ID mapping is hardcoded by enum index

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(admin)/admin/users/page.tsx` (line 199)

```typescript
{ROLES.map((r, i) => <SelectItem key={r} value={String(i + 1)}>{r}</SelectItem>)}
```

This assumes role IDs are sequential integers starting from 1, matching the enum order. If the backend's role IDs don't follow this exact order, user creation/editing will assign wrong roles.

**Recommendation:** Fetch roles from an API endpoint, or define a `ROLE_ID_MAP` constant that explicitly maps role names to IDs:

```typescript
const ROLE_ID_MAP: Record<Role, number> = {
  [Role.SUPER_ADMIN]: 1,
  [Role.SALE]: 2,
  // ...
}
```

### 10. Edit user form pre-fills password with placeholder `"------"`

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(admin)/admin/users/page.tsx` (line 59)

```typescript
createForm.reset({
  username: u.username,
  password: '------',  // <-- fake placeholder
  // ...
})
```

When editing, the password field is hidden (line 175: `{!editUser && ...}`), but the form state holds `"------"` which passes the `min(6)` validation. This is fragile -- if the UI ever accidentally shows the password field in edit mode, or if the form data is accidentally submitted with the password field, `"------"` would be sent as the new password.

**Recommendation:** Use a separate `editUserSchema` without the password field, or explicitly strip the password in the submit handler.

### 11. Missing error handling for `parseInt` in bulk proxy import

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(admin)/admin/proxies/page.tsx` (line 90)

```typescript
port: parseInt(parts[1]),
```

If `parts[1]` is not a valid number, `parseInt` returns `NaN`, which would be sent to the API.

**Recommendation:** Add validation:

```typescript
const port = parseInt(parts[1])
if (isNaN(port) || port < 1 || port > 65535) continue
```

### 12. Campaign detail response shape handled with defensive `as any`

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(dashboard)/campaigns/[id]/page.tsx` (line 27)

```typescript
const campaign = (campaignRes as any)?.data ?? campaignRes
```

This suggests uncertainty about whether the API returns `{ data: SeoCampaign }` or `SeoCampaign` directly. The API client types `getById` as returning `{ data: SeoCampaign }`, but the hook does `.then((r) => r.data)`, so `campaignRes` should already be `{ data: SeoCampaign }`. This means `campaign` correctly accesses `.data`, but the pattern is fragile.

**Recommendation:** Normalize the API response shape. If the backend wraps in `{ data: ... }`, the hook should unwrap it:

```typescript
queryFn: () => campaignsApi.getById(id).then((r) => r.data.data),
```

### 13. Admin transactions query fires even without a `searchId`

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/app/(admin)/admin/wallets/page.tsx` (lines 165-167)

```typescript
const { data: txData, isLoading: txLoading } = useAdminTransactions(
  searchId ? { userId: searchId, page: txPage, limit: 10 } : undefined
)
```

When `searchId` is 0, `params` is `undefined`, which means the query fires with no userId filter, potentially fetching ALL transactions. The `useAdminTransactions` hook has no `enabled` guard.

**Recommendation:** Add `enabled: !!searchId` to the query, or add it in the hook.

---

## Low Priority

### 14. `getStatusColor` uses string matching instead of enum keys

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/lib/utils.ts` (lines 27-39)

The function uppercases the input and checks against hardcoded string arrays. This works but won't catch new enum values added later. Also, traffic types like `GOOGLE_SEARCH`, `SOCIAL_REFER`, `DIRECT` fall through to the default gray color.

**Recommendation:** Consider extending the color map to include traffic type statuses, or accept the gray fallback as intentional for non-status badges.

### 15. `isAdmin` check relies on nested optional chain

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/components/providers/auth-provider.tsx` (line 30)

```typescript
const isAdmin = user?.role?.roleName === 'SUPER_ADMIN'
```

If the API ever returns a user without the `role` relation populated, `isAdmin` silently becomes `false`, locking admins out of admin features without any error. This is a resilience concern.

### 16. `formatDuration` only handles seconds < 3600

**File:** `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/seo-traffic-cms/src/lib/utils.ts` (lines 21-25)

If a session duration exceeds 60 minutes, the display will show something like "120m 0s" rather than "2h 0m".

---

## Positive Observations

1. **Clean layered architecture:** API layer -> hooks -> pages. Hooks abstract TanStack Query patterns well.
2. **Consistent query invalidation:** Mutations properly invalidate related queries (e.g., campaign creation invalidates both `campaigns/list` and `wallet/me`).
3. **Good form patterns:** Zod + React Hook Form + zodResolver throughout, with consistent error display via FormMessage.
4. **Reusable shared components:** DataTable, StatusBadge, PageHeader, ConfirmDialog, EmptyState reduce duplication.
5. **Skeleton loading states:** Proper loading skeletons throughout instead of spinners-only.
6. **Error boundaries:** Both dashboard and admin route groups have error.tsx files, plus a global-error.tsx.
7. **Middleware route protection:** While not cryptographically secure, the middleware provides good UX-level route guarding.
8. **No XSS vectors:** Zero use of `dangerouslySetInnerHTML`, `innerHTML`, or `eval`.
9. **Cookie set with SameSite=Strict:** Prevents CSRF via cookie-based requests.
10. **Clean TypeScript:** Zero compiler errors, zero lint errors. Enums properly exported and used.
11. **Cost preview on campaign creation:** Good UX showing real-time cost calculation with insufficient balance warning.
12. **Proper query key structure:** Hierarchical keys like `['campaigns', 'detail', id]` enable targeted invalidation.

---

## Recommended Actions (Prioritized)

1. **[CRITICAL]** Move JWT storage to httpOnly cookie set by backend; remove localStorage token storage
2. **[CRITICAL]** Add `Secure` flag to auth cookie; ideally make it `HttpOnly` via backend Set-Cookie header
3. **[HIGH]** Add redirect-once guard in 401 interceptor to prevent multiple redirects
4. **[HIGH]** Add `refetchInterval: 30_000` to workers query to match the UI claim
5. **[HIGH]** Normalize campaign detail API response shape; remove `as any` unwrapping
6. **[MEDIUM]** Extract nav items to shared config file
7. **[MEDIUM]** Replace role enum-index-to-ID mapping with explicit mapping or API fetch
8. **[MEDIUM]** Add `enabled: !!searchId` guard to admin transactions query
9. **[MEDIUM]** Validate port number in bulk proxy import parsing
10. **[LOW]** Add traffic type colors to `getStatusColor` function

---

## Metrics
- **Type Coverage:** High -- full TypeScript with strict mode, zero errors
- **Test Coverage:** 0% -- no test files present (expected for MVP, should be added incrementally)
- **Linting Issues:** 0 errors, 0 warnings (with `@typescript-eslint/no-explicit-any` set to warn, suppressed where needed)
- **Build Status:** Clean

---

## Unresolved Questions

1. Does the backend API set any security headers (CORS, CSP, X-Frame-Options)? Frontend cannot compensate for missing backend headers.
2. Is the backend's `/auth/login` response currently setting any `Set-Cookie` headers, or is all cookie management client-side only?
3. Is there a plan to add refresh token rotation? The current 24-hour cookie/token expiry is long for a JWT without refresh.
4. Are admin API endpoints (`/seo/campaigns/admin`, `/wallet/admin/*`, `/users`, etc.) protected by server-side role checks? The frontend middleware guard alone is insufficient.
5. The `registerSchema` allows passwords as short as 6 characters -- is this aligned with the backend's password policy?
