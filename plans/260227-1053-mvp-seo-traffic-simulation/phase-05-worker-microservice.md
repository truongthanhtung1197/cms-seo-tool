# Phase 5: Worker Microservice

## Context Links
- [PRD v2.1 Section 6](../../docs/SEO_Traffic_Simulation_PRD.md) — Worker Engine
- [Brainstorm: Worker Engine](../reports/brainstorm-260227-0001-worker-engine-details.md)
- [Phase 4: BullMQ Queue Integration](./phase-04-bullmq-queue-integration.md) — job data contract
- [plan.md](./plan.md)
- Existing POC: `src/seo-worker/` — browser factory, flows, behavior, fingerprint

## Overview
- **Priority:** P1
- **Status:** completed
- **Progress:** 100%
- **Effort:** 6h
- **Completed:** 2026-02-27
- **Description:** Create standalone NestJS microservice that consumes BullMQ `seo-traffic` queue jobs. Refactor existing POC code (`src/seo-worker/`) into the worker app. Worker connects only to Redis (not MySQL), runs Puppeteer browser automation, returns results via BullMQ returnvalue.

## Key Insights
- Worker is a **separate NestJS application** in a separate directory (e.g., `apps/worker/` or `worker/`). NOT a module inside the API server.
- Worker connects ONLY to Redis via WireGuard VPN — no MySQL connection.
- Existing POC in `src/seo-worker/` has complete implementations: 3 flows, browser factory, on-page behavior, fingerprint generator. Code can be copied/adapted.
- Worker uses `bullmq` package directly (not `@nestjs/bull`) for the consumer (Worker class).
- Proxy list: Worker receives proxy info from job data OR fetches from Redis cache (API publishes proxy list to Redis). **Simplest MVP approach:** include proxy data in job payload (API picks proxy at dispatch time).
- Concurrency controlled via env `WORKER_CONCURRENCY` (default 3).
- Heartbeat: SET Redis key `worker:{id}:heartbeat` with TTL 60s, refresh every 30s.
- FlowResult from POC must be mapped to SeoJobResult interface.

## Requirements

### Functional
- Consume jobs from `seo-traffic` BullMQ queue
- Execute traffic flow based on `trafficType` (GOOGLE_SEARCH, DIRECT, SOCIAL_REFER)
- Return `SeoJobResult` via job return value
- Heartbeat via Redis key with TTL
- Graceful shutdown (stop accepting jobs, wait for running, remove heartbeat)
- Configurable concurrency via env

### Non-functional
- Separate NestJS app with its own `main.ts`, `package.json`, `tsconfig.json`
- Share type definitions (`SeoJobData`, `SeoJobResult`) via copy (no monorepo setup for MVP)
- PM2 process management on VPS
- Log output for PM2 (structured JSON preferred)

## Architecture

```
worker/
├── src/
│   ├── main.ts                          ← bootstrap NestJS app (no HTTP server)
│   ├── app.module.ts                    ← imports WorkerProcessorModule
│   ├── worker-processor/
│   │   ├── worker-processor.module.ts
│   │   ├── worker-processor.service.ts  ← bullmq Worker consumer
│   │   └── worker-heartbeat.service.ts  ← Redis heartbeat interval
│   ├── browser/
│   │   ├── browser-factory.service.ts   ← from POC src/seo-worker/services/
│   │   ├── on-page-behavior.service.ts  ← from POC
│   │   └── browser.module.ts
│   ├── flows/
│   │   ├── google-search.flow.ts        ← from POC
│   │   ├── direct.flow.ts              ← from POC
│   │   ├── social-refer.flow.ts        ← from POC
│   │   └── flow.types.ts              ← from POC
│   ├── utils/
│   │   ├── fingerprint-generator.ts    ← from POC
│   │   └── random-utils.ts            ← from POC
│   ├── constants/
│   │   ├── delay-presets.constant.ts   ← from POC
│   │   ├── user-agents.constant.ts     ← from POC
│   │   ├── screen-profiles.constant.ts ← from POC
│   │   └── social-referrers.constant.ts← from POC
│   └── interfaces/
│       └── seo-job.interface.ts        ← copy from API shared/interfaces
├── package.json
├── tsconfig.json
├── .env.example
└── ecosystem.config.js                  ← PM2 config
```

