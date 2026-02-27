---
title: "MVP SEO Traffic Simulation System"
description: "Full-stack SEO traffic simulation: API modules, BullMQ queue, worker microservice, credit system, admin APIs"
status: completed
priority: P1
effort: 32h
branch: main
tags: [seo, bullmq, puppeteer, nestjs, worker, microservice]
created: 2026-02-27
completed: 2026-02-27
---

# MVP SEO Traffic Simulation System

## References
- [PRD v2.1](../../docs/SEO_Traffic_Simulation_PRD.md)
- [Brainstorm: PRD Review](../reports/brainstorm-260226-2149-seo-traffic-simulation-prd-review.md)
- [Brainstorm: Worker Engine](../reports/brainstorm-260227-0001-worker-engine-details.md)

## Architecture
API Server (NestJS, existing codebase) + Worker Microservice (separate NestJS app) + BullMQ (Redis) + MySQL (TypeORM). Workers on separate VPS via WireGuard VPN, connect only to Redis.

## Phases

| # | Phase | Effort | Status | Progress | File |
|---|-------|--------|--------|----------|------|
| 1 | Database Migrations | 3h | completed | 100% | [phase-01](./phase-01-database-migrations.md) |
| 2 | Shared Modules (tool, pricing, proxy, worker) | 5h | completed | 100% | [phase-02](./phase-02-shared-modules.md) |
| 3 | SEO API Modules (campaign, session, queue, credit) | 8h | completed | 100% | [phase-03](./phase-03-seo-api-modules.md) |
| 4 | BullMQ Queue Integration | 4h | completed | 100% | [phase-04](./phase-04-bullmq-queue-integration.md) |
| 5 | Worker Microservice | 6h | completed | 100% | [phase-05](./phase-05-worker-microservice.md) |
| 6 | Monitoring & Admin | 3h | completed | 100% | [phase-06](./phase-06-monitoring-admin.md) |
| 7 | Mobile Device Support & Testing | 3h | completed | 100% | [phase-07](./phase-07-mobile-device-testing.md) |

## Key Dependencies
- Phase 1 must complete before Phase 2-3
- Phase 2 must complete before Phase 3
- Phase 3 + 4 can be developed in parallel
- Phase 5 depends on Phase 4 (queue contract)
- Phase 6-7 can start after Phase 5

## Key Constraints
- MySQL + TypeORM (existing), NOT PostgreSQL
- **Migrate `@nestjs/bull` → `@nestjs/bullmq`** (validated decision — covers both import-queue and seo-traffic)
- Workers connect via WireGuard VPN to Redis only, NOT MySQL
- Extend existing wallet system (pessimistic lock + AbstractTransactionService)
- Use BaseEntity pattern (id, createdAt, updatedAt, deletedAt), varchar for enums
- Proxy included in job data (API picks at dispatch time)
- No FK constraints in DB (app-level enforcement via TypeORM)
- Worker heartbeat key uses DB id: `worker:{db_id}:heartbeat`

## Validation Log

### Session 1 — 2026-02-27
**Trigger:** Initial plan validation before implementation
**Questions asked:** 4

#### Questions & Answers

1. **[Architecture]** Queue package: Giữ @nestjs/bull + thêm bullmq? Hay migrate toàn bộ?
   - Options: A: Coexist | B: Migrate sang @nestjs/bullmq | C: Dùng @nestjs/bull cho cả 2
   - **Answer:** B: Migrate sang @nestjs/bullmq
   - **Rationale:** Code sạch hơn, 1 package duy nhất. Cần sửa import-queue nhưng đáng tradeoff.

2. **[Architecture]** Proxy cho Worker: API chọn sẵn nhét vào job? Hay worker tự lấy?
   - Options: A: Trong job data | B: Redis proxy cache | C: Worker gọi HTTP
   - **Answer:** A: Trong job data
   - **Rationale:** Worker đơn giản nhất, không cần biết DB hay Redis proxy list.

3. **[Architecture]** Database FK constraint trong CREATE TABLE?
   - Options: A: Không FK | B: Có FK constraint
   - **Answer:** A: Không FK
   - **Rationale:** Theo pattern codebase hiện tại. Migration đơn giản, tránh cascade issues.

4. **[Infrastructure]** Worker heartbeat dùng ID gì làm Redis key?
   - Options: A: DB id | B: Custom slug | C: VPS IP
   - **Answer:** A: DB id
   - **Rationale:** 1:1 mapping với bảng workers. Admin set WORKER_ID env = DB primary key.

#### Confirmed Decisions
- Queue: Migrate toàn bộ sang `@nestjs/bullmq` — Phase 4 scope tăng (phải migrate import-queue)
- Proxy: API pick proxy → nhét vào job data → Worker extract từ job.data.proxy
- FK: Không dùng FK constraint trong DB, chỉ TypeORM relations
- Heartbeat: `worker:{db_id}:heartbeat`, WORKER_ID env = DB id

#### Action Items
- [ ] Phase 4: Change from "raw bullmq coexist" to "migrate @nestjs/bull → @nestjs/bullmq for entire app"
- [ ] Phase 4: Add step to migrate existing import-queue from @nestjs/bull to @nestjs/bullmq
- [ ] Phase 5+6: Align heartbeat key to use DB id consistently

#### Impact on Phases
- Phase 4: Major change — migrate entire app from @nestjs/bull to @nestjs/bullmq instead of coexist
- Phase 5: Minor — heartbeat key confirmed as worker:{db_id}:heartbeat
- Phase 6: Minor — cron uses worker.id to check Redis key (already aligned)
