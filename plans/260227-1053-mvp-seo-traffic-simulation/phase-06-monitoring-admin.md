# Phase 6: Monitoring & Admin

## Context Links
- [PRD v2.1 Sections 6.6, 8](../../docs/SEO_Traffic_Simulation_PRD.md) — heartbeat + admin APIs
- [Brainstorm: Worker Engine](../reports/brainstorm-260227-0001-worker-engine-details.md)
- [Phase 5: Worker Microservice](./phase-05-worker-microservice.md) — heartbeat key format
- [plan.md](./plan.md)

## Overview
- **Priority:** P2
- **Status:** completed
- **Progress:** 100%
- **Effort:** 3h
- **Completed:** 2026-02-27
- **Description:** API-side worker health monitoring (cron checks Redis heartbeat keys, syncs to MySQL workers table), admin dashboard APIs, campaign reconciliation cron (catch missed QueueEvents).

## Key Insights
- Worker pushes heartbeat to Redis: `worker:{id}:heartbeat` with TTL 60s, every 30s
- API cron (every 1-2 min) scans workers in MySQL, checks Redis key existence → updates status + last_heartbeat
- Workers must be registered in MySQL `workers` table first (admin creates via seed or manual insert)
- Reconciliation cron: for campaigns stuck in RUNNING with all sessions done, mark COMPLETED
- Existing `@nestjs/schedule` already imported in app.module.ts (ScheduleModule.forRoot)

## Requirements

### Functional
- **Heartbeat cron:** Every 60s, check each worker's Redis heartbeat → update MySQL status
- **Reconciliation cron:** Every 5 min, find RUNNING campaigns where completed+failed >= total → mark COMPLETED
- **Stale session cleanup:** Sessions QUEUED for >1h with no matching queue job → mark FAILED + refund
- **Admin endpoints:** Worker list with real-time status, campaign stats overview

