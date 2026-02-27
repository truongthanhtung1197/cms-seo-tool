# Phase 4: BullMQ Queue Integration

## Context Links
- [PRD v2.1 Section 6](../../docs/SEO_Traffic_Simulation_PRD.md)
- [Brainstorm: Worker Engine](../reports/brainstorm-260227-0001-worker-engine-details.md)
- [Phase 3: SEO API Modules](./phase-03-seo-api-modules.md)
- [plan.md](./plan.md)

## Overview
- **Priority:** P1
- **Status:** completed
- **Progress:** 100%
- **Effort:** 4h
- **Completed:** 2026-02-27
- **Description:** Migrate entire app from `@nestjs/bull` (Bull v4) to `@nestjs/bullmq`. Configure seo-traffic queue with producer + QueueEvents listener. Define job data schema contract between API and worker.

<!-- Updated: Validation Session 1 - Migrate @nestjs/bull → @nestjs/bullmq for entire app (not coexist) -->

## Key Insights
- **Validated Decision:** Migrate from `@nestjs/bull` → `@nestjs/bullmq` for the **entire app** (not coexist). Covers both existing `import-queue` and new `seo-traffic` queue.
- `@nestjs/bullmq` wraps `bullmq` v5 natively — provides QueueEvents, Worker, FlowProducer via decorators.
- Migration scope: replace `@nestjs/bull` imports, update ServiceModule's import-queue config, update any `@InjectQueue` usages.
- Job return value: JSON string containing session result (parsed by QueueEvents listener)
- Stalled job handling: `lockDuration: 300000` (5 min — browser sessions are long-running), `maxStalledCount: 2`

## Requirements

### Functional
- Producer: push jobs to `seo-traffic` queue with session config
- QueueEvents listener: process `completed` and `failed` events
- On completed: update seo_session record, increment campaign counters
- On failed (after retries exhausted): update session, refund credit, increment failed counter
- On all sessions done: mark campaign COMPLETED
- Bull Board integration for admin queue monitoring

### Non-functional
- Redis connection config from env vars (reuse existing Redis)
- Job TTL and cleanup (removeOnComplete: 100, removeOnFail: 200)
- Graceful shutdown — close QueueEvents connection

## Architecture

```
API Server
├── SeoQueueModule
│   ├── seo-queue.provider.ts         ← creates bullmq.Queue + QueueEvents instances
│   ├── seo-queue.service.ts          ← producer (pushCampaignJobs, removeJobs)
│   └── seo-queue-events.service.ts   ← listener (OnModuleInit, handles completed/failed)
│
├── Existing ServiceModule
│   └── @nestjs/bullmq (import-queue) ← migrated from @nestjs/bull
│
└── Redis (shared between both)

Job Data Flow:
  API → Queue.addBulk(jobs) → Redis → Worker picks up → Worker returns result
  → QueueEvents.on('completed') → API updates DB
```

## Related Code Files

### Files to Create
- `src/seo-queue/seo-queue.provider.ts` — factory providers for bullmq Queue + QueueEvents
- `src/seo-queue/seo-queue.service.ts` — producer service
- `src/seo-queue/seo-queue-events.service.ts` — result listener
- `src/seo-queue/seo-queue.module.ts` — module registration
- `src/shared/interfaces/seo-job.interface.ts` — job data + result type definitions

### Files to Modify
- `src/app.module.ts` — import SeoQueueModule
- `package.json` — replace `@nestjs/bull` + `bull` with `@nestjs/bullmq` + `bullmq`
- `src/service/service.module.ts` — migrate BullModule imports to @nestjs/bullmq
- `src/service/service.processor.ts` (if exists) — migrate @Process → @Processor extending WorkerHost

### Files to Reference
- `src/service/service.module.ts` — existing BullModule.forRoot config
- `src/wallet/wallet.service.ts` — refund pattern

## Implementation Steps

### 0. Migrate @nestjs/bull → @nestjs/bullmq (PREREQUISITE)

```bash
yarn remove @nestjs/bull bull
yarn add @nestjs/bullmq bullmq
```

Migration steps:
- Replace `BullModule` imports from `@nestjs/bull` → `@nestjs/bullmq` in `src/service/service.module.ts`
- Update `@InjectQueue` imports from `@nestjs/bull` → `@nestjs/bullmq`
- Update any `@Process()` decorators → `@Processor()` extending `WorkerHost`
- Verify existing import-queue still works after migration
- Remove `@bull-board/api/bullAdapter` → use `@bull-board/api/bullMQAdapter`

