# System Architecture

**Last Updated:** 2026-02-27 | **Version:** 2.0

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│              API Server (NestJS + MySQL)                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ SeoCampaign → Create campaign, deduct wallet         │   │
│  │ SeoQueue → Push jobs to BullMQ                       │   │
│  │ SeoSession → Listen to job results via QueueEvents   │   │
│  │ Proxy → Manage proxy pool                            │   │
│  │ Worker → Manage VPS workers & health                 │   │
│  │ Tool/ToolPricing → Manage pricing matrix             │   │
│  └──────────────────────────────────────────────────────┘   │
│                          │                                    │
│            ┌─────────────┼─────────────┐                     │
│            ▼             ▼             ▼                     │
│         MySQL         Redis        WireGuard VPN            │
│       (Database)      (Queue)       (Connection)            │
└─────────────────────────────────────────────────────────────┘
                         │
                WireGuard VPN Tunnel
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
    ┌─────────┐      ┌─────────┐      ┌─────────┐
    │ Worker1 │      │ Worker2 │      │ WorkerN │
    │ (VPS-A) │      │ (VPS-B) │      │ (VPS-C) │
    │ NestJS  │      │ NestJS  │      │ NestJS  │
    │Puppeteer│      │Puppeteer│      │Puppeteer│
    │ 3-5 jobs│      │ 3-5 jobs│      │ 3-5 jobs│
    │concurrnt│      │concurrnt│      │concurrnt│
    └─────────┘      └─────────┘      └─────────┘
```

## Component Interaction Flow

### 1. Campaign Creation Flow

```
User (Frontend/API Client)
        │
        ▼
POST /api/seo-campaign/create
{domain, trafficType, totalSessions, ...}
        │
        ▼
SeoCampaignService.create()
  │
  ├─ Validate input (keyword required for GOOGLE_SEARCH)
  │
  ├─ Fetch ToolPricing for traffic_type
  │
  ├─ Calculate totalCost =
  │    totalSessions × (basePrice + internalClicks × unitPrice)
  │
  ├─ Check Wallet balance >= totalCost
  │  (Throws exception if insufficient)
  │
  ├─ Deduct totalCost from wallet (Pre-pay)
  │  (Create WalletTransaction record)
  │
  ├─ Create SeoCampaign record (status: PENDING)
  │
  ├─ Generate N SeoSession records (N = totalSessions)
  │
  ├─ Push N jobs to BullMQ queue via SeoQueueService
  │  Job format: {sessionId, campaignId, domain, trafficType, ...}
  │
  ├─ Update SeoCampaign status → RUNNING
  │
  └─ Return campaign info + costBreakdown
        │
        └─ Response 200 {campaignId, status, totalCost, ...}
```

### 2. Job Processing Flow (Worker)

```
BullMQ Queue: SEO_QUEUE
        │
        ▼
WorkerProcessorService.processJob()
  │
  ├─ Extract job data (campaignId, domain, trafficType, ...)
  │
  ├─ Generate fingerprint (random UA, screen, timezone)
  │
  ├─ Create Puppeteer browser session
  │  ├─ Apply stealth plugin
  │  ├─ Set proxy (if provided)
  │  └─ Set user agent & screen profile
  │
  ├─ Route to traffic flow:
  │  │
  │  ├─ GOOGLE_SEARCH → googleSearchFlow()
  │  │  ├─ Open google.com
  │  │  ├─ Type keyword (random delays)
  │  │  ├─ Search
  │  │  ├─ Find domain in results (max 3 pages)
  │  │  ├─ Click domain OR fallback to DIRECT
  │  │  └─ Proceed to on-page behavior
  │  │
  │  ├─ DIRECT → directFlow()
  │  │  ├─ Open domain URL
  │  │  └─ Proceed to on-page behavior
  │  │
  │  └─ SOCIAL_REFER → socialReferFlow()
  │     ├─ Set referrer header (Facebook/X/TikTok/etc)
  │     ├─ Open domain URL with referrer
  │     └─ Proceed to on-page behavior
  │
  ├─ onPageBehaviorService.simulate()
  │  ├─ Random scroll (multiple passes)
  │  ├─ Wait on landing page (timeOnLanding seconds)
  │  ├─ Click internal links (internalClicks times)
  │  ├─ Wait on each subpage (timeOnSubpage seconds)
  │  └─ Close browser, clear cache
  │
  ├─ Capture metrics:
  │  ├─ startTime, endTime → totalDuration
  │  ├─ deviceUa, browserVersion
  │  ├─ ipUsed (proxy IP)
  │  ├─ googlePageFound, googlePositionFound (GOOGLE_SEARCH only)
  │  ├─ fallbackToDirect (if applicable)
  │  ├─ referrerUsed (SOCIAL_REFER only)
  │  ├─ pagesVisited (count)
  │  └─ errorMessage (if failed)
  │
  └─ Return job result (SeoJobResult)
        │
        ▼
