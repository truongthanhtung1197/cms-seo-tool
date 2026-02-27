# Phase 2: Shared Modules (Tool, Pricing, Proxy, Worker)

## Context Links
- [PRD v2.1 Section 8, 10](../../docs/SEO_Traffic_Simulation_PRD.md)
- [Phase 1: DB Migrations](./phase-01-database-migrations.md)
- [plan.md](./plan.md)

## Overview
- **Priority:** P1
- **Status:** completed
- **Progress:** 100%
- **Effort:** 5h
- **Completed:** 2026-02-27
- **Description:** Create 4 shared NestJS modules (tool, tool-pricing, proxy, worker) with entities, DTOs, services, controllers. These are infrastructure modules reusable by future tools.

## Key Insights
- Follow existing module pattern: entity extends BaseEntity, TypeOrmModule.forFeature, controller + service
- Use `@Roles(ROLE.SUPER_ADMIN)` for admin-only endpoints
- All existing controllers use `@ApiTags`, `@ApiBearerAuth` decorators
- Swagger docs at `/api/v1/docs`, global prefix `/api/v1`
- Entities use `@Expose()` + `class-transformer` for serialization
- Enums as varchar, not MySQL ENUM type

## Requirements

### Functional
- **Tool module:** GET list, PATCH toggle active (admin only)
- **Tool-pricing module:** Full CRUD nested under `/tools/:toolId/pricing` (admin only)
- **Proxy module:** Full CRUD + bulk import (admin only)
- **Worker module:** GET list, GET worker sessions (admin only, read-only from API side)

### Non-functional
- Pagination on list endpoints (page, limit, sortBy, sortOrder)
- Soft delete on all entities
- Input validation via class-validator

## Architecture

```
src/tool/
  ├── entities/tool.entity.ts
  ├── dto/update-tool.dto.ts
  ├── tool.controller.ts
  ├── tool.service.ts
  └── tool.module.ts

src/tool-pricing/
  ├── entities/tool-pricing.entity.ts
  ├── dto/create-tool-pricing.dto.ts
  ├── dto/update-tool-pricing.dto.ts
  ├── dto/get-tool-pricing.dto.ts
  ├── tool-pricing.controller.ts
  ├── tool-pricing.service.ts
  └── tool-pricing.module.ts

src/proxy/
  ├── entities/proxy.entity.ts
  ├── dto/create-proxy.dto.ts
  ├── dto/update-proxy.dto.ts
  ├── dto/get-proxies.dto.ts
  ├── dto/bulk-create-proxy.dto.ts
  ├── proxy.controller.ts
  ├── proxy.service.ts
  └── proxy.module.ts

src/worker/
  ├── entities/worker.entity.ts
  ├── dto/get-workers.dto.ts
  ├── worker.controller.ts
  ├── worker.service.ts
  └── worker.module.ts
```

## Related Code Files

### Files to Create
- All files listed in Architecture above (4 modules, ~20 files)

### Files to Modify
- `src/app.module.ts` — import ToolModule, ToolPricingModule, ProxyModule, WorkerModule
- `src/shared/constants/wallet.constant.ts` — add CAMPAIGN_CHARGE, CAMPAIGN_REFUND to enums (prep for Phase 3)

### Files to Reference
- `src/wallet/wallet.module.ts` — module pattern
- `src/wallet/entities/wallet.entity.ts` — entity pattern
- `src/wallet/wallet.service.ts` — service pattern
- `src/auth/decorators/roles.decorator.ts` — @Roles usage
- `src/role/role.constant.ts` — ROLE enum

## Implementation Steps

### 1. Tool Entity + Module

```typescript
// src/tool/entities/tool.entity.ts
@Entity('tools')
export class Tool extends BaseEntity {
  @Column({ name: 'slug', type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'is_active', type: 'tinyint', default: 1 })
  isActive: boolean;

  @OneToMany(() => ToolPricing, (tp) => tp.tool)
  pricing: ToolPricing[];
}
```

Controller endpoints:
- `GET /tools` — list all tools (admin, paginated)
- `PATCH /tools/:id` — update is_active, name, description

### 2. Tool-Pricing Entity + Module

```typescript
// src/tool-pricing/entities/tool-pricing.entity.ts
@Entity('tool_pricing')
export class ToolPricing extends BaseEntity {
  @Column({ name: 'tool_id', type: 'bigint' })
  toolId: number;

  @Column({ name: 'variant', type: 'varchar', length: 50 })
  variant: string;

  @Column({ name: 'base_price', type: 'decimal', precision: 18, scale: 2, default: 0 })
  @Type(() => Number)
  basePrice: number;

  @Column({ name: 'unit_price', type: 'decimal', precision: 18, scale: 2, default: 0 })
  @Type(() => Number)
  unitPrice: number;

  @Column({ name: 'is_active', type: 'tinyint', default: 1 })
  isActive: boolean;

  @ManyToOne(() => Tool, (tool) => tool.pricing)
  @JoinColumn({ name: 'tool_id' })
  tool: Tool;
}
```

