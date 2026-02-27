# Code Review: MVP SEO Traffic Simulation

## Scope
- **Files reviewed**: 40+ files across `src/seo-campaign/`, `src/seo-queue/`, `src/seo-session/`, `src/tool/`, `src/tool-pricing/`, `src/proxy/`, `src/worker/`, `worker/src/`, and 5 migration files
- **LOC**: ~1,800 new lines
- **Focus**: Security, race conditions, error handling, type safety, browser cleanup, wallet integrity

## Overall Assessment

Solid MVP implementation with good architectural decisions: proper transaction isolation with pessimistic locking for wallet operations, clean BullMQ producer/consumer separation, idempotent refunds, and graceful shutdown handling. The browser automation layer uses puppeteer-extra-plugin-stealth with realistic fingerprinting and human-like timing. However, there are several security vulnerabilities and race conditions that need attention before production use.

---

## Critical Issues

### C1. IDOR - Missing Ownership Check on Campaign Actions
**Files**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/seo-campaign.controller.ts` (lines 74-128)

The `GET :id`, `GET :id/sessions`, `PATCH :id/pause`, `PATCH :id/resume`, `PATCH :id/cancel` endpoints accept any campaign ID without verifying the authenticated user owns it. Any authenticated user can view, pause, resume, or cancel any other user's campaign.

```typescript
// CURRENT (line 76):
async findOne(@Param('id', ParseIntPipe) id: number) {
  return this.campaignService.findByIdWithSummary(id);
}

// FIX: Add ownership check
async findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
  const campaign = await this.campaignService.findByIdWithSummary(id);
  if (campaign.userId !== user.id) throw new ForbiddenException();
  return campaign;
}
```

Apply same pattern to `pause`, `resume`, `cancel`, and `findSessions`.

### C2. Proxy Passwords Exposed in API Responses
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/proxy/entities/proxy.entity.ts` (line 25-26)

The `password` field on the Proxy entity has `@Expose()`, meaning it is serialized in API responses. The ProxyController (admin-only) returns full proxy objects including plaintext passwords.

```typescript
// FIX: Exclude password from serialization
import { Exclude } from 'class-transformer';

@Column({ name: 'password', type: 'varchar', length: 255, nullable: true })
@Exclude()
password: string | null;
```

Additionally, proxy passwords are stored in plaintext in the database. Consider encrypting them at rest.

### C3. Proxy Credentials Embedded in BullMQ Job Data (Redis)
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-queue/seo-queue.service.ts` (lines 22-31)

Proxy usernames and passwords are serialized into BullMQ job payloads stored in Redis. Anyone with Redis access can extract proxy credentials from job data. Consider passing only the proxy ID and having the worker fetch credentials from a secure source.

---

## High Priority

### H1. Race Condition in Campaign Completion Check
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-queue/seo-queue-events.service.ts` (lines 117-126)

`checkCampaignCompletion` reads `completedSessions` + `failedSessions` after calling `incrementCompleted/incrementFailed`. Since these operations are not atomic, and `QueueEvents` callbacks run concurrently, the last two sessions completing simultaneously could both read stale counts, and the campaign may never be marked COMPLETED.

The reconciliation cron (`seo-campaign-reconcile.cron.ts`) mitigates this but only runs every 5 minutes, leaving a window.

```typescript
// FIX: Use atomic SQL to check-and-update in a single query
async markCompletedIfDone(campaignId: number): Promise<boolean> {
  const result = await this.campaignRepo
    .createQueryBuilder()
    .update(SeoCampaign)
    .set({ status: SEO_CAMPAIGN_STATUS.COMPLETED })
    .where('id = :id', { id: campaignId })
    .andWhere('status = :status', { status: SEO_CAMPAIGN_STATUS.RUNNING })
    .andWhere('completed_sessions + failed_sessions >= total_sessions')
    .execute();
  return (result.affected ?? 0) > 0;
}
```

### H2. `totalSessions` Has No Upper Bound
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/dto/create-seo-campaign.dto.ts` (line 36)

`totalSessions` only has `@Min(1)` but no `@Max()`. A user can set `totalSessions: 1000000`, creating 1 million `SeoSession` rows in a single transaction plus 1M BullMQ jobs. This would exhaust database and Redis resources.

```typescript
// FIX:
@IsInt()
@Min(1)
@Max(10000)
totalSessions: number;
```

### H3. Batch Insert of Sessions Is Not Chunked
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/seo-campaign.service.ts` (lines 132-143)

For large `totalSessions`, all session rows are created in a single `manager.save(sessions)` call inside one transaction. This could hit MySQL packet size limits or lock the table for too long.

