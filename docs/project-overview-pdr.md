# Project Overview & Product Development Requirements

**Last Updated:** 2026-03-01 | **Version:** 2.1 | **Status:** MVP Implemented (Backend + Frontend)

## Executive Summary

**CMS SEO Tool** is a SaaS platform enabling users to simulate organic SEO traffic to their websites. The MVP implementation includes:
- **Backend:** NestJS REST API with distributed browser automation (Puppeteer + stealth plugin), wallet-based credit system, and BullMQ queue orchestration
- **Frontend:** Next.js 15 with TypeScript, shadcn/ui, TanStack Query v5, and React Hook Form for user-friendly campaign management and admin controls

Users create SEO campaigns via the web UI, get charged upfront, and receive detailed session analytics with real-time progress tracking.

## Product Vision

Enable digital marketers and SEO agencies to:
1. Test website performance under realistic traffic patterns
2. Simulate different traffic sources (Google organic search, direct traffic, social referrals)
3. Measure website behavior with detailed metrics (load time, engagement, conversion paths)
4. Scale campaigns across multiple traffic flows with transparent pricing

## MVP Feature Set (Implemented)

### 1. Campaign Management

**User Capabilities:**
- Create SEO campaign with configurable parameters
- Configure traffic type (GOOGLE_SEARCH, DIRECT, SOCIAL_REFER)
- Set session count, timing behaviors, internal click patterns
- Select device type (DESKTOP or MOBILE)
- View campaign status and progress
- Pause, resume, or cancel active campaigns

**Campaign Parameters:**
```
Input:
- Keyword (required for GOOGLE_SEARCH)
- Domain (target website URL)
- Traffic Type (DIRECT | GOOGLE_SEARCH | SOCIAL_REFER)
- Referrer Source (optional, for SOCIAL_REFER)
- Total Sessions (number of visitor simulations)
- Internal Clicks (number of internal page navigations per session)
- Time on Landing Page (seconds)
- Time on Sub-page (seconds)
- Device Type (DESKTOP | MOBILE)

Output:
- Campaign ID
- Status (PENDING → RUNNING → COMPLETED)
- Total Cost (calculated from pricing matrix)
- Session Breakdown (completed, failed, pending)
```

### 2. Pricing & Wallet Management

**Dynamic Pricing Model:**
- Admin configures pricing per tool + traffic type
- Base price per session
- Unit price per internal click
- Total cost = sessions × (basePrice + internalClicks × unitPrice)

**Wallet System:**
- Pre-pay model: Charge wallet BEFORE queuing jobs
- Credit-based: Users purchase credits (via external payment gateway integration)
- Transaction ledger: All charges and refunds logged
- Automatic refunds: Failed sessions refund after max retries

**Example Pricing:**
```
DIRECT: basePrice=300, unitPrice=50
  50 sessions × 3 clicks = 50 × (300 + 150) = 22,500 credits

SOCIAL_REFER: basePrice=400, unitPrice=80
  50 sessions × 3 clicks = 50 × (400 + 240) = 32,000 credits

GOOGLE_SEARCH: basePrice=500, unitPrice=100
  50 sessions × 3 clicks = 50 × (500 + 300) = 40,000 credits
```

### 3. Traffic Flow Types

#### A. Google Organic Search
- Simulate real user searching keyword on Google
- Find target domain in search results (up to 3 pages)
- Click domain link
- Record position (page number, result order)
- Fallback to DIRECT if domain not found

**Key Metrics:**
- pageFound (page number)
- positionFound (result order on page)
- fallbackToDirect (boolean)

#### B. Direct Traffic
- Simulate user typing URL directly
- Navigate to website
- Perform on-page behavior

**Key Metrics:**
- ipUsed (proxy IP)
- pagesVisited (count)

#### C. Social Referral
- Set referrer header (Facebook, X, TikTok, Reddit, etc.)
- Navigate to website with referrer
- Perform on-page behavior

**Key Metrics:**
- referrerUsed (platform name)
- ipUsed (proxy IP)
- pagesVisited (count)

### 4. Session Behavior Simulation

**Human-like Actions:**
- Random scrolling (multiple passes, random positions)
- Strategic pauses (stochastic delays based on content)
- Internal page navigation (configurable count)
- Time spend tracking (per page)

**Anti-Detection Measures:**
- Stealth plugin (hides headless Chrome indicators)
- Random browser fingerprint (UA, screen size, timezone, language)
- Proxy rotation (different IP per session)
- Random input delays (typing, clicking, scrolling)
- Mobile touch emulation (for mobile device type)

### 5. Session Analytics & Reporting

