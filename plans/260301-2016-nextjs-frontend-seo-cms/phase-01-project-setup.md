# Phase 01 — Project Setup

## Context
- Parent plan: [plan.md](./plan.md)
- Reference: `docs/frontend-integration.md` §1

## Overview
- **Priority:** P0 (blocker for all phases)
- **Status:** completed
- **Description:** Initialize Next.js 15 project with all dependencies, folder structure, env config, and shadcn/ui setup.

## Requirements
- Next.js 15 with App Router, TypeScript strict
- shadcn/ui initialized with Tailwind CSS v4
- All dependencies installed
- Folder structure established
- Environment variables configured

## Implementation Steps

### 1. Create Next.js project
```bash
npx create-next-app@latest seo-traffic-cms --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
```

### 2. Install dependencies
```bash
# Data fetching & state
npm i @tanstack/react-query axios

# Forms & validation
npm i react-hook-form @hookform/resolvers zod

# UI
npx shadcn@latest init
npm i next-themes lucide-react

# Date formatting
npm i date-fns
```

### 3. Initialize shadcn/ui components
```bash
npx shadcn@latest add button input label card table badge dialog select dropdown-menu separator sheet tabs toast form textarea switch pagination avatar command popover
```

### 4. Setup folder structure
```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx          # Sidebar + Header shell
│   │   ├── dashboard/page.tsx
│   │   ├── campaigns/
│   │   │   ├── page.tsx        # List
│   │   │   ├── new/page.tsx    # Create
│   │   │   └── [id]/page.tsx   # Detail
│   │   └── wallet/page.tsx
│   ├── (admin)/
│   │   ├── layout.tsx          # Admin layout (reuse shell + admin guard)
│   │   └── admin/
│   │       ├── campaigns/page.tsx
│   │       ├── tools/page.tsx
│   │       ├── proxies/page.tsx
│   │       ├── workers/page.tsx
│   │       ├── wallets/page.tsx
│   │       └── users/page.tsx
│   ├── layout.tsx              # Root layout (providers)
│   └── page.tsx                # Redirect to /dashboard
├── lib/
│   ├── api/
│   │   ├── client.ts           # Axios instance + interceptors
│   │   ├── auth.ts             # Auth API functions
│   │   ├── campaigns.ts        # Campaign API functions
│   │   ├── wallet.ts           # Wallet API functions
│   │   ├── tools.ts            # Tools API functions
│   │   ├── proxies.ts          # Proxies API functions
│   │   ├── workers.ts          # Workers API functions
│   │   └── users.ts            # Users API functions
│   ├── hooks/
│   │   ├── use-auth.ts         # Auth context hook
│   │   ├── use-campaigns.ts    # Campaign query hooks
│   │   ├── use-wallet.ts       # Wallet query hooks
│   │   ├── use-tools.ts        # Tools query hooks
│   │   ├── use-proxies.ts      # Proxies query hooks
│   │   ├── use-workers.ts      # Workers query hooks
│   │   └── use-users.ts        # Users query hooks
│   ├── types/
│   │   ├── index.ts            # All entity interfaces
│   │   └── enums.ts            # All enums
│   ├── validations/
│   │   └── schemas.ts          # Zod schemas per form
│   └── utils.ts                # Helpers (formatCurrency, formatDate, cn)
├── components/
│   ├── ui/                     # shadcn/ui generated components
│   ├── layout/
│   │   ├── sidebar.tsx
│   │   ├── header.tsx
│   │   └── mobile-nav.tsx
│   ├── shared/
│   │   ├── status-badge.tsx
│   │   ├── data-table.tsx      # Reusable paginated table
│   │   ├── page-header.tsx
│   │   ├── empty-state.tsx
│   │   ├── loading-skeleton.tsx
│   │   └── confirm-dialog.tsx
│   └── providers/
│       ├── auth-provider.tsx
│       ├── query-provider.tsx
│       └── theme-provider.tsx
├── middleware.ts                # Route protection
└── .env.local
```

### 5. Configure environment
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Todo
- [x] Create Next.js 15 project
- [x] Install all dependencies
- [x] Init shadcn/ui with components
- [x] Create folder structure
- [x] Configure .env.local
- [x] Verify `npm run dev` starts without errors

## Success Criteria
- Project compiles and runs on `localhost:3000`
- shadcn/ui components render correctly
- Folder structure matches spec
