# Phase 04 — Layout Shell

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: [phase-03](./phase-03-auth-pages.md)
- Reference: `docs/frontend-integration.md` §4.1

## Overview
- **Priority:** P1
- **Status:** completed
- **Description:** Build the app shell with sidebar navigation, header, mobile nav, and shared components.

## Implementation Steps

### 1. Sidebar (`components/layout/sidebar.tsx`)
- Fixed left sidebar (collapsible on desktop, sheet on mobile)
- Logo/app name at top
- Navigation sections:
  - **User section:** Dashboard, Campaigns, Wallet
  - **Admin section** (only if SUPER_ADMIN): Campaigns (Admin), Tools & Pricing, Proxies, Workers, Wallets, Users
- Active route highlighting
- Collapse/expand toggle
- Icons from `lucide-react`

### 2. Header (`components/layout/header.tsx`)
- Sticky top bar
- Left: Mobile menu trigger (hamburger), breadcrumb or page title
- Right: Theme toggle (sun/moon), user dropdown (display name, role badge, logout)
- User dropdown: profile info, "Change Password" link, "Logout" button

### 3. Mobile Nav (`components/layout/mobile-nav.tsx`)
- Sheet (slide-in from left) triggered by hamburger
- Same nav items as sidebar
- Close on route change

### 4. Dashboard Layout (`app/(dashboard)/layout.tsx`)
- Sidebar + Header + main content area
- Responsive: sidebar hidden on mobile, shown on desktop
- Auth guard: check `useAuth()` — if no user, show loading or redirect

### 5. Admin Layout (`app/(admin)/layout.tsx`)
- Extends dashboard layout
- Additional guard: check `useAuth().isAdmin` — if not admin, redirect to `/dashboard`
- Same sidebar/header but with admin section visible

### 6. Shared Components

**StatusBadge** (`components/shared/status-badge.tsx`):
- Props: `status: string, variant?: 'campaign' | 'session' | 'worker' | 'proxy' | 'withdrawal'`
- Color mapping from `docs/frontend-integration.md` §6.5

**DataTable** (`components/shared/data-table.tsx`):
- Reusable paginated table component
- Props: `columns`, `data`, `total`, `page`, `limit`, `onPageChange`, `isLoading`
- Integrates shadcn Table + Pagination
- Loading skeleton rows when `isLoading`

**PageHeader** (`components/shared/page-header.tsx`):
- Props: `title`, `description?`, `action?` (button slot)

**EmptyState** (`components/shared/empty-state.tsx`):
- Props: `icon`, `title`, `description`, `action?`

**ConfirmDialog** (`components/shared/confirm-dialog.tsx`):
- Props: `title`, `description`, `onConfirm`, `variant: 'danger' | 'default'`
- Used for: cancel campaign, delete proxy, delete user, etc.

## Related Code Files
- Create: `components/layout/sidebar.tsx`, `components/layout/header.tsx`, `components/layout/mobile-nav.tsx`
- Create: `app/(dashboard)/layout.tsx`, `app/(admin)/layout.tsx`
- Create: `components/shared/status-badge.tsx`, `data-table.tsx`, `page-header.tsx`, `empty-state.tsx`, `confirm-dialog.tsx`

## Todo
- [x] Build sidebar with nav items + role-based sections
- [x] Build header with user dropdown + theme toggle
- [x] Build mobile nav (sheet)
- [x] Create dashboard layout
- [x] Create admin layout with role guard
- [x] Build StatusBadge component
- [x] Build reusable DataTable
- [x] Build PageHeader, EmptyState, ConfirmDialog
- [x] Test responsive behavior (mobile vs desktop)
- [x] Test admin route protection

## Success Criteria
- Sidebar shows correct nav items based on user role
- Mobile nav works on small screens
- Theme toggle switches between light/dark
- User can logout from header dropdown
- DataTable handles loading, empty, and data states
- Admin layout blocks non-admin users