**Per-Session Metrics:**
```
- status (SUCCESS | FAILED)
- startTime, endTime (ISO timestamps)
- duration (seconds)
- deviceUa (user agent used)
- browserVersion (Chrome version)
- ipUsed (proxy IP address)
- googlePageFound (GOOGLE_SEARCH only)
- googlePositionFound (GOOGLE_SEARCH only)
- fallbackToDirect (GOOGLE_SEARCH only)
- referrerUsed (SOCIAL_REFER only)
- pagesVisited (count)
- errorMessage (if failed)
```

**Campaign Aggregates:**
```
- totalSessions (count)
- completedSessions (count)
- failedSessions (count)
- totalCost (decimal)
- status (PENDING | RUNNING | COMPLETED | PAUSED | CANCELLED)
```

### 6. Worker Management

**Admin Capabilities:**
- Register new worker VPS instances
- Monitor worker health status
- View worker metadata (host, port, last heartbeat)
- Deactivate unhealthy workers

**Worker Architecture:**
- Independent NestJS microservice on separate VPS
- BullMQ consumer (3-5 concurrent jobs)
- Puppeteer-based browser automation
- Automatic health reporting via Redis heartbeat

### 7. Proxy Management

**Admin Capabilities:**
- Add/remove proxies from pool
- Configure proxy credentials (username, password)
- View proxy statistics (last used, fail count)
- Auto-deactivate failed proxies

**Proxy System:**
- Shared proxy pool across all tools
- Random selection per session
- Automatic failure tracking (fail_count)
- Fallback to VPS IP if proxy unavailable

## Technical Architecture

### Core Components

| Component | Tech Stack | Purpose |
|-----------|-----------|---------|
| **API Server** | NestJS + TypeScript | Campaign CRUD, pricing, wallet, job orchestration |
| **Worker** | NestJS + Puppeteer + Stealth | Browser automation, traffic simulation |
| **Database** | MySQL + TypeORM | Persistent data (campaigns, sessions, proxies, etc) |
| **Queue** | BullMQ + Redis | Job distribution, worker communication |
| **VPN** | WireGuard | Secure worker-to-Redis connection |

### Data Flow

```
1. User creates campaign via API
   → Validate input
   → Calculate cost from pricing matrix
   → Check wallet balance
   → Charge wallet (pre-pay)
   → Create campaign record
   → Create N session records
   → Push N jobs to BullMQ queue
   → Return campaign info

2. Worker picks up job from queue
   → Generate random fingerprint (UA, screen, timezone)
   → Create Puppeteer browser with stealth plugin
   → Execute traffic flow (GOOGLE_SEARCH | DIRECT | SOCIAL_REFER)
   → Simulate on-page behavior (scroll, click, wait)
   → Collect metrics (duration, pages visited, etc)
   → Close browser, cleanup
   → Return job result to BullMQ

3. API server processes job completion
   → Listen to BullMQ QueueEvents
   → Update session record with result
   → Update campaign counters (completed, failed)
   → If all sessions done, mark campaign COMPLETED
   → If session failed: refund credit to wallet
```

## Non-Functional Requirements

### Performance

| Metric | Target | Notes |
|--------|--------|-------|
| Campaign Creation | <500ms | API response time |
| Queue Processing | <60s | Per-session browser automation |
| Concurrent Sessions | 3-5 per worker | Configurable per VPS specs |
| Campaign Reconciliation | <5s | Hourly check for orphaned jobs |

### Reliability

| Aspect | Requirement | Implementation |
|--------|------------|-----------------|
| Job Retry | 3 attempts max | Exponential backoff (5s, 15s, 30s) |
| Worker Health | Monitor every 60s | Heartbeat via Redis |
| Campaign State | Consistent across failures | Pre-pay ensures credit correctness |
| Data Integrity | ACID compliance | MySQL transactions for wallet operations |

### Security

| Concern | Mitigation |
|---------|-----------|
| Wallet Protection | Pre-pay model, transaction audit log |
| Worker Auth | Redis password, WireGuard VPN, heartbeat validation |
| Proxy Security | Encrypted credential storage, per-session rotation |
| Campaign Access | Verify userId matches authenticated user; admin role for admin endpoints |
| Browser Detection | Stealth plugin, random fingerprints, proxy rotation |

### Scalability

| Bottleneck | Mitigation |
|-----------|-----------|
| Single MySQL | Indexing on hot columns (userId, trafficType, status) |
| Redis growth | Partition by tool; cluster support |
| Worker limit | Auto-deploy new VPS instances |
| Wallet throughput | Batch transaction writes; separate wallet service |

## Acceptance Criteria

