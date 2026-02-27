# Codebase Summary

**Last Updated:** 2026-02-27 | **Version:** 2.0

## Project Overview

CMS SEO Tool is a NestJS-based SaaS platform integrating SEO traffic simulation with a comprehensive CRM system. The MVP includes distributed browser automation via Puppeteer workers consuming BullMQ jobs, with full wallet-based credit management and campaign orchestration.

## Architecture Components

### 1. API Server (Main Application)

**Location:** `src/`

**Core Infrastructure:**
- **Database:** MySQL + TypeORM (26 modules, 34 entities)
- **Queue:** BullMQ + Redis (migrated from @nestjs/bull)
- **Authentication:** JWT-based (Auth module)
- **Wallet System:** Credit-based pre-payment model

**Shared Infrastructure Modules:**

| Module | Purpose | Key Entities |
|--------|---------|--------------|
| **Tool** | SEO tool management | Tool (id, name, description) |
| **ToolPricing** | Dynamic pricing per traffic type | ToolPricing (toolId, trafficType, basePrice, unitPrice) |
| **Proxy** | Proxy pool management | Proxy (host, port, protocol, active, failCount) |
| **Worker** | VPS worker registration & health | Worker (workerId, host, port, status, lastHeartbeat) |

**SEO-Specific Modules:**

| Module | Purpose | Key Entities |
|--------|---------|--------------|
| **SeoCampaign** | Campaign creation & state mgmt | SeoCampaign (userId, toolId, trafficType, status, totalCost) |
| **SeoSession** | Session result tracking | SeoSession (campaignId, status, duration, ipUsed, result) |
| **SeoQueue** | BullMQ producer & event listener | N/A (service-only) |
| **SeoWorker** | Worker management endpoints | N/A (service layer) |

**Legacy Modules** (Existing CRM):
- Order, OrderDetail, OrderHistory
- Service, Domain, UserDomain
- User, UserReview, Team, TeamMember
- Wallet, WalletTransaction (pre-existing; reused)
- Cart, CartDetail, Complimentary
- Comment, Notification, Statistic, Backup, Auth, File, Role

### 2. Worker Microservice

**Location:** `worker/src/`

**Purpose:** Distributed browser automation consumer. Runs on separate VPS instances, connects to Redis queue via VPN.

**Core Services:**

| Component | Location | Function |
|-----------|----------|----------|
| **WorkerProcessor** | `worker-processor/worker-processor.service.ts` | BullMQ job handler; orchestrates flows & results |
| **BrowserFactory** | `browser/browser-factory.service.ts` | Puppeteer browser context creation with stealth plugin |
| **OnPageBehavior** | `browser/on-page-behavior.service.ts` | Scroll, click, wait logic simulating human behavior |
| **FingerprintGenerator** | `utils/fingerprint-generator.ts` | Random UA, screen profile, timezone generation |
| **WorkerHeartbeat** | `worker-processor/worker-heartbeat.service.ts` | Health check cron via Redis |

**Traffic Flow Implementations:**

| Flow | File | Behavior |
|------|------|----------|
| **GOOGLE_SEARCH** | `flows/google-search.flow.ts` | Search keyword, find domain, navigate |
| **DIRECT** | `flows/direct.flow.ts` | Direct URL access |
| **SOCIAL_REFER** | `flows/social-refer.flow.ts` | Set referrer header, navigate |

**Constants & Utils:**

| File | Content |
|------|---------|
| `constants/user-agents.constant.ts` | Desktop & mobile UA pool |
| `constants/screen-profiles.constant.ts` | Desktop (1920x1080, 1366x768) & mobile (375x667, 414x896) profiles |
| `constants/social-referrers.constant.ts` | Facebook, X, TikTok, Reddit, etc. |
| `constants/delay-presets.constant.ts` | Human-like timing presets |
| `utils/random-utils.ts` | Random number, delay, selection helpers |

## Data Model

### Core Entities

