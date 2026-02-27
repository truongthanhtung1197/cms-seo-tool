# Phase 3: SEO API Modules (Campaign, Session, Queue, Credit)

## Context Links
- [PRD v2.1 Sections 2-4, 8](../../docs/SEO_Traffic_Simulation_PRD.md)
- [Phase 2: Shared Modules](./phase-02-shared-modules.md)
- [Brainstorm: Worker Engine](../reports/brainstorm-260227-0001-worker-engine-details.md) — credit flow
- [plan.md](./plan.md)

## Overview
- **Priority:** P1
- **Status:** completed
- **Progress:** 100%
- **Effort:** 8h
- **Completed:** 2026-02-27
- **Description:** Build seo-campaign, seo-session, seo-queue modules. Core business logic: campaign CRUD, cost calculation, wallet pre-pay/refund, BullMQ job dispatch, QueueEvents listener for result processing.

## Key Insights
- Credit flow: pre-pay full cost on campaign create, refund per failed session
- Wallet integration: extend `WalletService` pattern — pessimistic lock, `executeInTransaction`
- Campaign create is a single transaction: check balance → deduct → create campaign → create N session records → push N jobs
- QueueEvents listener (API side) handles completed/failed jobs — updates session + campaign counters
- Campaign statuses: PENDING → RUNNING → COMPLETED (also PAUSED, CANCELLED)
- Session statuses: QUEUED → RUNNING → COMPLETED | FAILED
- `@nestjs/bull` (existing) uses Bull v4 (not BullMQ). Need `bullmq` package for QueueEvents. See Phase 4 for details.

## Requirements

### Functional
- **seo-campaign:** Create (with cost calc + wallet deduct + job dispatch), list (paginated, filterable), get detail, pause, resume, cancel (refund remaining)
- **seo-session:** Get sessions by campaign (paginated), update from QueueEvents result
- **seo-queue:** BullMQ producer — push jobs with session config data
- **Credit:** Pre-pay on create, refund on session fail, idempotent via reference_id

### Non-functional
- Campaign create must be atomic (single DB transaction + queue push)
- Pessimistic wallet lock to prevent race conditions
- Cost formula: `total = sessions * (base_price + internal_clicks * unit_price)`

## Architecture

```
src/seo-campaign/
  ├── entities/seo-campaign.entity.ts
  ├── dto/create-seo-campaign.dto.ts
  ├── dto/get-seo-campaigns.dto.ts
  ├── seo-campaign.controller.ts
  ├── seo-campaign.service.ts
  └── seo-campaign.module.ts

src/seo-session/
  ├── entities/seo-session.entity.ts
  ├── dto/get-seo-sessions.dto.ts
  ├── seo-session.service.ts
  └── seo-session.module.ts

src/seo-queue/
  ├── seo-queue.service.ts          (producer: push jobs)
  ├── seo-queue-events.service.ts   (listener: handle completed/failed)
  └── seo-queue.module.ts
```

## Related Code Files

### Files to Create
- All files listed in Architecture above (~12 files)
- `src/shared/constants/seo.constant.ts` — SEO-specific enums

### Files to Modify
- `src/app.module.ts` — import SeoCampaignModule, SeoSessionModule, SeoQueueModule
- `src/wallet/wallet.service.ts` — add `chargeForCampaign()` and `refundSession()` methods
- `src/wallet/wallet.module.ts` — ensure WalletService is exported (already is)

### Files to Reference
- `src/wallet/wallet.service.ts` — creditFromOrder pattern (pessimistic lock + idempotency)
- `src/shared/services/abstract-transaction.service.ts` — executeInTransaction
- `src/shared/constants/wallet.constant.ts` — transaction types (extended in Phase 2)

## Implementation Steps

### 1. Create SEO Constants

```typescript
// src/shared/constants/seo.constant.ts
export enum SEO_TRAFFIC_TYPE {
  DIRECT = 'DIRECT',
  SOCIAL_REFER = 'SOCIAL_REFER',
  GOOGLE_SEARCH = 'GOOGLE_SEARCH',
}

export enum SEO_DEVICE_TYPE {
  DESKTOP = 'DESKTOP',
  MOBILE = 'MOBILE',
}

export enum SEO_CAMPAIGN_STATUS {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  PAUSED = 'PAUSED',
  CANCELLED = 'CANCELLED',
}

export enum SEO_SESSION_STATUS {
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}
```