### Campaign Management
- [x] User creates campaign with all parameters
- [x] API calculates correct cost from pricing matrix
- [x] Wallet balance checked before charge
- [x] Campaign charged upfront (pre-pay)
- [x] N jobs pushed to queue (N = total sessions)
- [x] User can pause/resume campaign
- [x] User can cancel campaign with refund

### Traffic Flows
- [x] GOOGLE_SEARCH finds domain in top 100 results
- [x] GOOGLE_SEARCH records page/position found
- [x] GOOGLE_SEARCH fallback to DIRECT if domain not found
- [x] DIRECT navigates to URL directly
- [x] SOCIAL_REFER sets correct referrer header
- [x] All flows perform on-page behavior (scroll, click, wait)

### Session Results
- [x] Session records success/failure status
- [x] Session captures all metrics (UA, IP, duration, pages)
- [x] Failed sessions tracked with error message
- [x] Session result available via API

### Worker Management
- [x] Worker registers with API
- [x] Worker sends heartbeat every 30s
- [x] API marks worker UNHEALTHY if no heartbeat >120s
- [x] Worker processes jobs concurrently (3-5)

### Admin Endpoints
- [x] Admin manages tools (CRUD)
- [x] Admin manages pricing (CRUD)
- [x] Admin manages proxies (CRUD)
- [x] Admin views worker status

### Anti-Detection
- [x] Stealth plugin enabled on all sessions
- [x] Random fingerprints per session
- [x] Random delays between actions
- [x] Proxy rotation (different IP per session)
- [x] Mobile touch emulation for MOBILE device type

### Monitoring
- [x] Campaign reconciliation cron (hourly)
- [x] Worker health check cron (every 60s)
- [x] All operations logged with context

## Database Schema (MVP)

### SEO Tables (New)
- `seo_campaigns` - Campaign master records
- `seo_sessions` - Session results (outcome tracking)
- `tools` - SEO tool registry (currently 1 tool: "SEO Traffic")
- `tool_pricing` - Dynamic pricing per traffic type
- `proxies` - Proxy pool
- `workers` - VPS worker registry

### Reused Existing Tables
- `users` - User accounts
- `wallets` - User credit balance
- `wallet_transactions` - Credit ledger

### Legacy CRM Tables (Unchanged)
- `orders`, `services`, `domains`, `users_domains`, etc. (26+ tables)

## API Endpoints (MVP)

### Campaign Endpoints
```
POST   /api/seo-campaign/create           # Create campaign
GET    /api/seo-campaign/:campaignId      # Get campaign
GET    /api/seo-campaign                  # List campaigns (paginated)
PATCH  /api/seo-campaign/:id/pause        # Pause campaign
PATCH  /api/seo-campaign/:id/resume       # Resume campaign
DELETE /api/seo-campaign/:id/cancel       # Cancel & refund
```

### Session Endpoints
```
GET    /api/seo-session/:sessionId        # Get session result
GET    /api/seo-campaign/:id/sessions     # List campaign sessions
```

### Admin Endpoints
```
POST   /api/admin/tool                    # Create tool
GET    /api/admin/tool                    # List tools
PATCH  /api/admin/tool/:id                # Update tool

POST   /api/admin/tool-pricing            # Create pricing
GET    /api/admin/tool-pricing            # List pricing
PATCH  /api/admin/tool-pricing/:id        # Update pricing

POST   /api/admin/proxy                   # Add proxy
GET    /api/admin/proxy                   # List proxies
PATCH  /api/admin/proxy/:id               # Update proxy
DELETE /api/admin/proxy/:id               # Delete proxy

GET    /api/admin/worker                  # List workers
PATCH  /api/admin/worker/:id              # Update worker status
```

## Deployment Architecture

**API Server:** Main VPS (Docker container or PM2)
- NestJS application
- MySQL database
- Redis (BullMQ queue)
- WireGuard VPN endpoint

**Worker:** Separate VPS instances (Docker containers or PM2)
- NestJS microservice
- Puppeteer + Stealth
- Redis client (via VPN)
- Heartbeat cron

**Database:** Single MySQL instance (or replicated cluster for HA)

**Cache/Queue:** Redis cluster (or single instance for MVP)

## Development Roadmap

### Phase 1: Backend MVP (Completed ✅ 2026-02-27)
- [x] Database schema & migrations
- [x] Campaign CRUD API
- [x] Wallet charge & refund logic
- [x] BullMQ queue integration
- [x] Worker microservice scaffold
- [x] Puppeteer browser automation (3 traffic flows)
- [x] Session result tracking
- [x] Worker heartbeat monitoring
- [x] Campaign reconciliation cron
- [x] Admin endpoints (tool, pricing, proxy, worker)
- [x] Anti-detection: stealth plugin, fingerprints, proxies