BullMQ completed event
```

### 3. Result Processing Flow (API Server)

```
BullMQ QueueEvents listener (SeoQueueService)
        │
        ├─ completed event
        │  │
        │  ├─ Parse job.returnvalue (SeoJobResult)
        │  │
        │  ├─ Update SeoSession:
        │  │  ├─ status: SUCCESS
        │  │  ├─ startTime, endTime, duration
        │  │  ├─ deviceUa, browserVersion, ipUsed
        │  │  ├─ googlePageFound, googlePositionFound
        │  │  ├─ referrerUsed, pagesVisited
        │  │  └─ errorMessage: null
        │  │
        │  ├─ Increment SeoCampaign.completedSessions++
        │  │
        │  └─ If campaign.completedSessions == campaign.totalSessions:
        │     └─ Update campaign.status → COMPLETED
        │
        └─ failed event
           │
           ├─ Update SeoSession:
           │  ├─ status: FAILED
           │  └─ errorMessage: job.failedReason
           │
           ├─ Increment SeoCampaign.failedSessions++
           │
           ├─ Refund credit (if max retries exceeded)
           │  └─ Add back session_cost to wallet
           │
           └─ If campaign.completedSessions + campaign.failedSessions == campaign.totalSessions:
              └─ Update campaign.status → COMPLETED
```

### 4. Campaign Control Flow (Pause/Resume/Cancel)

```
PAUSE Campaign
  │
  ├─ Update campaign.status → PAUSED
  ├─ Pause all pending sessions in BullMQ queue
  └─ Do NOT refund yet (wallet charged)

RESUME Campaign
  │
  ├─ Update campaign.status → RUNNING
  └─ Resume all paused sessions from BullMQ

CANCEL Campaign
  │
  ├─ Update campaign.status → CANCELLED
  ├─ Remove pending jobs from BullMQ queue
  ├─ Calculate refund: totalCost - (completedSessions × costPerSession)
  └─ Refund balance to wallet
```

## Database Schema

### SEO-Specific Tables

**seo_campaigns**
```
id (PK)
user_id (FK → users)
tool_id (FK → tools)
keyword (VARCHAR 500, nullable)
domain (VARCHAR 500)
traffic_type (VARCHAR 20: DIRECT|SOCIAL_REFER|GOOGLE_SEARCH)
referrer_source (VARCHAR 100, nullable)
total_sessions (INT)
internal_clicks (INT)
time_on_landing (INT)
time_on_subpage (INT)
device_type (VARCHAR 10: DESKTOP|MOBILE)
status (VARCHAR 20: PENDING|RUNNING|COMPLETED|PAUSED|CANCELLED)
total_cost (DECIMAL 18,2)
completed_sessions (INT)
failed_sessions (INT)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
deleted_at (TIMESTAMP, nullable)
```

**seo_sessions**
```
id (PK)
campaign_id (FK → seo_campaigns)
status (VARCHAR 20: PENDING|SUCCESS|FAILED)
start_time (TIMESTAMP, nullable)
end_time (TIMESTAMP, nullable)
duration (INT, seconds, nullable)
device_ua (VARCHAR 500, nullable)
browser_version (VARCHAR 50, nullable)
ip_used (VARCHAR 50, nullable)
google_page_found (INT, nullable)
google_position_found (INT, nullable)
fallback_to_direct (BOOLEAN)
referrer_used (VARCHAR 100, nullable)
pages_visited (INT, nullable)
error_message (TEXT, nullable)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