### 2. SeoCampaign Entity

```typescript
// src/seo-campaign/entities/seo-campaign.entity.ts
@Entity('seo_campaigns')
export class SeoCampaign extends BaseEntity {
  @Column({ name: 'user_id', type: 'bigint' }) userId: number;
  @Column({ name: 'tool_id', type: 'bigint' }) toolId: number;
  @Column({ name: 'keyword', type: 'varchar', length: 500, nullable: true }) keyword: string | null;
  @Column({ name: 'domain', type: 'varchar', length: 500 }) domain: string;
  @Column({ name: 'traffic_type', type: 'varchar', length: 20 }) trafficType: string;
  @Column({ name: 'referrer_source', type: 'varchar', length: 100, nullable: true }) referrerSource: string | null;
  @Column({ name: 'total_sessions', type: 'int' }) totalSessions: number;
  @Column({ name: 'internal_clicks', type: 'int', default: 0 }) internalClicks: number;
  @Column({ name: 'time_on_landing', type: 'int', default: 10 }) timeOnLanding: number;
  @Column({ name: 'time_on_subpage', type: 'int', default: 10 }) timeOnSubpage: number;
  @Column({ name: 'device_type', type: 'varchar', length: 10, default: 'DESKTOP' }) deviceType: string;
  @Column({ name: 'status', type: 'varchar', length: 20, default: 'PENDING' }) status: string;
  @Column({ name: 'total_cost', type: 'decimal', precision: 18, scale: 2, default: 0 })
  @Type(() => Number) totalCost: number;
  @Column({ name: 'completed_sessions', type: 'int', default: 0 }) completedSessions: number;
  @Column({ name: 'failed_sessions', type: 'int', default: 0 }) failedSessions: number;

  // Relations
  @ManyToOne(() => User) @JoinColumn({ name: 'user_id' }) user: User;
  @ManyToOne(() => Tool) @JoinColumn({ name: 'tool_id' }) tool: Tool;
  @OneToMany(() => SeoSession, (s) => s.campaign) sessions: SeoSession[];
}
```

### 3. SeoSession Entity

```typescript
// src/seo-session/entities/seo-session.entity.ts
@Entity('seo_sessions')
export class SeoSession extends BaseEntity {
  @Column({ name: 'campaign_id', type: 'bigint' }) campaignId: number;
  @Column({ name: 'worker_id', type: 'bigint', nullable: true }) workerId: number | null;
  @Column({ name: 'proxy_id', type: 'bigint', nullable: true }) proxyId: number | null;
  @Column({ name: 'status', type: 'varchar', length: 20, default: 'QUEUED' }) status: string;
  @Column({ name: 'start_time', type: 'datetime', nullable: true }) startTime: Date | null;
  @Column({ name: 'end_time', type: 'datetime', nullable: true }) endTime: Date | null;
  @Column({ name: 'total_duration', type: 'int', nullable: true }) totalDuration: number | null;
  @Column({ name: 'device_ua', type: 'varchar', length: 500, nullable: true }) deviceUa: string | null;
  @Column({ name: 'browser_version', type: 'varchar', length: 50, nullable: true }) browserVersion: string | null;
  @Column({ name: 'ip_used', type: 'varchar', length: 45, nullable: true }) ipUsed: string | null;
  @Column({ name: 'google_page_found', type: 'int', nullable: true }) googlePageFound: number | null;
  @Column({ name: 'google_position_found', type: 'int', nullable: true }) googlePositionFound: number | null;
  @Column({ name: 'fallback_to_direct', type: 'tinyint', default: 0 }) fallbackToDirect: boolean;
  @Column({ name: 'referrer_used', type: 'varchar', length: 255, nullable: true }) referrerUsed: string | null;
  @Column({ name: 'pages_visited', type: 'int', default: 0 }) pagesVisited: number;
  @Column({ name: 'error_message', type: 'text', nullable: true }) errorMessage: string | null;
  @Column({ name: 'cost', type: 'decimal', precision: 18, scale: 2, default: 0 })
  @Type(() => Number) cost: number;

  // Relations
  @ManyToOne(() => SeoCampaign, (c) => c.sessions) @JoinColumn({ name: 'campaign_id' }) campaign: SeoCampaign;
}
```