### Phase 1.5: Frontend MVP (Completed ✅ 2026-03-01)
- [x] Next.js 15 App Router with TypeScript
- [x] Authentication pages (login, register)
- [x] Dashboard with wallet balance & campaign summaries
- [x] Campaign management pages (list, create, detail)
- [x] Campaign controls (pause, resume, cancel)
- [x] Wallet page (balance, transaction history, withdrawal requests)
- [x] Admin section (campaigns, tools, pricing, proxies, workers, wallets, users)
- [x] Real-time polling for active campaigns (10s interval)
- [x] Dark mode support with shadcn/ui
- [x] Responsive design for desktop & tablet
- [x] Error boundaries and loading states
- [x] Form validation (React Hook Form + Zod)
- [x] TanStack Query v5 for data fetching & caching
- [x] Cost preview calculator on campaign creation

### Phase 2: Enhancement (Planned)
- Batch campaign creation
- Campaign templates & scheduling
- Advanced analytics dashboard (charts, exports)
- Custom traffic flow configuration
- Email notifications for campaign events
- Webhook callbacks
- API rate limiting & throttling
- Browser profile caching

### Phase 3: Scale (Future)
- Multi-region workers
- AI-based keyword suggestion
- Competitor analysis
- Traffic forecasting
- Premium proxy integration (residential IPs)
- Advanced fraud detection

## Success Metrics (MVP)

| Metric | Baseline | Target |
|--------|----------|--------|
| Campaign Success Rate | - | >90% sessions complete successfully |
| Avg Session Duration | - | 30-120 seconds (realistic) |
| Worker Health | - | >95% uptime |
| API Response Time | - | <500ms for campaign creation |
| Cost Accuracy | - | 100% (no billing discrepancies) |

## Known Limitations & Future Work

### Current Limitations
1. Single MySQL instance (no HA) — Plan cluster for Phase 3
2. Static fingerprints pool — Future: AI-based fingerprint generation
3. Basic proxy rotation — Future: Residential proxy integration
4. No A/B testing support — Phase 2 feature
5. Limited traffic flow customization — Fixed 3 flows in MVP

### Future Enhancements
- [ ] Campaign scheduling (run at specific time)
- [ ] Traffic pattern presets (e.g., "morning spike", "weekend traffic")
- [ ] Real-time campaign dashboard
- [ ] Email notifications
- [ ] Webhook callbacks
- [ ] API key authentication
- [ ] Bulk campaign import/export
- [ ] Traffic analytics export (CSV, JSON)

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-02-20 | Initial MVP design |
| 2.0 | 2026-02-27 | Backend MVP implementation complete, documentation updated |
| 2.1 | 2026-03-01 | Frontend MVP (Next.js 15) complete, integrated with backend |

## Appendix: Key Entities

### SeoCampaign
```json
{
  "id": 1,
  "userId": 10,
  "toolId": 1,
  "keyword": "best seo tool",
  "domain": "example.com",
  "trafficType": "GOOGLE_SEARCH",
  "referrerSource": null,
  "totalSessions": 100,
  "internalClicks": 3,
  "timeOnLanding": 30,
  "timeOnSubpage": 20,
  "deviceType": "DESKTOP",
  "status": "COMPLETED",
  "totalCost": 50000,
  "completedSessions": 95,
  "failedSessions": 5,
  "createdAt": "2026-02-27T10:00:00Z",
  "updatedAt": "2026-02-27T14:30:00Z"
}
```

### SeoSession
```json
{
  "id": 1001,
  "campaignId": 1,
  "status": "SUCCESS",
  "startTime": "2026-02-27T10:15:30Z",
  "endTime": "2026-02-27T10:17:00Z",
  "duration": 90,
  "deviceUa": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0",
  "browserVersion": "120.0.0.0",
  "ipUsed": "123.45.67.89",
  "googlePageFound": 1,
  "googlePositionFound": 3,
  "fallbackToDirect": false,
  "referrerUsed": null,
  "pagesVisited": 4,
  "errorMessage": null,
  "createdAt": "2026-02-27T10:15:30Z",
  "updatedAt": "2026-02-27T10:17:00Z"
}
```

### ToolPricing
```json
{
  "id": 1,
  "toolId": 1,
  "trafficType": "GOOGLE_SEARCH",
  "basePrice": 500,
  "unitPrice": 100,
  "active": true,
  "createdAt": "2026-02-20T00:00:00Z",
  "updatedAt": "2026-02-20T00:00:00Z"
}
```
