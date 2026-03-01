# CMS SEO Tool Documentation

**Last Updated:** 2026-02-27 | **Project Version:** 2.0 (MVP Complete)

Welcome to the comprehensive documentation for the CMS SEO Tool — a NestJS-based SaaS platform for SEO traffic simulation with distributed worker architecture.

## Quick Navigation

### For Product Managers
Start with **[project-overview-pdr.md](./project-overview-pdr.md)** to understand:
- MVP feature set (campaign management, pricing, traffic types)
- Acceptance criteria (24 items, all implemented)
- Development roadmap (Phase 1-3)
- Success metrics and KPIs

### For Architects & Tech Leads
Read **[system-architecture.md](./system-architecture.md)** to understand:
- High-level architecture (API + workers + queue)
- Component interactions (campaign creation → job processing → results)
- Data flow diagrams
- Database schema (12 tables)
- API endpoints (30+)
- Monitoring & scalability

### For Backend Developers
Review **[code-standards.md](./code-standards.md)** and **[codebase-summary.md](./codebase-summary.md)** for:
- Code naming conventions (camelCase variables, UPPER_SNAKE_CASE constants)
- Project structure (src/ and worker/src/)
- Module patterns (NestJS best practices)
- Service implementation patterns with error handling
- Testing standards and examples
- 26 modules with key entities and services

### For Frontend Developers
Read **[frontend-integration.md](./frontend-integration.md)** for:
- Backend API authentication (JWT Bearer)
- Complete API reference (routes, request/response formats)
- TypeScript type definitions (all entities and enums)
- Page structure and route map (11 pages)
- Cost calculation and business logic
- TanStack Query patterns and key conventions
- Error handling and polling strategies

### For DevOps / SRE
Check **[implementation-guide.md](./implementation-guide.md)** for:
- Quick start (5 steps for API, 4 for worker)
- Docker & docker-compose examples
- PM2 deployment configuration
- Environment variables (API + worker)
- Database setup and migrations
- Monitoring queries (logs, worker health, queue status)
- Troubleshooting (5 common scenarios)

### For QA / Testing
Reference **[project-overview-pdr.md](./project-overview-pdr.md)** and **[implementation-guide.md](./implementation-guide.md)** for:
- Acceptance criteria (complete feature checklist)
- API integration examples (6 curl commands)
- Test patterns and examples
- Success metrics

---

## Documentation Map

| Document | Pages | Audience | Key Content |
|----------|-------|----------|-------------|
| **[project-overview-pdr.md](./project-overview-pdr.md)** | 9 | PM, QA | Features, requirements, roadmap, acceptance criteria |
| **[system-architecture.md](./system-architecture.md)** | 12 | Architect, PM | Architecture, flows, database, monitoring, security |
| **[code-standards.md](./code-standards.md)** | 11 | Developer | Conventions, patterns, testing, performance, security |
| **[codebase-summary.md](./codebase-summary.md)** | 10 | Developer, Architect | Module inventory, entities, configurations |
| **[implementation-guide.md](./implementation-guide.md)** | 10 | DevOps, Developer | Setup, deployment, testing, troubleshooting |
| **[SEO_Traffic_Simulation_PRD.md](./SEO_Traffic_Simulation_PRD.md)** | 20 | Reference | Original PRD (Vietnamese) |

---

## Project Structure at a Glance

```
cms-seo-tool/                         # Backend (NestJS API + Workers)
├── src/                              # API Server
│   ├── seo-campaign/                # Campaign management
│   ├── seo-session/                 # Session tracking
│   ├── seo-queue/                   # BullMQ producer & listener
│   ├── tool/                        # Tool registry
│   ├── tool-pricing/                # Dynamic pricing
│   ├── proxy/                       # Proxy pool
│   ├── worker/                      # Worker registry
│   ├── wallet/                      # Credit system (pre-existing)
│   └── ... (20+ CRM modules)
│
├── worker/                          # Worker Microservice
│   └── src/
│       ├── worker-processor/        # BullMQ job handler
│       ├── browser/                 # Puppeteer automation
│       ├── flows/                   # Traffic flows (Google, Direct, Social)
│       ├── constants/               # UAs, screens, referrers, delays
│       └── utils/                   # Fingerprint, random helpers
│
└── docs/
    ├── README.md                    # This file
    ├── project-overview-pdr.md      # Features & requirements
    ├── system-architecture.md       # Technical architecture
    ├── code-standards.md            # Coding guidelines
    ├── codebase-summary.md          # Module inventory
    ├── implementation-guide.md      # Setup & deployment
    ├── frontend-integration.md      # Frontend integration spec
    └── SEO_Traffic_Simulation_PRD.md (original PRD)

seo-traffic-cms/                      # Frontend (Next.js 15)
├── src/
│   ├── app/                         # Next.js App Router
│   │   ├── (auth)/                  # Login & Register pages
│   │   ├── (dashboard)/             # Dashboard, Campaigns, Wallet
│   │   └── (admin)/                 # Admin section (tools, proxies, workers, wallets, users)
│   ├── components/                  # Reusable UI components
│   ├── lib/                         # Utilities (API client, auth, validation)
│   └── providers/                   # Context & TanStack Query setup
├── README.md                        # Frontend setup guide
└── package.json                     # Next.js, shadcn/ui, TanStack Query v5, React Hook Form, Zod
```