**SeoCampaign**
```
- id (PK)
- userId (FK)
- toolId (FK)
- keyword (optional, for GOOGLE_SEARCH)
- domain (target URL)
- trafficType (DIRECT|SOCIAL_REFER|GOOGLE_SEARCH)
- referrerSource (optional, for SOCIAL_REFER)
- totalSessions (count)
- internalClicks (default: 0)
- timeOnLanding (seconds)
- timeOnSubpage (seconds)
- deviceType (DESKTOP|MOBILE, default: DESKTOP)
- status (PENDING|RUNNING|COMPLETED|PAUSED|CANCELLED)
- totalCost (pre-calculated decimal)
- completedSessions (counter)
- failedSessions (counter)
```

**SeoSession**
```
- id (PK)
- campaignId (FK)
- status (SUCCESS|FAILED|PENDING)
- startTime, endTime (timestamps)
- duration (seconds)
- deviceUa (user agent string)
- browserVersion (Chrome version)
- ipUsed (proxy IP)
- googlePageFound (page number, GOOGLE_SEARCH only)
- googlePositionFound (result position, GOOGLE_SEARCH only)
- fallbackToDirect (boolean, GOOGLE_SEARCH only)
- referrerUsed (social platform, SOCIAL_REFER only)
- pagesVisited (count: landing + subpages)
- errorMessage (if failed)
```

**ToolPricing**
```
- id (PK)
- toolId (FK)
- trafficType (DIRECT|SOCIAL_REFER|GOOGLE_SEARCH)
- basePrice (per session)
- unitPrice (per internal click)
```

**Proxy**
```
- id (PK)
- host, port, protocol
- username, password (optional)
- active (boolean, default: true)
- failCount (auto-increment, deactivate at threshold)
```

**Worker**
```
- id (PK)
- workerId (unique identifier)
- host, port
- status (ACTIVE|INACTIVE|UNHEALTHY)
- lastHeartbeat (timestamp)
- createdAt, updatedAt
```

## Request/Response Flow

### Create Campaign (User → API)

```
POST /api/seo-campaign/create
{
  "toolId": 1,
  "keyword": "seo tool" (optional for GOOGLE_SEARCH),
  "domain": "example.com",
  "trafficType": "DIRECT|SOCIAL_REFER|GOOGLE_SEARCH",
  "referrerSource": "facebook.com" (optional for SOCIAL_REFER),
  "totalSessions": 50,
  "internalClicks": 3,
  "timeOnLanding": 30,
  "timeOnSubpage": 20,
  "deviceType": "DESKTOP"
}

Response:
{
  "id": 1,
  "status": "PENDING",
  "totalCost": 25000,
  "totalSessions": 50,
  "createdAt": "2026-02-27T10:00:00Z"
}
```

**API Logic:**
1. Calculate totalCost = totalSessions × (basePrice + internalClicks × unitPrice)
2. Verify wallet balance >= totalCost
3. Deduct totalCost (pre-pay)
4. Create SeoCampaign record
5. Push N jobs to BullMQ queue (SEO_QUEUE)
6. Update status to RUNNING

### Queue-to-Worker Flow

**BullMQ Job Format (job.data):**
```typescript
{
  sessionId: number,
  campaignId: number,
  keyword: string | null,
  domain: string,
  trafficType: "DIRECT" | "SOCIAL_REFER" | "GOOGLE_SEARCH",
  referrerSource: string | null,
  timeOnLanding: number,
  timeOnSubpage: number,
  internalClicks: number,
  deviceType: "DESKTOP" | "MOBILE",
  proxy?: {
    protocol: string,
    host: string,
    port: number,
    username?: string,
    password?: string
  }
}
```

**Worker Return Value (job.returnvalue):**
```typescript
{
  success: boolean,
  startTime: ISO string,
  endTime: ISO string,
  totalDuration: number,
  deviceUa: string,
  browserVersion: string,
  ipUsed: string,
  googlePageFound: number | null,
  googlePositionFound: number | null,
  fallbackToDirect: boolean,
  referrerUsed: string | null,
  pagesVisited: number,
  errorMessage: string | null
}
```

### Result Processing (BullMQ Event Listener)