Controller endpoints (nested under `/tools/:toolId/pricing`):
- `GET /tools/:toolId/pricing` — list pricing for tool
- `POST /tools/:toolId/pricing` — create pricing variant
- `PATCH /tools/:toolId/pricing/:id` — update pricing
- `DELETE /tools/:toolId/pricing/:id` — soft delete

### 3. Proxy Entity + Module

```typescript
// src/proxy/entities/proxy.entity.ts
@Entity('proxies')
export class Proxy extends BaseEntity {
  @Column({ name: 'host', type: 'varchar', length: 255 })
  host: string;

  @Column({ name: 'port', type: 'int' })
  port: number;

  @Column({ name: 'username', type: 'varchar', length: 255, nullable: true })
  username: string | null;

  @Column({ name: 'password', type: 'varchar', length: 255, nullable: true })
  password: string | null;

  @Column({ name: 'protocol', type: 'varchar', length: 10, default: 'http' })
  protocol: string;  // http | https | socks5

  @Column({ name: 'country', type: 'varchar', length: 10, nullable: true })
  country: string | null;

  @Column({ name: 'type', type: 'varchar', length: 20, default: 'datacenter' })
  type: string;  // residential | datacenter

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'active' })
  status: string;  // active | inactive

  @Column({ name: 'fail_count', type: 'int', default: 0 })
  failCount: number;

  @Column({ name: 'last_used_at', type: 'datetime', nullable: true })
  lastUsedAt: Date | null;
}
```

Controller endpoints:
- `POST /proxies` — create single proxy
- `POST /proxies/bulk` — bulk import (array of proxies)
- `GET /proxies` — list (paginated, filter by status/country/protocol)
- `PATCH /proxies/:id` — update proxy
- `DELETE /proxies/:id` — soft delete

Service method needed by workers (Phase 4):
- `getRandomActiveProxy()` — pick random active proxy, update last_used_at

### 4. Worker Entity + Module

```typescript
// src/worker/entities/worker.entity.ts
@Entity('workers')
export class Worker extends BaseEntity {
  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  @Column({ name: 'vps_ip', type: 'varchar', length: 45 })
  vpsIp: string;

  @Column({ name: 'status', type: 'varchar', length: 20, default: 'offline' })
  status: string;  // online | offline | busy

  @Column({ name: 'max_threads', type: 'int', default: 3 })
  maxThreads: number;

  @Column({ name: 'current_threads', type: 'int', default: 0 })
  currentThreads: number;

  @Column({ name: 'last_heartbeat', type: 'datetime', nullable: true })
  lastHeartbeat: Date | null;
}
```

Controller endpoints:
- `GET /workers` — list workers (admin)
- `GET /workers/:id/sessions` — active sessions on worker (admin)

### 5. Update wallet.constant.ts (prep for Phase 3)

Add to WALLET_TRANSACTION_TYPE:
```typescript
CAMPAIGN_CHARGE = 'CAMPAIGN_CHARGE',
CAMPAIGN_REFUND = 'CAMPAIGN_REFUND',
```

Add to WALLET_REFERENCE_TYPE:
```typescript
SEO_CAMPAIGN = 'SEO_CAMPAIGN',
SEO_SESSION = 'SEO_SESSION',
```

### 6. Register modules in app.module.ts

Import ToolModule, ToolPricingModule, ProxyModule, WorkerModule.

## Todo List
- [x] Create Tool entity, DTO, service, controller, module
- [x] Create ToolPricing entity, DTOs, service, controller, module
- [x] Create Proxy entity, DTOs (including bulk), service, controller, module
- [x] Create Worker entity, DTO, service, controller, module
- [x] Add wallet constant enums for campaign charge/refund
- [x] Register all 4 modules in app.module.ts
- [x] Verify all endpoints appear in Swagger
- [x] Test CRUD operations for each module

## Success Criteria
- All 4 modules registered and loading without errors
- Swagger shows all endpoints under correct tags
- CRUD operations work for tools, pricing, proxies
- Workers list endpoint returns data
- Proxy bulk import accepts array and creates records
- Wallet constants extended for Phase 3 integration

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| BullModule.forRoot conflict (already in ServiceModule) | Move BullModule.forRoot to app.module.ts or a shared QueueConfigModule in Phase 4 |
| Entity name collision (Worker vs NestJS Worker) | Use full import path, avoid namespace collision |

## Security Considerations
- All endpoints require JWT auth + SUPER_ADMIN role
- Proxy passwords stored as plaintext in DB (acceptable for admin-managed infra proxies)
- Worker endpoints are read-only from API side

## Next Steps
- Phase 3: SEO API modules (campaign, session, queue) using these shared entities