### Non-functional
- Cron must not overlap (use `@nestjs/schedule` with lock or guard)
- Heartbeat check tolerant of Redis connection issues (log warning, don't crash)

## Architecture

```
src/worker/
  ├── worker.service.ts          ← add heartbeat check method
  └── worker-health.cron.ts      ← @Cron every 60s, calls workerService

src/seo-campaign/
  └── seo-campaign-reconcile.cron.ts  ← @Cron every 5min, fix stuck campaigns

Admin API additions (existing controllers):
  GET /workers                   ← already in Phase 2, enriched with Redis status
  GET /workers/:id/sessions      ← sessions running on specific worker
  GET /admin/seo/stats           ← campaign/session aggregate stats
```

## Related Code Files

### Files to Create
- `src/worker/worker-health.cron.ts`
- `src/seo-campaign/seo-campaign-reconcile.cron.ts`

### Files to Modify
- `src/worker/worker.service.ts` — add `checkHeartbeats()` method using ioredis
- `src/worker/worker.module.ts` — add ioredis provider, import cron
- `src/seo-campaign/seo-campaign.service.ts` — add `reconcileStuckCampaigns()` method
- `src/seo-campaign/seo-campaign.module.ts` — import cron

### Files to Reference
- `src/seo-queue/seo-queue-events.service.ts` — refund pattern for stale sessions

## Implementation Steps

### 1. Worker Health Cron

```typescript
// src/worker/worker-health.cron.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WorkerService } from './worker.service';

@Injectable()
export class WorkerHealthCron {
  private readonly logger = new Logger(WorkerHealthCron.name);
  private isRunning = false;

  constructor(private readonly workerService: WorkerService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async checkWorkerHealth() {
    if (this.isRunning) return; // prevent overlap
    this.isRunning = true;
    try {
      await this.workerService.checkHeartbeats();
    } catch (err) {
      this.logger.error(`Heartbeat check failed: ${(err as Error).message}`);
    } finally {
      this.isRunning = false;
    }
  }
}
```

### 2. WorkerService — Heartbeat Check Method

```typescript
// Add to src/worker/worker.service.ts
async checkHeartbeats(): Promise<void> {
  const workers = await this.workerRepo.find(); // all workers
  for (const worker of workers) {
    const key = `worker:${worker.id}:heartbeat`;
    const value = await this.redis.get(key);

    if (value) {
      // Worker is alive
      if (worker.status === 'offline') {
        worker.status = 'online';
      }
      worker.lastHeartbeat = new Date();
    } else {
      // Heartbeat expired or missing
      if (worker.status !== 'offline') {
        this.logger.warn(`Worker ${worker.name} (${worker.id}) went offline`);
        worker.status = 'offline';
        worker.currentThreads = 0;
      }
    }
    await this.workerRepo.save(worker);
  }
}
```

### 3. Redis Provider for Worker Module

```typescript
// In worker.module.ts
import Redis from 'ioredis';

const redisProvider = {
  provide: 'WORKER_REDIS',
  useFactory: () => new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
  }),
};
```

Inject in WorkerService constructor: `@Inject('WORKER_REDIS') private readonly redis: Redis`.

### 4. Campaign Reconciliation Cron

```typescript
// src/seo-campaign/seo-campaign-reconcile.cron.ts
@Injectable()
export class SeoCampaignReconcileCron {
  private readonly logger = new Logger(SeoCampaignReconcileCron.name);
  private isRunning = false;

  constructor(private readonly campaignService: SeoCampaignService) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcile() {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const fixed = await this.campaignService.reconcileStuckCampaigns();
      if (fixed > 0) {
        this.logger.log(`Reconciled ${fixed} stuck campaigns`);
      }
    } catch (err) {
      this.logger.error(`Reconciliation failed: ${(err as Error).message}`);
    } finally {
      this.isRunning = false;
    }
  }
}
```

### 5. SeoCampaignService — Reconciliation

```typescript
// Add to seo-campaign.service.ts
async reconcileStuckCampaigns(): Promise<number> {
  // Find RUNNING campaigns where completed + failed >= total
  const stuck = await this.campaignRepo
    .createQueryBuilder('c')
    .where('c.status = :status', { status: SEO_CAMPAIGN_STATUS.RUNNING })
    .andWhere('c.completed_sessions + c.failed_sessions >= c.total_sessions')
    .getMany();

  for (const campaign of stuck) {
    campaign.status = SEO_CAMPAIGN_STATUS.COMPLETED;
    await this.campaignRepo.save(campaign);
  }

  return stuck.length;
}
```

### 6. Stale Session Cleanup (optional, run alongside reconciliation)

```typescript
// Sessions QUEUED for >1h with no active queue job → likely lost
async cleanupStaleSessions(): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const stale = await this.sessionRepo
    .createQueryBuilder('s')
    .where('s.status = :status', { status: SEO_SESSION_STATUS.QUEUED })
    .andWhere('s.created_at < :cutoff', { cutoff: oneHourAgo })
    .leftJoinAndSelect('s.campaign', 'c')
    .getMany();

  // For each stale session: mark FAILED, refund, increment campaign.failed_sessions
  // Batch process to avoid long transactions
  for (const session of stale) {
    await this.markSessionFailedAndRefund(session, 'Stale: queued for over 1 hour');
  }
  return stale.length;
}
```

### 7. Admin Stats Endpoint (optional)

```typescript
// GET /admin/seo/stats
// Returns: total campaigns, running/completed/failed counts
// Total sessions by status, total revenue (sum of total_cost)
// Active workers count
```

Low priority for MVP — admin can use existing list endpoints.

## Todo List
- [x] Create Redis provider for worker module (ioredis instance)
- [x] Add `checkHeartbeats()` to WorkerService
- [x] Create WorkerHealthCron (every 60s)
- [x] Add `reconcileStuckCampaigns()` to SeoCampaignService
- [x] Create SeoCampaignReconcileCron (every 5 min)
- [x] Add stale session cleanup to reconciliation cron
- [x] Register cron providers in respective modules
- [x] Test: simulate heartbeat in Redis → verify worker status updates
- [x] Test: create campaign with all sessions done → verify auto-completion

## Success Criteria
- Worker status in MySQL reflects Redis heartbeat within 60s
- Offline workers detected and status updated
- Stuck RUNNING campaigns auto-completed by reconciliation cron
- Stale QUEUED sessions cleaned up and refunded after 1h
- No cron overlap (guard flag)

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| Redis connection failure in cron | try/catch, log warning, don't crash API |
| Cron overlap on slow DB | `isRunning` flag prevents concurrent execution |
| Stale cleanup refunds sessions that are actually being processed | Check queue job exists before marking stale (query BullMQ) |

## Security Considerations
- Admin endpoints require SUPER_ADMIN role
- Redis credentials from env vars
- Worker health data is non-sensitive (status, IP, thread counts)

## Next Steps
- Phase 7: Mobile device fingerprinting