**tools**
```
id (PK)
name (VARCHAR 100, unique)
description (TEXT, nullable)
active (BOOLEAN)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

**tool_pricing**
```
id (PK)
tool_id (FK → tools)
traffic_type (VARCHAR 20)
base_price (DECIMAL 18,2)
unit_price (DECIMAL 18,2)
active (BOOLEAN)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
UNIQUE(tool_id, traffic_type)
```

**proxies**
```
id (PK)
host (VARCHAR 255)
port (INT)
protocol (VARCHAR 10: HTTP|HTTPS|SOCKS5)
username (VARCHAR 100, nullable)
password (VARCHAR 100, nullable)
active (BOOLEAN)
fail_count (INT)
last_used_at (TIMESTAMP, nullable)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

**workers**
```
id (PK)
worker_id (VARCHAR 100, unique)
host (VARCHAR 255)
port (INT)
status (VARCHAR 20: ACTIVE|INACTIVE|UNHEALTHY)
last_heartbeat (TIMESTAMP)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

### Existing CRM Tables (Referenced)

- `users` → User accounts
- `wallets` → User credit balance
- `wallet_transactions` → Credit ledger (charges & refunds)
- `orders` → Service orders
- `services` → Service catalog
- `domains` → Domain management
- Other: `teams`, `roles`, `comments`, `notifications`, `files`, etc.

## API Endpoints

### Campaign Management

```
POST   /api/seo-campaign/create              → Create campaign, charge wallet, push jobs
GET    /api/seo-campaign/:campaignId         → Get campaign details
GET    /api/seo-campaign                     → List campaigns (paginated)
PATCH  /api/seo-campaign/:campaignId/pause   → Pause campaign
PATCH  /api/seo-campaign/:campaignId/resume  → Resume campaign
DELETE /api/seo-campaign/:campaignId/cancel  → Cancel campaign, refund balance
```

### Session Management

```
GET    /api/seo-session/:sessionId           → Get session result
GET    /api/seo-campaign/:campaignId/sessions → List sessions for campaign
```

### Admin Endpoints

```
POST   /api/admin/tool                        → Create tool
GET    /api/admin/tool                        → List tools
PATCH  /api/admin/tool/:toolId                → Update tool

POST   /api/admin/tool-pricing                → Create pricing
GET    /api/admin/tool-pricing                → List pricing
PATCH  /api/admin/tool-pricing/:id            → Update pricing

POST   /api/admin/proxy                       → Add proxy
GET    /api/admin/proxy                       → List proxies
PATCH  /api/admin/proxy/:id                   → Update proxy
DELETE /api/admin/proxy/:id                   → Delete proxy

GET    /api/admin/worker                      → List workers & health status
PATCH  /api/admin/worker/:workerId            → Update worker status
```

## Queue Architecture (BullMQ)

**Queue Name:** `SEO_QUEUE`

**Job Structure:**
```typescript
interface SeoJobData {
  sessionId: number;
  campaignId: number;
  keyword: string | null;
  domain: string;
  trafficType: "DIRECT" | "SOCIAL_REFER" | "GOOGLE_SEARCH";
  referrerSource: string | null;
  timeOnLanding: number;
  timeOnSubpage: number;
  internalClicks: number;
  deviceType: "DESKTOP" | "MOBILE";
  proxy?: {
    protocol: string;
    host: string;
    port: number;
    username?: string;
    password?: string;
  };
}
```

**Job Lifecycle:**
1. Created → Queued (waiting for worker)
2. Queued → Active (worker picks up)
3. Active → Completed (success) OR Failed (retry logic)
4. Completed/Failed → Removed from queue

**Concurrency Settings:**
- Concurrency: 3-5 jobs per worker (configurable)
- Lock Duration: 300s (browser automation takes time)
- Max Stalled Count: 2 (restart after 2 stalls)
- Retry: Exponential backoff (3 attempts default)

## Monitoring & Health

### Worker Heartbeat

```
Worker Cron (every 30s):
  │
  ├─ Generate heartbeat timestamp
  ├─ Update Redis key: worker:{workerId}:heartbeat = timestamp
  └─ Log: "Heartbeat sent"

