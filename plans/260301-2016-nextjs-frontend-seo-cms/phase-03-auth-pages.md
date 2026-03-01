# Phase 03 — Auth Pages

## Context
- Parent plan: [plan.md](./plan.md)
- Depends on: [phase-02](./phase-02-core-infrastructure.md)
- Reference: `docs/frontend-integration.md` §4.2 (LoginPage, RegisterPage)

## Overview
- **Priority:** P0
- **Status:** completed
- **Description:** Build login and register pages with form validation, API integration, and error handling.

## Implementation Steps

### 1. Auth Layout (`app/(auth)/layout.tsx`)
- Centered card layout, no sidebar/header
- Logo/app name at top
- Dark mode toggle in corner

### 2. Login Page (`app/(auth)/login/page.tsx`)
- **Components:** Card, LoginForm (React Hook Form + Zod), Button, Input, Label
- **Fields:** username (text), password (password)
- **Validation:** username required, password min 6 chars
- **API:** `POST /auth/login` via `useAuth().login()`
- **On success:** Store token (localStorage + cookie) → redirect `/dashboard`
- **On error:** Show toast with error message (invalid credentials)
- **Link:** "Don't have an account? Register" → `/register`
- **Loading state:** Disable button + show spinner during API call

### 3. Register Page (`app/(auth)/register/page.tsx`)
- **Components:** Card, RegisterForm, Button, Input, Label
- **Fields:** username (required), password (required, min 6), displayName (optional), email (optional), phone (optional)
- **Validation:** Zod registerSchema
- **API:** `POST /auth/register` via `authApi.register()`
- **On success:** Redirect to `/login` with toast "Registration successful"
- **On error:** Show validation errors inline or as toast
- **Link:** "Already have an account? Login" → `/login`

### 4. Redirect Logic
- If user visits `/login` or `/register` while already authenticated → redirect to `/dashboard`
- Handled by middleware (cookie check) + client-side check in auth layout

## Related Code Files
- Create: `app/(auth)/layout.tsx`, `app/(auth)/login/page.tsx`, `app/(auth)/register/page.tsx`
- Uses: `lib/hooks/use-auth.ts`, `lib/validations/schemas.ts`, `lib/api/auth.ts`

## Todo
- [x] Create auth layout (centered card)
- [x] Build login page with form
- [x] Build register page with form
- [x] Test login → dashboard redirect
- [x] Test register → login redirect
- [x] Test error states (wrong password, duplicate username)
- [x] Test already-authenticated redirect

## Success Criteria
- Login works with valid credentials, token stored, redirects to dashboard
- Register creates account, redirects to login
- Invalid inputs show inline validation errors
- API errors shown as toast notifications
- Already-logged-in users redirected from auth pages