---

## Key Features (MVP)

### 1. Campaign Management
- Create campaigns with traffic type (GOOGLE_SEARCH, DIRECT, SOCIAL_REFER)
- Configure behavior (time on page, internal clicks, device type)
- Pre-pay pricing model (charge before queuing)
- Pause, resume, cancel with automatic refunds

### 2. Traffic Simulation
- **Google Search:** Keyword search → find domain → click
- **Direct Traffic:** Navigate directly to URL
- **Social Referral:** Set referrer (Facebook, X, TikTok, Reddit, etc.)

### 3. Anti-Detection
- Stealth plugin (hides headless Chrome)
- Random fingerprints (UA, screen, timezone per session)
- Proxy rotation (different IP per session)
- Random delays (human-like behavior)

### 4. Distributed Workers
- Independent NestJS microservices on separate VPS
- BullMQ queue (3-5 concurrent jobs per worker)
- Puppeteer + stealth plugin for automation
- Health monitoring via Redis heartbeat

### 5. Session Analytics
- Success/failure tracking
- Duration, device, IP, pages visited
- Google search position (if applicable)
- Referrer source (if applicable)

### 6. Wallet & Pricing
- Credit-based pre-payment system
- Dynamic pricing per traffic type
- Transaction audit log
- Automatic refunds for failed sessions

---

## Architecture Overview

```
User Request
    ↓
┌─────────────────────────────────┐
│ API Server (NestJS)             │
│ - Campaign CRUD                 │
│ - Wallet charge/refund          │
│ - BullMQ producer               │
│ - Result listener               │
└─────────────────────────────────┘
    ↓
   ┌─────────────┐
   │ BullMQ Queue│ (Redis)
   └─────────────┘
    ↓
┌──────────────────────────────────────┐
│ Workers (3-5 VPS instances)          │
│ - Puppeteer browser automation       │
│ - Stealth plugin + fingerprints      │
│ - Traffic flows (Google/Direct/Social)
│ - On-page behavior (scroll/click)    │
└──────────────────────────────────────┘
    ↓
Session Results
```

---

## Getting Started

### 1. Read the Overview (5 min)
→ **[project-overview-pdr.md](./project-overview-pdr.md)** - Understand what the system does

### 2. Understand the Architecture (10 min)
→ **[system-architecture.md](./system-architecture.md)** - How components interact

### 3. Setup Development Environment (30 min)
→ **[implementation-guide.md](./implementation-guide.md)** - Quick start guide

### 4. Learn Code Standards (15 min)
→ **[code-standards.md](./code-standards.md)** - Coding conventions

### 5. Explore Codebase (20 min)
→ **[codebase-summary.md](./codebase-summary.md)** - Module reference

---

## Core Concepts

### Pre-pay Model
Users are charged **before** jobs are queued. If sessions fail, credits are refunded.

```
User Request
  ↓
Calculate Cost = totalSessions × (basePrice + clicks × unitPrice)
  ↓
Check Wallet Balance
  ↓
Deduct from Wallet (Transaction record created)
  ↓
Create Campaign & Queue Jobs
  ↓
If Session Fails → Refund credit
```

### Traffic Types

| Type | Behavior | Cost Range |
|------|----------|-----------|
| **DIRECT** | Navigate directly to URL | 300-500 base |
| **GOOGLE_SEARCH** | Search keyword, find domain, click | 500+ base |
| **SOCIAL_REFER** | Set referrer, navigate | 400+ base |

Clicks add cost: basePrice + (clicks × unitPrice)

### Worker Concurrency
- **3-5 jobs per worker** (configurable)
- **150-200 MB RAM per job** (headless Chrome)
- **Recommended VPS:** 4 vCPU, 8 GB RAM

---

## Database Tables

**SEO Tables (New):**
- `seo_campaigns` - Campaign master
- `seo_sessions` - Session results
- `tools` - Tool registry
- `tool_pricing` - Pricing matrix
- `proxies` - Proxy pool
- `workers` - Worker registry

**Existing Tables (Reused):**
- `wallets`, `wallet_transactions` - Credit system
- 20+ CRM tables (orders, services, domains, users, etc.)

See **[system-architecture.md](./system-architecture.md)** for complete schema.

---

## API Endpoints (Summary)

### Campaign Management
```
POST   /api/seo-campaign/create           # Create campaign
GET    /api/seo-campaign                  # List campaigns
GET    /api/seo-campaign/:id              # Get campaign
PATCH  /api/seo-campaign/:id/pause        # Pause campaign
PATCH  /api/seo-campaign/:id/resume       # Resume campaign
DELETE /api/seo-campaign/:id/cancel       # Cancel campaign
```