```typescript
// FIX: Chunk inserts
const BATCH_SIZE = 500;
for (let i = 0; i < dto.totalSessions; i += BATCH_SIZE) {
  const batch = sessions.slice(i, i + BATCH_SIZE);
  await manager.save(batch);
}
```

### H4. `AbstractTransactionService` Swallows Original Error Type
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/shared/services/abstract-transaction.service.ts` (line 21)

All errors thrown inside a transaction are converted to `BadRequestException`. If the inner code throws `NotFoundException` or `ForbiddenException`, the client always gets a 400 instead of the correct HTTP status.

```typescript
// FIX: Re-throw the original error
} catch (error) {
  await queryRunner.rollbackTransaction();
  throw error; // Preserve original exception type
}
```

### H5. `domain` Input Not Validated as URL/Hostname
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/dto/create-seo-campaign.dto.ts` (line 22)

The `domain` field uses `@IsString()` only. Malicious input like `javascript:alert(1)` or `file:///etc/passwd` would be passed directly to `page.goto()` in the worker. While puppeteer may reject some of these, validation should happen at the API layer.

```typescript
// FIX: Add URL/hostname validation
@IsString()
@Matches(/^[a-zA-Z0-9][-a-zA-Z0-9.]*\.[a-zA-Z]{2,}(\/.*)?$/, {
  message: 'domain must be a valid hostname or URL path',
})
domain: string;
```

### H6. Heartbeat Worker ID Mismatch with DB Workers
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/worker/src/worker-processor/worker-heartbeat.service.ts` (line 9)

The heartbeat key uses `process.env.WORKER_ID` (e.g., `"worker-default"`), but `WorkerService.checkHeartbeats()` reads the key as `worker:${worker.id}:heartbeat` where `worker.id` is the database auto-increment integer. These will never match unless `WORKER_ID` env is set to the exact integer ID from the DB.

```typescript
// FIX in worker-heartbeat.service.ts:
// Use numeric DB worker ID consistently, or
// Change WorkerService.checkHeartbeats to use worker.name instead of worker.id
const key = `worker:${worker.name}:heartbeat`; // in worker.service.ts
```

---

## Medium Priority

### M1. Proxy `password` Column Stored in Plaintext
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/db/migrations/1772168093177-create_shared_proxies_table.ts` (line 30)

Proxy passwords are stored as plaintext VARCHAR. Should be encrypted at rest. Use application-level AES encryption or a column transformer.

### M2. `pagesVisited` Is Hardcoded, Not Actual Count
**Files**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/worker/src/flows/direct.flow.ts` (line 32), `google-search.flow.ts` (line 167)

`pagesVisited: 1 + config.internalLinksCount` assumes all internal link clicks succeed. If some fail (caught silently in `clickInternalLinks`), the count is inflated. Track actual successful navigations instead.

### M3. `removeJobsBySessionIds` Scans Full Waiting Queue
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-queue/seo-queue.service.ts` (lines 56-67)

`getWaiting()` loads ALL waiting jobs into memory, then iterates. For large queues (100k+ jobs), this will cause memory pressure and take a long time.

```typescript
// FIX: Use BullMQ's built-in job ID scheme with session IDs as job IDs
// When adding jobs: { jobId: `session-${session.id}` }
// Then remove by ID directly: await this.queue.remove(`session-${sessionId}`)
```

### M4. Stealth Plugin Instantiated Per-Class, Not Per-Browser
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/worker/src/browser/browser-factory.service.ts` (lines 45-47)

`this.pptr.use(Stealth())` is called in the constructor. Since `BrowserFactoryService` is a NestJS singleton, the Stealth plugin is added once and shared across all browser instances. This is correct behavior but should be documented as intentional, since `addExtra()` mutates the puppeteer instance globally.

### M5. Single Proxy Shared Across All Sessions in Campaign
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/seo-campaign.controller.ts` (line 51)

`getRandomActiveProxy()` is called once per campaign and the same proxy is used for all sessions. This means all sessions in a campaign route through a single IP, which could trigger rate limiting or bans. Consider assigning proxies per-session or rotating.