API Cron (every 60s):
  │
  ├─ Fetch all workers from DB
  ├─ For each worker:
  │  ├─ Get heartbeat from Redis
  │  ├─ Compare: now - heartbeat > 120s?
  │  │  ├─ YES → Update worker.status → UNHEALTHY
  │  │  └─ NO → Keep worker.status → ACTIVE
  │  └─ Update worker.lastHeartbeat
  └─ Log stale workers
```

### Campaign Reconciliation

```
API Cron (hourly):
  │
  ├─ Fetch campaigns with status IN (RUNNING, PAUSED)
  ├─ For each campaign:
  │  ├─ Count pending sessions (status: PENDING)
  │  ├─ Check BullMQ queue for corresponding jobs
  │  ├─ If job exists but no queue entry:
  │  │  └─ Re-queue job (recover orphan)
  │  ├─ If queue exists but no session record:
  │  │  └─ Create missing session record
  │  └─ If all sessions done → Update campaign.status → COMPLETED
  └─ Log reconciliation summary
```

## Error Handling & Retries

### Worker-Level Retries

```
Job Failure:
  │
  ├─ Catch exception in browser automation
  ├─ Log error details
  ├─ Return SeoJobResult { success: false, errorMessage: "..." }
  └─ BullMQ applies retry logic:
     ├─ Retry #1: Wait 5s, re-process
     ├─ Retry #2: Wait 15s, re-process
     ├─ Retry #3: Wait 30s, re-process
     └─ Failed: Move to dead-letter queue, refund credit
```

### Common Error Scenarios

| Error | Cause | Resolution |
|-------|-------|-----------|
| Proxy Connection Failed | Invalid proxy or down | Fallback to VPS IP, mark proxy fail_count++ |
| Browser Crash | OOM or timeout | Retry with clean context |
| Google Domain Not Found | Domain outside top 100 results | Fallback to DIRECT, mark fallback_to_direct=true |
| Page Load Timeout | Slow server or network issue | Retry up to max_retries |
| Browser Detection | Anti-bot challenge (Cloudflare, etc) | Log error, refund, continue |

## Security Considerations

### 1. Wallet Charge Protection
- Pre-pay model: Charge BEFORE queuing jobs
- Refund on failure: Only after max retries exceeded
- Double-check balance before deduction

### 2. Worker Authentication
- Redis password protection
- WireGuard VPN: All workers connected via encrypted tunnel
- Worker heartbeat: Detect rogue/offline workers

### 3. Proxy Security
- Credentials stored encrypted in DB
- Rotated per session (random selection)
- Automatic deactivation if fail_count > threshold

### 4. Campaign Access Control
- Verify `userId` matches authenticated user
- Admin endpoints require special role

## Performance Considerations

### Scalability

| Component | Bottleneck | Mitigation |
|-----------|-----------|-----------|
| MySQL | Heavy write on wallet_transactions | Use transaction isolation, indexes on (user_id, created_at) |
| Redis | Queue growth | Partition queue by tool/traffic_type; use Redis cluster |
| Workers | Concurrent jobs | Add more VPS instances, adjust WORKER_CONCURRENCY |
| Browser | Memory | Monitor per-worker RAM; auto-restart if >80% usage |

### Optimization

- **Batch session creation:** INSERT 1000 sessions in one query
- **Lazy load relationships:** Only fetch user/tool when needed
- **Cache pricing:** TTL 1 hour (rarely changes)
- **Async job processing:** Non-blocking wallet updates