**API Server listens on QueueEvents:**
- `completed`: Update SeoSession with success data, increment campaign completedSessions
- `failed`: Update SeoSession with error, increment campaign failedSessions, refund credit
- All sessions done: Update campaign status to COMPLETED

## Key Features

### 1. Anti-Detection (Stealth)
- **Stealth Plugin:** Hides navigator.webdriver, plugins, WebGL
- **Fingerprinting:** Random UA, screen profile, timezone per session
- **Delays:** Random delays between keyboard input, clicks, scrolls
- **Proxy Rotation:** Each session uses random proxy; fallback to VPS IP if proxy fails

### 2. Traffic Types

| Type | Behavior | Cost |
|------|----------|------|
| **GOOGLE_SEARCH** | Search keyword on Google, find domain, click | basePrice + unitPrice per click |
| **DIRECT** | Navigate directly to URL | basePrice + unitPrice per click |
| **SOCIAL_REFER** | Set referrer (Facebook/X/TikTok/etc), navigate | basePrice + unitPrice per click |

### 3. Device Support
- **Desktop:** Chrome with 1920x1080 or 1366x768 screen
- **Mobile:** Chrome with touch emulation, 375x667 or 414x896 screen

### 4. Monitoring & Health

**Worker Heartbeat (Cron):**
- Every 30s, worker updates Redis key: `worker:{workerId}:heartbeat = timestamp`
- API checks for stale heartbeats (>2min) → marks Worker as UNHEALTHY

**Campaign Reconciliation (Cron):**
- Hourly: Check campaigns with pending sessions
- Verify queue job status, recover orphaned sessions
- Update campaign counters

## BullMQ Queue Configuration

**Queue Name:** `SEO_QUEUE`

**Settings:**
- Concurrency: 3-5 (configurable via WORKER_CONCURRENCY env)
- Lock Duration: 300s (browser sessions need time)
- Max Stalled Count: 2
- Retry: Configured per campaign strategy

## Database Tables

**SEO Tables:**
- `seo_campaigns` (campaign master)
- `seo_sessions` (session results)
- `tools` (tool registry)
- `tool_pricing` (pricing matrix)
- `proxies` (proxy pool)
- `workers` (worker registry)

**Existing CRM Tables:**
- `orders`, `order_details`, `services`, `domains`, `users`, `wallets`, `wallet_transactions`, etc. (26+ tables)

## Module Dependencies

```
AppModule
├── AuthModule
├── UserModule
├── WalletModule
├── SeoCampaignModule
│   ├── SeoSessionModule
│   ├── SeoQueueModule (BullMQ)
│   ├── ProxyModule
│   └── ToolModule, ToolPricingModule
├── SeoWorkerModule
├── OrderModule
├── ServiceModule
└── ... (other CRM modules)

WorkerApp
└── WorkerProcessorModule
    ├── BrowserModule (Puppeteer)
    └── WorkerHeartbeatService
```

## Environment Variables

**API Server (.env):**
```
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_NAME=cms_seo
DATABASE_USER=root
DATABASE_PASSWORD=...

REDIS_HOST=redis-host
REDIS_PORT=6379
REDIS_PASSWORD=...

JWT_SECRET=...
WALLET_SYSTEM_ENABLED=true
```

**Worker Microservice (.env):**
```
REDIS_HOST=redis-via-vpn
REDIS_PORT=6379
REDIS_PASSWORD=...
WORKER_ID=worker-001
WORKER_CONCURRENCY=3
NODE_ENV=production
```

## Deployment

**API Server:** NestJS on main VPS (Docker or PM2)
**Worker:** NestJS microservice on separate VPS instances (Docker or PM2)
**Database:** MySQL single instance or cluster
**Cache/Queue:** Redis (dedicated server or cluster)
**VPN:** WireGuard connecting workers to main Redis

## Development Quick Start

```bash
# Install dependencies
npm install

# Run migrations
npm run migration:run

# Start API server
npm run start

# Start worker (in worker/ directory)
cd worker && npm install && npm run start
```
