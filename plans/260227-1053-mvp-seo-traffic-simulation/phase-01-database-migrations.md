# Phase 1: Database Migrations

## Context Links
- [PRD v2.1 Section 7](../../docs/SEO_Traffic_Simulation_PRD.md) — DB Schema
- [plan.md](./plan.md)
- Existing migration pattern: `src/db/migrations/` with timestamp prefix

## Overview
- **Priority:** P1 (blocker for all other phases)
- **Status:** completed
- **Progress:** 100%
- **Effort:** 3h
- **Completed:** 2026-02-27
- **Description:** Create TypeORM migrations for shared infrastructure tables (tools, tool_pricing, proxies, workers) and SEO-specific tables (seo_campaigns, seo_sessions). Seed initial tool record.

## Key Insights
- Codebase uses raw SQL migrations via `MigrationInterface` (not auto-generated)
- PK type: `bigint` auto-increment (see wallet_transactions migration)
- Enums stored as `varchar` (not MySQL ENUM)
- All tables include `created_at`, `updated_at`, `deleted_at` (soft delete)
- Decimal money columns: `precision: 18, scale: 2`
- FK columns use `bigint` type matching PK
- Existing pattern: `Table`, `TableColumn`, `TableIndex` from TypeORM

## Requirements

### Functional
- 4 shared tables: `tools`, `tool_pricing`, `proxies`, `workers`
- 2 SEO tables: `seo_campaigns`, `seo_sessions`
- Seed: insert `seo-traffic` tool + 3 pricing variants (DIRECT, SOCIAL_REFER, GOOGLE_SEARCH)

### Non-functional
- Idempotent migrations (check `hasTable` before create)
- Proper down() for rollback
- Indexes on FK columns and frequently queried fields

## Architecture

```
Migration 1: create_shared_tools_tables
  → tools (slug unique index)
  → tool_pricing (tool_id FK index, composite index on [tool_id, variant])

Migration 2: create_shared_proxies_table
  → proxies (status index, country index)

Migration 3: create_shared_workers_table
  → workers (status index)

Migration 4: create_seo_campaigns_table
  → seo_campaigns (user_id index, tool_id index, status index)

Migration 5: create_seo_sessions_table
  → seo_sessions (campaign_id index, worker_id index, status index)

Seed: seo-traffic tool + 3 pricing variants
```

## Related Code Files

### Files to Create
- `src/db/migrations/{ts}-create_shared_tools_and_pricing_tables.ts`
- `src/db/migrations/{ts}-create_shared_proxies_table.ts`
- `src/db/migrations/{ts}-create_shared_workers_table.ts`
- `src/db/migrations/{ts}-create_seo_campaigns_table.ts`
- `src/db/migrations/{ts}-create_seo_sessions_table.ts`
- `src/db/seeds/seo-tool.seeder.ts`

### Files to Reference
- `src/db/migrations/1770456863712-update_wallets_and_create_wallet_tables.ts` — migration pattern
- `src/shared/baseEntity.entity.ts` — BaseEntity columns

## Implementation Steps

### 1. Migration: tools + tool_pricing

```sql
-- tools
id          BIGINT PK AUTO_INCREMENT
slug        VARCHAR(100) UNIQUE NOT NULL
name        VARCHAR(255) NOT NULL
description TEXT NULLABLE
is_active   TINYINT DEFAULT 1
created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE
deleted_at  DATETIME NULLABLE

-- tool_pricing
id          BIGINT PK AUTO_INCREMENT
tool_id     BIGINT NOT NULL (index)
variant     VARCHAR(50) NOT NULL
base_price  DECIMAL(18,2) NOT NULL DEFAULT 0
unit_price  DECIMAL(18,2) NOT NULL DEFAULT 0
is_active   TINYINT DEFAULT 1
created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE
deleted_at  DATETIME NULLABLE

INDEX: [tool_id, variant] composite unique
```

### 2. Migration: proxies

```sql
-- proxies
id          BIGINT PK AUTO_INCREMENT
host        VARCHAR(255) NOT NULL
port        INT NOT NULL
username    VARCHAR(255) NULLABLE
password    VARCHAR(255) NULLABLE
protocol    VARCHAR(10) NOT NULL DEFAULT 'http'   -- http/https/socks5
country     VARCHAR(10) NULLABLE
type        VARCHAR(20) NOT NULL DEFAULT 'datacenter'  -- residential/datacenter
status      VARCHAR(20) NOT NULL DEFAULT 'active'  -- active/inactive
fail_count  INT DEFAULT 0
last_used_at DATETIME NULLABLE
created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE
deleted_at  DATETIME NULLABLE

INDEX: status, country
```