## Related Code Files

### Files to Create
- All files listed in Architecture above (~18 files)

### Files to Copy/Adapt from POC
| POC Source | Worker Destination | Changes |
|---|---|---|
| `src/seo-worker/services/browser-factory.service.ts` | `worker/src/browser/browser-factory.service.ts` | Add proxy from job data, add device type support |
| `src/seo-worker/services/on-page-behavior.service.ts` | `worker/src/browser/on-page-behavior.service.ts` | Use `timeOnLanding`/`timeOnSubpage` from job data |
| `src/seo-worker/flows/google-search.flow.ts` | `worker/src/flows/google-search.flow.ts` | Map FlowResult → SeoJobResult |
| `src/seo-worker/flows/direct.flow.ts` | `worker/src/flows/direct.flow.ts` | Map FlowResult → SeoJobResult |
| `src/seo-worker/flows/social-refer.flow.ts` | `worker/src/flows/social-refer.flow.ts` | Use `referrerSource` from job data |
| `src/seo-worker/flows/flow.types.ts` | `worker/src/flows/flow.types.ts` | Extend FlowResult with SeoJobResult fields |
| `src/seo-worker/utils/*` | `worker/src/utils/*` | Copy as-is |
| `src/seo-worker/constants/*` | `worker/src/constants/*` | Copy as-is |

### Files to Reference
- `src/shared/interfaces/seo-job.interface.ts` — job data/result types (Phase 4)

## Implementation Steps

### 1. Initialize Worker Project

```bash
mkdir -p worker/src
cd worker
# Minimal package.json with: bullmq, ioredis, puppeteer, puppeteer-extra,
# puppeteer-extra-plugin-stealth, @nestjs/common, @nestjs/core, reflect-metadata
```

Key dependencies:
```json
{
  "dependencies": {
    "@nestjs/common": "^11.0.1",
    "@nestjs/core": "^11.0.1",
    "bullmq": "^5.x",
    "ioredis": "^5.6.1",
    "puppeteer": "^24.37.5",
    "puppeteer-extra": "^3.3.6",
    "puppeteer-extra-plugin-stealth": "^2.11.2",
    "reflect-metadata": "^0.2.2"
  }
}
```

### 2. Worker main.ts (no HTTP)

```typescript
// worker/src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();

  const logger = new Logger('Worker');
  logger.log(`Worker ${process.env.WORKER_ID} started, concurrency: ${process.env.WORKER_CONCURRENCY || 3}`);
}
bootstrap();
```

No HTTP server — `createApplicationContext` instead of `create`.

### 3. WorkerProcessorService (BullMQ consumer)