### 4. Create Campaign DTO

```typescript
// src/seo-campaign/dto/create-seo-campaign.dto.ts
export class CreateSeoCampaignDto {
  @IsString() keyword?: string;           // required for GOOGLE_SEARCH
  @IsString() domain: string;
  @IsEnum(SEO_TRAFFIC_TYPE) trafficType: string;
  @IsOptional() @IsString() referrerSource?: string;  // SOCIAL_REFER only
  @IsInt() @Min(1) totalSessions: number;
  @IsInt() @Min(0) internalClicks: number;
  @IsInt() @Min(3) timeOnLanding: number;
  @IsInt() @Min(3) timeOnSubpage: number;
  @IsEnum(SEO_DEVICE_TYPE) @IsOptional() deviceType?: string;
}
```

### 5. SeoCampaignService — Campaign Creation (critical path)

```typescript
// Pseudo-code for createCampaign
async createCampaign(userId: number, dto: CreateSeoCampaignDto): Promise<SeoCampaign> {
  // 1. Validate: GOOGLE_SEARCH requires keyword
  if (dto.trafficType === 'GOOGLE_SEARCH' && !dto.keyword) throw BadRequest;

  // 2. Get tool by slug 'seo-traffic'
  const tool = await toolRepo.findOne({ where: { slug: 'seo-traffic', isActive: true } });

  // 3. Get pricing for traffic_type variant
  const pricing = await pricingRepo.findOne({
    where: { toolId: tool.id, variant: dto.trafficType, isActive: true }
  });

  // 4. Calculate cost
  const costPerSession = Number(pricing.basePrice) + (dto.internalClicks * Number(pricing.unitPrice));
  const totalCost = dto.totalSessions * costPerSession;

  // 5. Execute in transaction
  return this.executeInTransaction(async (qr, manager) => {
    // 5a. Pessimistic lock wallet + check balance
    const wallet = await manager.findOne(Wallet, {
      where: { userId }, lock: { mode: 'pessimistic_write' }
    });
    if (Number(wallet.balance) < totalCost) throw BadRequest('Insufficient balance');

    // 5b. Deduct wallet (pre-pay)
    const balanceBefore = Number(wallet.balance);
    wallet.balance = balanceBefore - totalCost;
    await manager.save(wallet);

    // 5c. Create wallet transaction
    const txn = manager.create(WalletTransaction, {
      walletId: wallet.id,
      type: WALLET_TRANSACTION_TYPE.CAMPAIGN_CHARGE,
      amount: totalCost,
      balanceBefore,
      balanceAfter: wallet.balance,
      referenceType: WALLET_REFERENCE_TYPE.SEO_CAMPAIGN,
      referenceId: 0, // updated after campaign save
      description: `SEO campaign charge: ${dto.trafficType}`,
    });

    // 5d. Create campaign
    const campaign = manager.create(SeoCampaign, {
      userId, toolId: tool.id, ...dto,
      totalCost, status: SEO_CAMPAIGN_STATUS.RUNNING,
    });
    const saved = await manager.save(campaign);

    // 5e. Update txn referenceId
    txn.referenceId = saved.id;
    await manager.save(txn);

    // 5f. Create N session records (QUEUED)
    const sessions: SeoSession[] = [];
    for (let i = 0; i < dto.totalSessions; i++) {
      sessions.push(manager.create(SeoSession, {
        campaignId: saved.id,
        status: SEO_SESSION_STATUS.QUEUED,
        cost: costPerSession,
      }));
    }
    const savedSessions = await manager.save(sessions);

    // 5g. Push N jobs to BullMQ queue (outside transaction is OK — if queue push fails, transaction already committed)
    // Actually: push inside try, if fails → campaign stays RUNNING but sessions are QUEUED
    // Better: push after commit, handle partial failures in Phase 6

    return saved;
  });

  // 6. After transaction commits, push jobs to queue
  // seoQueueService.pushJobs(campaign, sessions);
}
```

### 6. Queue Job Push (after campaign creation)