### Session Results
```
GET    /api/seo-session/:id               # Get session
GET    /api/seo-campaign/:id/sessions     # List sessions
```

### Admin
```
POST   /api/admin/tool                    # Manage tools
POST   /api/admin/tool-pricing            # Manage pricing
POST   /api/admin/proxy                   # Manage proxies
GET    /api/admin/worker                  # View workers
```

See **[system-architecture.md](./system-architecture.md)** for full endpoint details.

---

## Deployment Options

### Docker (Recommended)
```bash
docker-compose up -d
```
See **[implementation-guide.md](./implementation-guide.md)** for docker-compose.yaml

### PM2
```bash
npm run build
pm2 start ecosystem.config.js
```

### Manual
```bash
npm install
npm run migration:run
npm run start
```

---

## Monitoring

### Worker Health
```bash
redis-cli get worker:worker-001:heartbeat
```

### Queue Status
```bash
redis-cli LLEN bull:SEO_QUEUE:
```

### Campaign Reconciliation
```bash
# Hourly cron checks for orphaned jobs
SELECT * FROM seo_campaigns WHERE status='RUNNING' AND updated_at < DATE_SUB(NOW(), INTERVAL 1 HOUR);
```

See **[implementation-guide.md](./implementation-guide.md)** for monitoring details.

---

## Troubleshooting

Common issues and solutions documented in **[implementation-guide.md](./implementation-guide.md)**:

1. **"Insufficient balance"** → Check wallet balance
2. **Jobs stuck in queue** → Check worker connectivity
3. **Campaign not progressing** → Check reconciliation cron
4. **Browser automation timeout** → Increase timeouts
5. **Proxy connection failures** → Test proxy manually

---

## Development Workflow

1. **Create feature branch**
   ```bash
   git checkout -b feature/campaign-improvements
   ```

2. **Code** following **[code-standards.md](./code-standards.md)**

3. **Test**
   ```bash
   npm run lint
   npm run test
   ```

4. **Commit** with meaningful message
   ```bash
   git commit -m "feat: add campaign scheduling"
   ```

5. **Push & Create PR**
   ```bash
   git push origin feature/campaign-improvements
   ```

---

## Version History

| Version | Date | Status | Key Changes |
|---------|------|--------|------------|
| 1.0 | 2026-02-20 | Planning | Initial MVP design |
| 2.0 | 2026-02-27 | Production | Backend MVP implemented, full documentation |
| 2.1 | 2026-03-01 | Production | Frontend MVP (Next.js 15) complete, integrated with backend |

---

## Roadmap

### Phase 1: Backend MVP ✅ COMPLETE (2026-02-27)
- Campaign CRUD, pricing, wallet
- BullMQ queue, worker microservice
- 3 traffic flows, anti-detection
- Monitoring & reconciliation

### Phase 1.5: Frontend MVP ✅ COMPLETE (2026-03-01)
- Next.js 15 App Router with TypeScript
- Authentication (login, register, JWT)
- Dashboard with wallet balance & active campaigns
- Campaign management (create, list, detail, pause/resume/cancel)
- Wallet page with transactions & withdrawal requests
- Admin section (campaigns, tools, pricing, proxies, workers, wallets, users)
- Real-time polling for active campaigns
- Dark mode support, responsive design, error boundaries

### Phase 2: Enhancement (Planned)
- Batch campaign creation
- Campaign templates
- Advanced analytics dashboard
- Custom traffic flow configuration
- Email notifications
- Webhook callbacks

### Phase 3: Scale (Future)
- Multi-region workers
- AI-based fingerprints
- Residential proxies
- Disaster recovery

See **[project-overview-pdr.md](./project-overview-pdr.md)** for detailed roadmap.

---

## Support & Questions

For questions about:
- **What to build** → Read [project-overview-pdr.md](./project-overview-pdr.md)
- **How to build it** → Read [system-architecture.md](./system-architecture.md) + [code-standards.md](./code-standards.md)
- **How to deploy it** → Read [implementation-guide.md](./implementation-guide.md)
- **How the code is organized** → Read [codebase-summary.md](./codebase-summary.md)

---

## Document Statistics

| Metric | Value |
|--------|-------|
| **Total Documents** | 6 |
| **Total Lines** | 3,200+ |
| **Code Examples** | 30+ |
| **API Endpoints Documented** | 30+ |
| **Database Tables Documented** | 12+ |
| **Modules Documented** | 26 |
| **Diagrams/Flows** | 8+ |

---

## Last Updated

**Date:** 2026-03-01 13:24 UTC
**By:** docs-manager agent
**Status:** ✅ Complete and verified (Backend + Frontend MVP)

All documentation aligns with the implemented MVP SEO Traffic Simulation system (Backend NestJS + Frontend Next.js 15).