### 3. Migration: workers

```sql
-- workers
id              BIGINT PK AUTO_INCREMENT
name            VARCHAR(255) NOT NULL
vps_ip          VARCHAR(45) NOT NULL
status          VARCHAR(20) NOT NULL DEFAULT 'offline'  -- online/offline/busy
max_threads     INT NOT NULL DEFAULT 3
current_threads INT NOT NULL DEFAULT 0
last_heartbeat  DATETIME NULLABLE
created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE
deleted_at      DATETIME NULLABLE

INDEX: status
```

### 4. Migration: seo_campaigns

```sql
-- seo_campaigns
id                  BIGINT PK AUTO_INCREMENT
user_id             BIGINT NOT NULL (index)
tool_id             BIGINT NOT NULL (index)
keyword             VARCHAR(500) NULLABLE
domain              VARCHAR(500) NOT NULL
traffic_type        VARCHAR(20) NOT NULL       -- DIRECT/SOCIAL_REFER/GOOGLE_SEARCH
referrer_source     VARCHAR(100) NULLABLE      -- only SOCIAL_REFER
total_sessions      INT NOT NULL
internal_clicks     INT NOT NULL DEFAULT 0
time_on_landing     INT NOT NULL DEFAULT 10    -- seconds
time_on_subpage     INT NOT NULL DEFAULT 10    -- seconds
device_type         VARCHAR(10) NOT NULL DEFAULT 'DESKTOP'  -- DESKTOP/MOBILE
status              VARCHAR(20) NOT NULL DEFAULT 'PENDING'
total_cost          DECIMAL(18,2) NOT NULL DEFAULT 0
completed_sessions  INT NOT NULL DEFAULT 0
failed_sessions     INT NOT NULL DEFAULT 0
created_at          DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at          DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE
deleted_at          DATETIME NULLABLE

INDEX: user_id, tool_id, status
```

### 5. Migration: seo_sessions

```sql
-- seo_sessions
id                    BIGINT PK AUTO_INCREMENT
campaign_id           BIGINT NOT NULL (index)
worker_id             BIGINT NULLABLE (index)
proxy_id              BIGINT NULLABLE
status                VARCHAR(20) NOT NULL DEFAULT 'QUEUED'  -- QUEUED/RUNNING/COMPLETED/FAILED
start_time            DATETIME NULLABLE
end_time              DATETIME NULLABLE
total_duration        INT NULLABLE              -- seconds
device_ua             VARCHAR(500) NULLABLE
browser_version       VARCHAR(50) NULLABLE
ip_used               VARCHAR(45) NULLABLE
google_page_found     INT NULLABLE
google_position_found INT NULLABLE
fallback_to_direct    TINYINT DEFAULT 0
referrer_used         VARCHAR(255) NULLABLE
pages_visited         INT DEFAULT 0
error_message         TEXT NULLABLE
cost                  DECIMAL(18,2) NOT NULL DEFAULT 0
created_at            DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE
deleted_at            DATETIME NULLABLE

INDEX: campaign_id, status
```

### 6. Seed: seo-traffic tool + pricing

```typescript
// Insert tool: { slug: 'seo-traffic', name: 'SEO Traffic Simulation', is_active: 1 }
// Insert 3 pricing variants:
//   { tool_id: <seo-traffic-id>, variant: 'DIRECT', base_price: 300, unit_price: 50 }
//   { tool_id: <seo-traffic-id>, variant: 'SOCIAL_REFER', base_price: 400, unit_price: 80 }
//   { tool_id: <seo-traffic-id>, variant: 'GOOGLE_SEARCH', base_price: 500, unit_price: 100 }
```

## Todo List
- [x] Create migration: tools + tool_pricing tables
- [x] Create migration: proxies table
- [x] Create migration: workers table
- [x] Create migration: seo_campaigns table
- [x] Create migration: seo_sessions table
- [x] Create seed: seo-traffic tool + pricing variants
- [x] Run migrations locally, verify tables
- [x] Run seed, verify data

## Success Criteria
- All 6 tables created with correct columns, types, indexes
- Migrations are idempotent (safe to re-run)
- down() properly drops tables
- Seed inserts seo-traffic tool with 3 pricing variants
- No FK constraints (follow existing pattern — app-level enforcement)

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| Timestamp collision with existing migrations | Use current timestamp, verify no conflicts |
| Column type mismatches | Follow existing wallet migration pattern exactly |

## Security Considerations
- proxy password stored as varchar (consider encryption in Phase 2 service layer)
- No sensitive data in migrations themselves

## Next Steps
- Phase 2: Create TypeORM entities + NestJS modules for these tables