### 1. Register seo-traffic Queue

### 2. Define Job Data Interface (shared contract)

```typescript
// src/shared/interfaces/seo-job.interface.ts
export const SEO_QUEUE_NAME = 'seo-traffic';

export interface SeoJobData {
  sessionId: number;
  campaignId: number;
  keyword: string | null;
  domain: string;
  trafficType: string;        // DIRECT | SOCIAL_REFER | GOOGLE_SEARCH
  referrerSource: string | null;
  internalClicks: number;
  timeOnLanding: number;       // seconds
  timeOnSubpage: number;       // seconds
  deviceType: string;          // DESKTOP | MOBILE
}

export interface SeoJobResult {
  sessionId: number;
  campaignId: number;
  success: boolean;
  startTime: string;           // ISO timestamp
  endTime: string;
  totalDuration: number;       // seconds
  deviceUa: string;
  browserVersion: string;
  ipUsed: string;
  googlePageFound: number | null;
  googlePositionFound: number | null;
  fallbackToDirect: boolean;
  referrerUsed: string | null;
  pagesVisited: number;
  errorMessage: string | null;
}
```

### 3. Queue Provider (factory pattern)

```typescript
// src/seo-queue/seo-queue.provider.ts
import { Queue, QueueEvents } from 'bullmq';
import { SEO_QUEUE_NAME } from 'src/shared/interfaces/seo-job.interface';

export const SEO_QUEUE_TOKEN = 'SEO_QUEUE';
export const SEO_QUEUE_EVENTS_TOKEN = 'SEO_QUEUE_EVENTS';

export const seoQueueProviders = [
  {
    provide: SEO_QUEUE_TOKEN,
    useFactory: () => {
      return new Queue(SEO_QUEUE_NAME, {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD || undefined,
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'fixed', delay: 5000 },
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      });
    },
  },
  {
    provide: SEO_QUEUE_EVENTS_TOKEN,
    useFactory: () => {
      return new QueueEvents(SEO_QUEUE_NAME, {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD || undefined,
        },
      });
    },
  },
];
```

### 4. SeoQueueService (producer)

```typescript
// src/seo-queue/seo-queue.service.ts
@Injectable()
export class SeoQueueService {
  constructor(@Inject(SEO_QUEUE_TOKEN) private readonly queue: Queue) {}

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
      } as SeoJobData,
    }));

    await this.queue.addBulk(jobs);
  }

  async removeJobsBySessionIds(sessionIds: number[]): Promise<void> {
    // For pause/cancel: iterate waiting jobs and remove matching sessionIds
    const waiting = await this.queue.getWaiting();
    for (const job of waiting) {
      if (sessionIds.includes(job.data.sessionId)) {
        await job.remove();
      }
    }
  }

  async getQueueStats(): Promise<{ waiting: number; active: number; completed: number; failed: number }> {
    const counts = await this.queue.getJobCounts();
    return counts;
  }
}
```

### 5. SeoQueueEventsService (listener)

```typescript
// src/seo-queue/seo-queue-events.service.ts
@Injectable()
export class SeoQueueEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SeoQueueEventsService.name);

  constructor(
    @Inject(SEO_QUEUE_EVENTS_TOKEN) private readonly queueEvents: QueueEvents,
    private readonly seoSessionService: SeoSessionService,
    private readonly seoCampaignService: SeoCampaignService,
    private readonly walletService: WalletService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  onModuleInit() {
    this.queueEvents.on('completed', async ({ jobId, returnvalue }) => {
      try {
        const result: SeoJobResult = JSON.parse(returnvalue);
        await this.handleCompleted(result);
      } catch (err) {
        this.logger.error(`Failed to handle completed job ${jobId}: ${err.message}`);
      }
    });

    this.queueEvents.on('failed', async ({ jobId, failedReason }) => {
      try {
        await this.handleFailed(jobId, failedReason);
      } catch (err) {
        this.logger.error(`Failed to handle failed job ${jobId}: ${err.message}`);
      }
    });
  }

  async onModuleDestroy() {
    await this.queueEvents.close();
  }

  private async handleCompleted(result: SeoJobResult): Promise<void> {
    // 1. Update seo_session with result data
    // 2. Increment campaign.completed_sessions
    // 3. Check if all done → mark campaign COMPLETED
  }

  private async handleFailed(jobId: string, failedReason: string): Promise<void> {
    // Need to retrieve job data to get sessionId
    // 1. Get job from queue by jobId
    // 2. Update seo_session status=FAILED, error_message
    // 3. Refund session cost to wallet (via walletService.refundSession)
    // 4. Increment campaign.failed_sessions
    // 5. Check if all done → mark campaign COMPLETED
  }

  private async checkCampaignCompletion(campaignId: number): Promise<void> {
    const campaign = await this.seoCampaignService.findById(campaignId);
    if (campaign.completedSessions + campaign.failedSessions >= campaign.totalSessions) {
      await this.seoCampaignService.markCompleted(campaignId);
    }
  }
}
```

