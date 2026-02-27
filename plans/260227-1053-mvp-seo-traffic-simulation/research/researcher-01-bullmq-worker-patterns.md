# BullMQ + NestJS Worker Patterns Research

Date: 2026-02-27 | Queue: `seo-traffic`

---

## 1. @nestjs/bullmq Setup — Producer (API) + Consumer (Worker) Separate Apps

**Install:** `npm i @nestjs/bullmq bullmq`

### API App (Producer only)
```typescript
// app.module.ts
BullModule.forRoot({ connection: { host: REDIS_HOST, port: 6379 } })
BullModule.registerQueue({ name: 'seo-traffic' })

// traffic.service.ts
@Injectable()
export class TrafficService {
  constructor(@InjectQueue('seo-traffic') private queue: Queue) {}

  async enqueue(data: JobData) {
    return this.queue.add('simulate', data, {
      attempts: 3,
      backoff: { type: 'fixed', delay: 5000 },
      removeOnComplete: 100,   // keep last 100 completed
      removeOnFail: 500,
    });
  }
}
```

### Worker App (Consumer only — no MySQL, Redis only)
```typescript
// worker.module.ts
BullModule.forRoot({ connection: { host: REDIS_HOST, port: 6379 } })
BullModule.registerQueue({ name: 'seo-traffic' })  // needed to register processor

// traffic.processor.ts
@Processor('seo-traffic', {
  concurrency: parseInt(process.env.WORKER_CONCURRENCY ?? '3'),
  stalledInterval: 30_000,   // check every 30s (default)
  maxStalledCount: 2,        // re-queue up to 2x before fail
  lockDuration: 30_000,      // must renew lock within 30s
})
export class TrafficProcessor extends WorkerHost {
  async process(job: Job<JobData>): Promise<JobResult> {
    // simulate traffic — no DB connection needed
    return result;
  }
}
```
Key: Worker app only imports `BullModule` + Redis. No TypeORM/MySQL modules.

---

## 2. QueueEvents Listener — API Side Job Tracking

Register in API app alongside producer. Uses a dedicated Redis pub/sub connection.

```typescript
// traffic-events.listener.ts
@QueueEventsListener('seo-traffic')
export class TrafficQueueEvents extends QueueEventsHost {
  constructor(private readonly jobStatusService: JobStatusService) {
    super();
  }

  @OnQueueEvent('completed')
  async onCompleted({ jobId, returnvalue }: { jobId: string; returnvalue: string }) {
    const result = JSON.parse(returnvalue);
    await this.jobStatusService.markDone(jobId, result);
  }

  @OnQueueEvent('failed')
  async onFailed({ jobId, failedReason }: { jobId: string; failedReason: string }) {
    await this.jobStatusService.markFailed(jobId, failedReason);
  }

  @OnQueueEvent('stalled')
  onStalled({ jobId }: { jobId: string }) {
    // BullMQ auto re-queues; just log/alert
    console.warn(`Job ${jobId} stalled — will be re-queued`);
  }
}
```
Register as provider in API module. `QueueEventsHost` opens its own Redis connection — no overhead on worker.

---

## 3. Job Retry Config (attempts: 3, backoff: fixed 5000ms)

```typescript
// Set globally via defaultJobOptions or per-job
BullModule.registerQueue({
  name: 'seo-traffic',
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'fixed', delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
})
```
- `fixed`: retries exactly 5s after each failure
- `exponential`: retries at `2^(attempt-1) * delay` ms
- After `attempts` exhausted → job moves to `failed` set, `failed` event fires

---

## 4. Stalled Job Detection & Re-queue

| Option | Default | Recommended |
|---|---|---|
| `lockDuration` | 30,000ms | 30,000ms (increase if job >30s) |
| `stalledInterval` | 30,000ms | leave default |
| `maxStalledCount` | 1 | 2 (re-queue twice before fail) |

- BullMQ 2.0+ has built-in stall checker — no separate `QueueScheduler` needed
- Stalled job → moved back to `wait` → picked up by any available worker
- After `maxStalledCount` exhausted → moved to `failed`
- If job takes >30s, increase `lockDuration` or call `job.updateProgress()` to renew lock

---

## 5. Graceful Shutdown Pattern (Worker App)

`@nestjs/bullmq` handles this automatically via NestJS lifecycle hooks. Manual pattern for raw workers:

```typescript
// main.ts
const app = await NestFactory.create(WorkerModule);
app.enableShutdownHooks();  // enables SIGTERM/SIGINT handling
await app.listen(3001);

// traffic.processor.ts — WorkerHost teardown is automatic
// If using raw Worker instance, add:
@Injectable()
export class WorkerService implements OnModuleDestroy {
  async onModuleDestroy() {
    await this.worker.close();  // stop accepting, wait for active jobs
  }
}
```
- `worker.close()` = stop accepting new jobs + wait for in-flight jobs to complete
- No built-in timeout — ensure jobs finish within OS grace period (~30s for Docker/systemd)
- In-flight jobs that exceed grace period → stalled → re-queued by another worker

---

## 6. Redis Heartbeat for Worker Monitoring

BullMQ has no built-in heartbeat. Implement with `ioredis` (already a BullMQ dep):

```typescript
@Injectable()
export class HeartbeatService implements OnModuleInit, OnModuleDestroy {
  private redis: Redis;
  private interval: NodeJS.Timeout;
  private readonly key = `worker:heartbeat:${process.env.WORKER_ID ?? hostname()}`;

  onModuleInit() {
    this.redis = new Redis({ host: REDIS_HOST });
    this.interval = setInterval(async () => {
      await this.redis.set(this.key, Date.now(), 'EX', 60); // TTL 60s
    }, 20_000); // ping every 20s
  }

  onModuleDestroy() {
    clearInterval(this.interval);
    this.redis.disconnect();
  }
}
```
API side: poll `KEYS worker:heartbeat:*` or use `SCAN` + `GET` to list live workers. If key missing → worker is down (TTL expired). Use `WORKER_ID` env var = VPS hostname or UUID.

---

## 7. Worker Concurrency via Env Vars

```typescript
// @Processor decorator accepts WorkerOptions
@Processor('seo-traffic', {
  concurrency: parseInt(process.env.WORKER_CONCURRENCY ?? '3'),
})

// Or in BullModule.registerQueue
BullModule.registerQueue({
  name: 'seo-traffic',
  // workerOptions NOT supported here — use @Processor decorator options
})
```
- Each VPS sets `WORKER_CONCURRENCY` in `.env`
- High-IO jobs (Puppeteer-like) → concurrency 1–3; pure HTTP → 5–10
- Multiple `@Processor` instances on different VPS = horizontal scale, BullMQ distributes via Redis

---

## Architecture Summary

```
API App (VPS-0)                    Worker Apps (VPS-1..N via WireGuard)
  TrafficService                     TrafficProcessor
  @InjectQueue → add()     Redis     @Processor → process()
  QueueEventsListener ←─────────────  (results via QueueEvents pub/sub)
  JobStatusService
```

---

## Unresolved Questions

1. `returnvalue` in `QueueEventsListener.onCompleted` is a **string** — need `JSON.parse()`. Confirm JobResult serialization contract between processor and API listener.
2. If Puppeteer is used in workers: `lockDuration` must exceed max browser session time to avoid false stalls. What is max expected job duration?
3. Redis `KEYS` command blocks — use `SCAN` for heartbeat polling in production if worker count >100.
4. `@Processor` concurrency option path (`nestjs/bullmq` v10+): verify exact API — some versions pass worker options as 2nd arg to decorator vs. inside module registration.
