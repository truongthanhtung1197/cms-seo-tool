# Brainstorm Report: SEO Traffic Simulation PRD Review

> **Date:** 2026-02-26
> **Status:** Agreed - Ready for PRD Update

---

## Problem Statement

Build SEO traffic simulation system on existing NestJS CRM codebase. Original PRD assumed standalone architecture. Need to adapt PRD to fit existing tech stack and operational model.

## Key Decisions

| Topic | Original PRD | Agreed Decision | Rationale |
|---|---|---|---|
| Database | PostgreSQL/MongoDB | **MySQL** (keep existing) | Avoid migration complexity, TypeORM already configured |
| Architecture | Standalone system | **Integrate into current NestJS** | Reuse auth, user, wallet modules |
| Worker ownership | Customer-managed VPS | **Self-managed VPS** (admin controls all) | Simpler ops, no license system needed |
| Worker-API comm | License Key + API | **BullMQ + Redis via WireGuard VPN** | Direct queue consumption, no HTTP overhead |
| License Key | Required | **Removed** - use API token/key | Self-managed VPS don't need license |
| Frontend | Next.js CMS Dashboard | **Deferred** - Swagger API for MVP | Focus backend + worker first |
| MVP traffic types | All 3 types | **Google Search only** | Most complex, others are trivial after |
| Browser engine | Puppeteer + Stealth | **Puppeteer + Stealth** (keep) | Proven ecosystem for SEO tools |
| Task model | 1 task = 1 session | **1 campaign = N sessions** | User creates campaign, system spawns jobs |
| Task execution | Schedule support | **Run immediately** for MVP | Scheduling adds complexity, defer |
| Credit timing | Post-pay (on completion) | **Pre-pay + Refund on fail** | Safe, no negative balance risk |
| Credit storage | New system | **Existing wallet module** | DRY - reuse existing infrastructure |
| Fail policy | Mixed | **Retry 1-2x, then refund credit** | Fair billing, maximize success rate |
| Worker app | Script on VPS | **NestJS microservice** | Consistent stack, share entities/types |
| Proxy management | External provider | **Admin-managed proxy list in DB** | Admin imports proxies, worker fetches from API |

## Architecture (Revised)

```
┌─────────────────────────────────────────────────┐
│  VPS-Main (API Server)                          │
│  ┌───────────────────────────────────────────┐  │
│  │  NestJS API Server                        │  │
│  │  - Campaign CRUD                          │  │
│  │  - Credit/Wallet management               │  │
│  │  - Proxy management                       │  │
│  │  - Session reporting                      │  │
│  │  - Worker health monitoring               │  │
│  └───────────────┬───────────────────────────┘  │
│                   │                              │
│  ┌────────────────▼──────────────────────────┐  │
│  │  MySQL + Redis (BullMQ)                   │  │
│  └────────────────┬──────────────────────────┘  │
└───────────────────┼──────────────────────────────┘
                    │ WireGuard VPN
        ┌───────────┼───────────┐
        ▼           ▼           ▼
┌──────────┐ ┌──────────┐ ┌──────────┐
│ Worker 1 │ │ Worker 2 │ │ Worker N │
│ (VPS-A)  │ │ (VPS-B)  │ │ (VPS-C)  │
│ NestJS   │ │ NestJS   │ │ NestJS   │
│ Puppeteer│ │ Puppeteer│ │ Puppeteer│
└──────────┘ └──────────┘ └──────────┘
```

## Credit System Flow

```
1. User creates campaign: keyword="abc", sessions=50, internal_clicks=3
2. Calculate: cost_per_session = base_price + (3 × click_price)
3. Total = 50 × cost_per_session
4. Deduct total from wallet (pre-pay)
5. Push 50 jobs to BullMQ
6. Per session completion:
   - Success → keep deducted credit
   - Fail (after retries) → refund session cost to wallet
7. Campaign ends: user paid only for successful sessions
```

Admin-configurable settings:
- `seo_base_session_price`: credit per session (e.g., 500)
- `seo_internal_click_price`: credit per internal click (e.g., 100)

## Proposed Database Tables

1. **seo_campaigns** - campaign config (keyword, domain, sessions count, behavior settings, status, cost)
2. **seo_sessions** - individual execution results per campaign (status, timing, IP, google position, pages visited)
3. **seo_workers** - worker registration & health (api_token, VPS IP, max_threads, heartbeat)
4. **seo_proxies** - admin-managed proxy list (host, port, auth, country, status)
5. **seo_settings** - pricing config (key-value pairs for base_price, click_price)

## Proposed NestJS Modules

1. `seo-campaign` - Campaign CRUD, cost calculation, queue dispatch
2. `seo-session` - Session result tracking, reporting
3. `seo-worker` - Worker registration, health check, monitoring
4. `seo-proxy` - Proxy CRUD, rotation logic
5. `seo-settings` - Admin pricing config
6. `seo-queue` - BullMQ producer (API side)

Worker app (separate NestJS microservice):
- BullMQ consumer
- Puppeteer + Stealth browser automation
- Google Search flow implementation
- On-page behavior simulation (scroll, click, wait)
- Session result reporting back to Redis

## MVP Scope (Phase 1)

**In scope:**
- Google Search traffic only
- Campaign CRUD API (Swagger)
- BullMQ task distribution
- Worker NestJS microservice with Puppeteer + Stealth
- Pre-pay credit system using existing wallet
- Admin proxy management
- Session result logging
- Worker health monitoring

**Out of scope (Phase 2+):**
- Direct Traffic, Social Referral
- CMS Dashboard (Next.js frontend)
- Task scheduling/cron
- Advanced analytics/reporting UI
- Multi-language support

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Google CAPTCHA detection | Stealth plugin + residential proxy rotation + random delays |
| VPN setup complexity | WireGuard is simple, script-able setup |
| Worker crash mid-session | BullMQ has built-in stalled job detection + retry |
| Proxy quality varies | Admin manages list, system tracks fail_count per proxy |
| High RAM usage (Puppeteer) | Limit concurrent threads per VPS (3-5), monitor via heartbeat |

## Next Steps

1. Update PRD with agreed decisions
2. Create implementation plan (phases)
3. Setup database migrations for new tables
4. Implement API modules
5. Build Worker microservice
6. Setup WireGuard VPN between VPS
7. Integration testing
