# Brainstorm Report: Worker Engine Details

> **Date:** 2026-02-27
> **Status:** Agreed
> **Relates to:** PRD v2.1 Section 6

---

## Decisions

| Topic | Decision |
|---|---|
| Result reporting | BullMQ returnvalue (no HTTP). API uses QueueEvents listener |
| Retry strategy | 3 attempts (1 run + 2 retry), fixed 5s backoff, new proxy+fingerprint each |
| Heartbeat | Redis key + TTL 60s, refresh 30s. API cron syncs to MySQL |
| Worker ↔ MySQL | Worker does NOT connect MySQL. Only Redis |
| Fingerprint | Gaussian random distribution for delays. Full profile per session |
| Graceful shutdown | Stop accepting jobs, wait 60s for running jobs, remove heartbeat, exit |
| Proxy fallback | Proxy fail → use VPS IP, continue session (no retry needed) |
| Google fallback | Not found after 3 pages → Direct access, mark fallback_to_direct=true, still success |

## Credit Flow (via QueueEvents)

```
Job completed → API QueueEvents listener:
  1. Parse returnvalue
  2. Update seo_sessions (status, timing, ip, pages...)
  3. campaign.completed_sessions++
  4. Check if all sessions done → campaign COMPLETED

Job failed (after all retries) → API QueueEvents listener:
  1. Update seo_sessions (status=FAILED, error_message)
  2. campaign.failed_sessions++
  3. Refund session cost to wallet
  4. Check if all sessions done → campaign COMPLETED
```

## Worker Env Variables

```
REDIS_URL=redis://:password@10.0.0.1:6379    # VPN IP
WORKER_ID=worker-vps-a
WORKER_CONCURRENCY=3
```