```typescript
// worker/src/worker-processor/worker-processor.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { Worker, Job } from 'bullmq';
import { BrowserFactoryService } from '../browser/browser-factory.service';
import { OnPageBehaviorService } from '../browser/on-page-behavior.service';
import { generateFingerprint } from '../utils/fingerprint-generator';
import { runGoogleSearchFlow } from '../flows/google-search.flow';
import { runDirectFlow } from '../flows/direct.flow';
import { runSocialReferFlow } from '../flows/social-refer.flow';
import { SeoJobData, SeoJobResult, SEO_QUEUE_NAME } from '../interfaces/seo-job.interface';

@Injectable()
export class WorkerProcessorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerProcessorService.name);
  private worker: Worker;

  constructor(
    private readonly browserFactory: BrowserFactoryService,
    private readonly behavior: OnPageBehaviorService,
  ) {}

  onModuleInit() {
    const concurrency = parseInt(process.env.WORKER_CONCURRENCY || '3');

    this.worker = new Worker(
      SEO_QUEUE_NAME,
      async (job: Job<SeoJobData>) => this.processJob(job),
      {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD || undefined,
        },
        concurrency,
        lockDuration: 300000,     // 5 min — browser sessions take time
        maxStalledCount: 2,
      },
    );

    this.worker.on('error', (err) => {
      this.logger.error(`Worker error: ${err.message}`);
    });

    this.logger.log(`BullMQ Worker started with concurrency: ${concurrency}`);
  }

  async onModuleDestroy() {
    this.logger.log('Graceful shutdown: closing worker...');
    await this.worker.close();
    this.logger.log('Worker closed');
  }

  private async processJob(job: Job<SeoJobData>): Promise<SeoJobResult> {
    const data = job.data;
    this.logger.log(`Processing session ${data.sessionId} (campaign ${data.campaignId}) — ${data.trafficType}`);

    const startTime = new Date();
    const fingerprint = generateFingerprint(data.deviceType); // Pass device type
    const proxyConfig = undefined; // MVP: no proxy in job data yet, or extract from data

    const session = await this.browserFactory.createBrowser({
      fingerprint,
      proxy: proxyConfig,
      headless: true,
    });

    const flowConfig = {
      url: data.domain.startsWith('http') ? data.domain : `https://${data.domain}`,
      keyword: data.keyword || undefined,
      dwellSeconds: data.timeOnLanding,
      internalLinksCount: data.internalClicks,
      subpageDwellSeconds: data.timeOnSubpage,
    };

    try {
      let result;
      switch (data.trafficType) {
        case 'GOOGLE_SEARCH':
          result = await runGoogleSearchFlow(session, flowConfig, this.behavior);
          break;
        case 'SOCIAL_REFER':
          result = await runSocialReferFlow(session, flowConfig, this.behavior, data.referrerSource);
          break;
        case 'DIRECT':
        default:
          result = await runDirectFlow(session, flowConfig, this.behavior);
          break;
      }

      const endTime = new Date();

      if (!result.success) {
        throw new Error(result.error || 'Flow returned unsuccessful');
      }

      return {
        sessionId: data.sessionId,
        campaignId: data.campaignId,
        success: true,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        totalDuration: Math.round(result.durationMs / 1000),
        deviceUa: session.fingerprint.ua,
        browserVersion: this.extractChromeVersion(session.fingerprint.ua),
        ipUsed: proxyConfig ? `${proxyConfig.host}:${proxyConfig.port}` : 'vps-direct',
        googlePageFound: result.googlePageFound ?? null,
        googlePositionFound: result.googlePositionFound ?? null,
        fallbackToDirect: result.fallbackToDirect ?? false,
        referrerUsed: result.referrerUsed ?? null,
        pagesVisited: result.pagesVisited,
        errorMessage: null,
      };
    } catch (err) {
      const endTime = new Date();
      this.logger.error(`Session ${data.sessionId} failed: ${(err as Error).message}`);

      // Throw error so BullMQ triggers retry
      throw err;
    } finally {
      await this.browserFactory.closeBrowser(session);
    }
  }

  private extractChromeVersion(ua: string): string {
    const match = ua.match(/Chrome\/([\d.]+)/);
    return match ? match[1] : 'unknown';
  }
}
```

### 4. Adapt Flow Return Types

Extend FlowResult in worker to include google-specific fields:

```typescript
// worker/src/flows/flow.types.ts
export interface FlowResult {
  success: boolean;
  flow: FlowType;
  url: string;
  durationMs: number;
  pagesVisited: number;
  blockedByCaptcha: boolean;
  error?: string;
  // Extended fields for SeoJobResult mapping
  googlePageFound?: number;
  googlePositionFound?: number;
  fallbackToDirect?: boolean;
  referrerUsed?: string;
}
```

Update `google-search.flow.ts` to populate `googlePageFound` and `googlePositionFound` when target found. Update `social-refer.flow.ts` to populate `referrerUsed`.

### 5. Heartbeat Service

```typescript
// worker/src/worker-processor/worker-heartbeat.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class WorkerHeartbeatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerHeartbeatService.name);
  private redis: Redis;
  private interval: NodeJS.Timeout;
  private readonly workerId = process.env.WORKER_ID || 'worker-default';
  private readonly heartbeatKey: string;

  constructor() {
    this.heartbeatKey = `worker:${this.workerId}:heartbeat`;
  }

  onModuleInit() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
    });

    // Set heartbeat immediately, then every 30s
    this.sendHeartbeat();
    this.interval = setInterval(() => this.sendHeartbeat(), 30000);
    this.logger.log(`Heartbeat started for ${this.workerId}`);
  }

  async onModuleDestroy() {
    clearInterval(this.interval);
    // Remove heartbeat key on shutdown
    await this.redis.del(this.heartbeatKey);
    await this.redis.quit();
    this.logger.log('Heartbeat stopped, key removed');
  }

  private async sendHeartbeat(): Promise<void> {
    try {
      await this.redis.set(this.heartbeatKey, Date.now().toString(), 'EX', 60);
    } catch (err) {
      this.logger.warn(`Heartbeat failed: ${(err as Error).message}`);
    }
  }
}
```

### 6. Proxy Handling (MVP Strategy)

**MVP approach:** API picks a random active proxy when dispatching jobs and includes proxy config in job data.

Add to SeoJobData interface:
```typescript
proxy?: {
  id: number;
  host: string;
  port: number;
  username?: string;
  password?: string;
  protocol: string;
};
```

API side (SeoQueueService): before pushing each job, call `proxyService.getRandomActiveProxy()` and attach to job data.

Worker side: extract proxy from `job.data.proxy` and pass to `browserFactory.createBrowser()`.

**This avoids worker needing direct DB/Redis proxy lookups.**

### 7. Adapt Fingerprint for Device Type

Update `generateFingerprint()` to accept device type:

```typescript
export function generateFingerprint(deviceType?: string): FingerprintProfile {
  if (deviceType === 'MOBILE') {
    // Use mobile UA pool, mobile screen sizes, mobile platform
    return generateMobileFingerprint();
  }
  return generateDesktopFingerprint(); // existing logic
}
```

Mobile fingerprinting details in Phase 7.

### 8. PM2 Configuration

```javascript
// worker/ecosystem.config.js
module.exports = {
  apps: [{
    name: 'seo-worker',
    script: 'dist/main.js',
    instances: 1,
    env: {
      NODE_ENV: 'production',
      REDIS_HOST: '10.0.0.1',     // WireGuard VPN IP
      REDIS_PORT: '6379',
      REDIS_PASSWORD: 'your-redis-password',
      WORKER_ID: 'worker-vps-a',
      WORKER_CONCURRENCY: '3',
    },
  }],
};
```

### 9. .env.example

```
REDIS_HOST=10.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=
WORKER_ID=worker-vps-a
WORKER_CONCURRENCY=3
```

## Todo List
- [x] Initialize worker project (package.json, tsconfig.json)
- [x] Create worker main.ts (NestJS app context, no HTTP)
- [x] Copy POC code: flows, browser factory, behavior, fingerprint, utils, constants
- [x] Copy SeoJobData/SeoJobResult interface from API
- [x] Create WorkerProcessorService (BullMQ Worker consumer)
- [x] Adapt flows to return extended FlowResult (google position, referrer, fallback)
- [x] Create WorkerHeartbeatService (Redis key + TTL)
- [x] Wire proxy from job data to browser factory
- [x] Create PM2 ecosystem.config.js
- [x] Create .env.example
- [x] Test locally: push fake job to Redis → worker picks up and processes
- [x] Test graceful shutdown (SIGTERM)
- [x] Test retry on failure (verify new fingerprint per attempt)

## Success Criteria
- Worker starts, connects to Redis, begins consuming `seo-traffic` queue
- Worker processes all 3 traffic types correctly
- Job return value contains valid SeoJobResult JSON
- Heartbeat key visible in Redis with TTL
- Graceful shutdown: finishes running jobs, removes heartbeat
- Retry uses new fingerprint (verify via logging)
- Worker runs via PM2 on VPS

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| Puppeteer memory leak | Close browser in `finally` block, PM2 max_memory_restart |
| Worker crash mid-job | BullMQ stalled detection (maxStalledCount: 2), job re-queued |
| Redis connection loss via VPN | BullMQ auto-reconnect built-in, heartbeat failure logged |
| POC code doesn't compile in worker context | Copy + adapt incrementally, test each flow |
| Chrome not installed on VPS | Dockerfile or install script for google-chrome-stable |

## Security Considerations
- Worker connects to Redis with password via WireGuard VPN
- No MySQL credentials on worker VPS
- Proxy credentials in job data are transient (not persisted on worker)
- Worker has no exposed HTTP ports

## Next Steps
- Phase 6: API-side worker monitoring (heartbeat cron, admin APIs)
- Phase 7: Mobile device fingerprinting