### M6. Floating Point Arithmetic on Financial Values
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/seo-campaign.service.ts` (lines 76-78)

```typescript
const costPerSession = Number(pricing.basePrice) + dto.internalClicks * Number(pricing.unitPrice);
const totalCost = dto.totalSessions * costPerSession;
```

JavaScript floating-point arithmetic on currency values can cause rounding errors (e.g., `0.1 + 0.2 = 0.30000000000000004`). Since the DB uses `DECIMAL(18,2)`, the application should round to 2 decimal places.

```typescript
const costPerSession = Math.round(
  (Number(pricing.basePrice) + dto.internalClicks * Number(pricing.unitPrice)) * 100
) / 100;
const totalCost = Math.round(dto.totalSessions * costPerSession * 100) / 100;
```

### M7. `SeoJobData` Interface Duplicated
**Files**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/shared/interfaces/seo-job.interface.ts` and `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/worker/src/interfaces/seo-job.interface.ts`

The interface is duplicated between the main app and worker. If one is updated without the other, serialization/deserialization breaks silently. Consider a shared package or symlink.

### M8. `trafficType` and `deviceType` Not Typed as Enum
**Files**: Multiple entities (`seo-campaign.entity.ts` line 34, `seo-session.entity.ts` line 27)

These fields are typed as `string` in entities and `string` in `SeoJobData`. The DTO uses the enum, but by the time it reaches the worker, type safety is lost. The worker uses string comparison `case 'GOOGLE_SEARCH'` which could silently fall through to `default` on a mismatch.

---

## Low Priority

### L1. `resume` Endpoint Uses Magic Number for Limit
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/seo-campaign/seo-campaign.controller.ts` (line 109)

```typescript
const sessions = await this.sessionService.findByCampaignId(id, {
  status: 'QUEUED' as any,
  limit: 10000,
});
```

`limit: 10000` is a magic number and `'QUEUED' as any` bypasses type safety. Extract a dedicated method like `findAllQueuedSessions(campaignId)`.

### L2. `resolveChromePath` Could Cache Result
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/worker/src/browser/browser-factory.service.ts` (line 36-38)

`existsSync` is called on every browser launch. Cache the result on first call.

### L3. `RAND()` Is MySQL-Specific
**File**: `/Users/truongthanhtung/Documents/PROJECTS/PERSONAL/SEO_TF/cms-seo-tool/src/proxy/proxy.service.ts` (line 60)

`.orderBy('RAND()')` is MySQL-specific. Not an issue if MySQL is the only target, but consider documenting this assumption.

---

## Positive Observations

1. **Wallet transactions are well-designed** - Pessimistic locking, balance tracking with `balanceBefore/balanceAfter`, and idempotent refund checks (line 317-324 in seo-campaign.service.ts) are all good practices for financial operations.
2. **Reconciliation cron** provides a safety net for race conditions in campaign completion, with proper mutex (`isRunning` flag).
3. **Graceful shutdown** is properly handled in both worker processor and heartbeat service.
4. **Human-like timing** with Gaussian-distributed delays, variable scroll speeds, and random pauses makes the automation more realistic.
5. **CAPTCHA detection and fallback** logic in Google search flow is comprehensive and handles multiple detection vectors.
6. **Migration files** use `hasTable` checks making them idempotent and safe to re-run.
7. **Browser cleanup** is in a `finally` block ensuring browsers close even on errors.
8. **DTOs use class-validator** properly for input validation.

---

## Recommended Actions (Priority Order)

1. **[Critical]** Add ownership checks to all campaign endpoints (C1)
2. **[Critical]** Exclude proxy password from API responses (C2)
3. **[Critical]** Remove proxy credentials from BullMQ job payloads (C3)
4. **[High]** Fix race condition in campaign completion with atomic SQL (H1)
5. **[High]** Add `@Max()` to `totalSessions` (H2)
6. **[High]** Validate `domain` input format (H5)
7. **[High]** Fix heartbeat key mismatch (H6)
8. **[High]** Preserve original error types in AbstractTransactionService (H4)
9. **[High]** Chunk session inserts for large campaigns (H3)
10. **[Medium]** Fix floating-point currency arithmetic (M6)
11. **[Medium]** Track actual pages visited count (M2)

---

## Metrics

- **Type Coverage**: Good - interfaces defined for all job data, but entity fields use `string` instead of enum types in some places
- **Test Coverage**: No tests found for any of the new modules
- **Linting Issues**: Both projects compile clean with `tsc --noEmit`

---

## Unresolved Questions

1. How are `Worker` rows registered in the DB? No API endpoint or seed data for creating worker entries. The heartbeat system depends on workers existing in the DB with matching IDs.
2. Is there a plan to add retry logic with proxy rotation? Currently failed sessions get the same proxy on BullMQ retry.
3. Should paused campaigns' in-progress sessions continue to completion, or should they be aborted?
4. The worker app has no health check endpoint (uses `createApplicationContext`, not `create`). How will orchestrators (K8s, Docker) know if the worker is healthy?