### 6. Handle Failed Job — Getting sessionId

QueueEvents `failed` event only provides `jobId` and `failedReason`, NOT `job.data`. Must retrieve job data:

```typescript
private async handleFailed(jobId: string, failedReason: string): Promise<void> {
  const queue = new Queue(SEO_QUEUE_NAME, { connection: redisConfig });
  const job = await Job.fromId(queue, jobId);
  if (!job) return;
  const data = job.data as SeoJobData;
  // Now have data.sessionId, data.campaignId
}
```

Alternative: inject the Queue instance and use `Queue.getJob(jobId)`.

### 7. Bull Board Integration (optional, admin monitoring)

```typescript
// In seo-queue.module.ts or app setup
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
// Register the seo-traffic queue with existing Bull Board
```

Existing Bull Board is at `/api/v1/admin/queues`. Add the seo-traffic queue adapter alongside existing import-queue.

### 8. Module Registration

```typescript
// src/seo-queue/seo-queue.module.ts
@Module({
  imports: [
    forwardRef(() => SeoCampaignModule),
    forwardRef(() => SeoSessionModule),
    WalletModule,
  ],
  providers: [
    ...seoQueueProviders,
    SeoQueueService,
    SeoQueueEventsService,
  ],
  exports: [SeoQueueService],
})
export class SeoQueueModule {}
```

## Job Lifecycle

```
1. Campaign created → N jobs pushed via Queue.addBulk()
2. Jobs sit in Redis "waiting" list
3. Worker picks up job → status: "active"
4. Worker processes (browser automation, 30s-5min)
5a. Success → Worker returns SeoJobResult → QueueEvents 'completed'
    → API: update session COMPLETED, increment campaign counter
5b. Failure → BullMQ retries (up to 3 attempts)
    → All retries exhausted → QueueEvents 'failed'
    → API: update session FAILED, refund credit, increment counter
6. All sessions done → campaign COMPLETED
```

## Todo List
- [x] Migrate @nestjs/bull → @nestjs/bullmq (replace packages, update imports, test import-queue)
- [x] Create `src/shared/interfaces/seo-job.interface.ts` (job data + result types)
- [x] Create `src/seo-queue/seo-queue.provider.ts` (Queue + QueueEvents factory)
- [x] Create `src/seo-queue/seo-queue.service.ts` (producer)
- [x] Create `src/seo-queue/seo-queue-events.service.ts` (result listener)
- [x] Create `src/seo-queue/seo-queue.module.ts`
- [x] Wire QueueEvents listener to SeoSessionService + SeoCampaignService
- [x] Add Bull Board adapter for seo-traffic queue
- [x] Register SeoQueueModule in app.module.ts
- [x] Test: push job → verify it appears in Redis
- [x] Test: manual completed event → session updated correctly
- [x] Test: manual failed event → session FAILED + wallet refunded

## Success Criteria
- Jobs pushed to Redis queue after campaign creation
- QueueEvents listener processes completed events → session records updated
- Failed jobs (after retries) → refund to wallet + session FAILED
- Campaign auto-completes when all sessions done
- No interference with existing import-queue
- Bull Board shows seo-traffic queue stats

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| `bullmq` + `bull` Redis key collision | Different queue names, no collision — both use `bull:` prefix but different queue names |
| QueueEvents missed events (API restart) | On startup, scan for completed/failed jobs not yet processed (add a reconciliation cron in Phase 6) |
| Memory leak from QueueEvents | Properly close in onModuleDestroy |
| Long-running jobs stall | Set lockDuration: 300000 (5 min) in worker config, not API-side |

## Security Considerations
- Redis connection uses password from env vars
- Job data contains no secrets (session config only)
- QueueEvents listener validates parsed data before DB operations

## Next Steps
- Phase 5: Worker microservice consumes these jobs and returns SeoJobResult