```typescript
// src/seo-queue/seo-queue.service.ts
async pushCampaignJobs(campaign: SeoCampaign, sessions: SeoSession[]): Promise<void> {
  const jobs = sessions.map(session => ({
    name: 'seo-session',
    data: {
      sessionId: session.id,
      campaignId: campaign.id,
      keyword: campaign.keyword,
      domain: campaign.domain,
      trafficType: campaign.trafficType,
      referrerSource: campaign.referrerSource,
      internalClicks: campaign.internalClicks,
      timeOnLanding: campaign.timeOnLanding,
      timeOnSubpage: campaign.timeOnSubpage,
      deviceType: campaign.deviceType,
    },
    opts: {
      attempts: 3,
      backoff: { type: 'fixed', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  }));

  await this.queue.addBulk(jobs);
}
```

### 7. Wallet Integration — Add Methods to WalletService

```typescript
// Add to src/wallet/wallet.service.ts

async chargeForCampaign(
  userId: number, campaignId: number, amount: number, manager: EntityManager
): Promise<WalletTransaction> {
  // Same pattern as creditFromOrder but deduction
  // Pessimistic lock → check balance → deduct → create CAMPAIGN_CHARGE txn
}

async refundSession(
  userId: number, sessionId: number, amount: number, manager: EntityManager
): Promise<WalletTransaction> {
  // Idempotency check → pessimistic lock → credit back → create CAMPAIGN_REFUND txn
}
```

### 8. Campaign Pause/Resume/Cancel

- **Pause:** Set status=PAUSED. Remove pending jobs from queue (by job IDs stored in sessions or by campaign tag).
- **Resume:** Set status=RUNNING. Re-push QUEUED sessions to queue.
- **Cancel:** Set status=CANCELLED. Remove pending jobs. Refund cost of all QUEUED sessions. Mark QUEUED sessions as FAILED.

### 9. QueueEvents Listener (API side)

```typescript
// src/seo-queue/seo-queue-events.service.ts
// On job completed: parse returnvalue → update session → increment campaign.completed_sessions
// On job failed (after all retries): update session → increment campaign.failed_sessions → refund
// On all sessions done (completed + failed = total): set campaign COMPLETED
```

Details in Phase 4.

### 10. List/Detail Endpoints

- `GET /seo/campaigns` — paginated, filter by userId (admin sees all, user sees own), status, trafficType
- `GET /seo/campaigns/:id` — campaign detail + sessions summary (counts by status)
- `GET /seo/campaigns/:id/sessions` — paginated session list for campaign

## Todo List
- [x] Create `src/shared/constants/seo.constant.ts` with enums
- [x] Create SeoCampaign entity
- [x] Create SeoSession entity
- [x] Create CreateSeoCampaignDto with validation
- [x] Create GetSeoCampaignsDto (pagination + filters)
- [x] Create GetSeoSessionsDto (pagination + filters)
- [x] Implement SeoCampaignService.createCampaign (transaction + wallet)
- [x] Implement campaign list/detail/pause/resume/cancel
- [x] Add chargeForCampaign + refundSession to WalletService
- [x] Create SeoQueueService (producer — push jobs)
- [x] Create SeoQueueEventsService (listener — handle results)
- [x] Create SeoSessionService (update from queue results)
- [x] Register modules in app.module.ts
- [x] Test campaign creation flow end-to-end

## Success Criteria
- Campaign creation: calculates cost, deducts wallet, creates sessions, pushes jobs — all atomic
- Campaign cancel: refunds QUEUED sessions, marks CANCELLED
- List endpoints paginated + filterable
- Wallet transactions auditable (CAMPAIGN_CHARGE / CAMPAIGN_REFUND)
- QueueEvents processes completed/failed jobs correctly

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| Queue push fails after DB commit | Push after commit; if fails, sessions stay QUEUED — admin can retry or system cron re-pushes |
| Race condition on wallet | Pessimistic lock (same as existing withdrawal pattern) |
| Large campaign (1000+ sessions) | Batch insert sessions (TypeORM save array), batch addBulk for queue |
| Decimal precision loss | Use Number() wrapper consistently, decimal(18,2) in DB |

## Security Considerations
- Campaign creation requires authenticated user (JWT)
- Users can only see/manage their own campaigns
- Admin (SUPER_ADMIN) can see all campaigns
- Wallet operations use pessimistic locking — no double-spend
- Cost calculation server-side only — client cannot set cost

## Next Steps
- Phase 4: BullMQ queue integration details (producer config, QueueEvents wiring, job data schema)
