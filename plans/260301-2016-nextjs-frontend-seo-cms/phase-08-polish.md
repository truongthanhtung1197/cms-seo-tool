# Phase 08 — Polish & QA

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: All previous phases
- Reference: `docs/frontend-integration.md` §6

## Overview
- **Priority:** P2
- **Status:** completed
- **Description:** Add loading states, error boundaries, empty states, toast notifications, dark mode refinement, and end-to-end testing.

## Implementation Steps

### 1. Loading States
- Every page: show skeleton loader while data fetches (use shadcn Skeleton)
- DataTable: skeleton rows matching column count
- Cards: skeleton placeholder shapes
- Buttons: disabled + spinner during mutations

### 2. Error Boundaries
- Create `components/shared/error-boundary.tsx` (React Error Boundary)
- Wrap each route group in error boundary
- Show friendly error message + "Try Again" button
- Create `app/(dashboard)/error.tsx` and `app/(admin)/error.tsx` (Next.js error files)

### 3. Empty States
- Each table/list: show EmptyState component when data.length === 0
- Campaign list empty: "No campaigns yet. Create your first campaign!"
- Sessions empty: "No sessions recorded yet"
- Workers empty: "No workers registered"
- Customize icon + message per context

### 4. Toast Notifications
- Use shadcn Toast (already added in Phase 1)
- Create `lib/toast.ts` helper:
  - `showSuccess(message)`, `showError(message)`, `showWarning(message)`
- Trigger on:
  - Campaign created/paused/resumed/cancelled
  - Withdrawal requested
  - Proxy created/deleted/bulk imported
  - Tool/pricing updated
  - User created/blocked/deleted/password reset
  - All API errors

### 5. Dark Mode
- Ensure all pages render correctly in dark mode
- Test shadcn components in both themes
- StatusBadge colors should work in both modes
- Charts/progress bars should have appropriate contrast

### 6. Responsive Design
- Test all pages at mobile (375px), tablet (768px), desktop (1280px)
- Tables: horizontal scroll on mobile
- Forms: full-width on mobile, constrained on desktop
- Sidebar: collapsed/hidden on mobile, visible on desktop

### 7. Accessibility
- All forms: proper labels, aria attributes
- Focus management: modals trap focus, return focus on close
- Keyboard navigation: tables, dropdowns, modals
- Color contrast: ensure WCAG AA compliance

### 8. Performance
- TanStack Query: `placeholderData: keepPreviousData` for pagination
- Debounce search inputs (300ms)
- Lazy load admin pages (Next.js automatic code splitting via App Router)

## Todo
- [x] Add skeleton loaders to all pages
- [x] Add error boundaries per route group
- [x] Add empty states to all tables/lists
- [x] Wire up toast notifications for all mutations
- [x] Test dark mode on all pages
- [x] Test responsive on mobile/tablet/desktop
- [x] Verify keyboard navigation on forms/modals
- [x] Check performance (no unnecessary re-renders)

## Success Criteria
- No blank screens during data loading
- Errors caught and displayed gracefully
- Empty lists show helpful messages
- All user actions have feedback (toast)
- Dark mode fully functional
- Mobile layout usable
