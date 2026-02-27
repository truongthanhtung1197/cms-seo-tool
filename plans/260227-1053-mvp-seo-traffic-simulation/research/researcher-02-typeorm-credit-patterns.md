# TypeORM + NestJS Credit/Wallet Patterns for SEO Tool

**Date:** 2026-02-27 | **Scope:** Entity design, pre-pay flow, migrations, MySQL patterns

---

## 1. Existing Codebase Patterns (Source of Truth)

From codebase audit:

- **BaseEntity**: `PrimaryGeneratedColumn`, `createdAt` (CURRENT_TIMESTAMP), `UpdateDateColumn`, `DeleteDateColumn` — all new entities MUST extend this.
- **Decimal**: `type: 'decimal', precision: 18, scale: 2` — use for balance/amount. Add `@Type(() => Number)` for TS deserialization.
- **Enums**: Project uses `type: 'varchar'` with TS enum (NOT MySQL native `ENUM`) — consistent, migration-safe.
- **Transactions**: `AbstractTransactionService.executeInTransaction()` wraps `QueryRunner` + `EntityManager`. Reuse pattern.
- **Pessimistic lock**: `lock: { mode: 'pessimistic_write' }` on wallet row before balance mutation — required for credit deduct.
- **Idempotency**: Check existing transaction before crediting (prevents double-credit on retry).
- **WalletTransaction**: Stores `balanceBefore` + `balanceAfter` + `referenceType` + `referenceId` — audit trail pattern.

---

## 2. Entity Schemas

### 2.1 Shared Tables

```typescript
// tools — registry of available tool types
@Entity('tools')
export class Tool extends BaseEntity {
  @Column({ unique: true }) slug: string;          // 'seo-traffic'
  @Column() name: string;
  @Column({ nullable: true }) description: string;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
}

// tool_pricing — per-tool cost matrix
@Entity('tool_pricing')
export class ToolPricing extends BaseEntity {
  @Column({ name: 'tool_id' }) toolId: number;
  @Column({ name: 'pricing_key' }) pricingKey: string;  // 'base_per_session', 'per_inner_click'
  @Column({ type: 'decimal', precision: 18, scale: 2 }) price: number;
  @Column({ nullable: true }) description: string;
  @ManyToOne(() => Tool) @JoinColumn({ name: 'tool_id' }) tool: Tool;
}

// proxies
@Entity('proxies')
export class Proxy extends BaseEntity {
  @Column() host: string;
  @Column() port: number;
  @Column({ nullable: true }) username: string;
  @Column({ nullable: true }) password: string;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @Column({ name: 'last_used_at', type: 'timestamp', nullable: true }) lastUsedAt: Date;
}

// workers
@Entity('workers')
export class Worker extends BaseEntity {
  @Column() name: string;
  @Column({ name: 'ip_address' }) ipAddress: string;
  @Column({ name: 'status', type: 'varchar', default: 'IDLE' }) status: string; // IDLE|BUSY|OFFLINE
  @Column({ name: 'last_heartbeat_at', type: 'timestamp', nullable: true }) lastHeartbeatAt: Date;
}
```

### 2.2 SEO Tool-Specific Tables

```typescript
export enum TrafficType { DIRECT = 'DIRECT', SOCIAL_REFER = 'SOCIAL_REFER', GOOGLE_SEARCH = 'GOOGLE_SEARCH' }
export enum DeviceType  { DESKTOP = 'DESKTOP', MOBILE = 'MOBILE' }
export enum CampaignStatus { PENDING = 'PENDING', RUNNING = 'RUNNING', COMPLETED = 'COMPLETED', CANCELLED = 'CANCELLED', FAILED = 'FAILED' }
export enum SessionStatus  { QUEUED = 'QUEUED', RUNNING = 'RUNNING', COMPLETED = 'COMPLETED', FAILED = 'FAILED' }

@Entity('seo_campaigns')
export class SeoCampaign extends BaseEntity {
  @Column({ name: 'user_id' })    userId: number;
  @Column({ name: 'tool_id' })    toolId: number;
  @Column()                        keyword: string;
  @Column()                        domain: string;
  @Column({ name: 'traffic_type', type: 'varchar' })  trafficType: TrafficType;
  @Column({ name: 'device_type',  type: 'varchar' })  deviceType: DeviceType;
  @Column({ name: 'total_sessions' })                  totalSessions: number;
  @Column({ name: 'home_time_seconds' })               homeTimeSeconds: number;
  @Column({ name: 'inner_clicks', default: 0 })        innerClicks: number;
  @Column({ name: 'inner_time_seconds', default: 0 })  innerTimeSeconds: number;
  @Column({ name: 'status', type: 'varchar', default: CampaignStatus.PENDING }) status: CampaignStatus;

  // Credit fields (decimal for precision)
  @Column({ name: 'total_cost', type: 'decimal', precision: 18, scale: 2 })   totalCost: number;
  @Column({ name: 'refunded_amount', type: 'decimal', precision: 18, scale: 2, default: 0 }) refundedAmount: number;

  @ManyToOne(() => User)   @JoinColumn({ name: 'user_id' }) user: User;
  @ManyToOne(() => Tool)   @JoinColumn({ name: 'tool_id' }) tool: Tool;
  @OneToMany(() => SeoSession, s => s.campaign) sessions: SeoSession[];
}

@Entity('seo_sessions')
export class SeoSession extends BaseEntity {
  @Column({ name: 'campaign_id' })  campaignId: number;
  @Column({ name: 'worker_id', nullable: true }) workerId: number;
  @Column({ name: 'proxy_id', nullable: true })  proxyId: number;
  @Column({ name: 'status', type: 'varchar', default: SessionStatus.QUEUED }) status: SessionStatus;
  @Column({ name: 'session_cost', type: 'decimal', precision: 18, scale: 2 }) sessionCost: number;
  @Column({ name: 'error_message', nullable: true }) errorMessage: string;
  @Column({ name: 'started_at',  type: 'timestamp', nullable: true }) startedAt: Date;
  @Column({ name: 'finished_at', type: 'timestamp', nullable: true }) finishedAt: Date;

  @ManyToOne(() => SeoCampaign) @JoinColumn({ name: 'campaign_id' }) campaign: SeoCampaign;
  @ManyToOne(() => Worker, { nullable: true }) @JoinColumn({ name: 'worker_id' }) worker: Worker;
  @ManyToOne(() => Proxy,  { nullable: true }) @JoinColumn({ name: 'proxy_id'  }) proxy: Proxy;
}
```

---

## 3. Pre-Pay Credit Flow

```
createCampaign(dto):
  1. Load tool_pricing rows for toolId
  2. cost = baseCostPerSession * totalSessions + perClickCost * innerClicks * totalSessions
  3. executeInTransaction:
     a. wallet = findOne(Wallet, { userId }, { lock: pessimistic_write })
     b. if wallet.balance < cost → throw InsufficientBalanceException
     c. wallet.balance -= cost
     d. save(wallet)
     e. create WalletTransaction { type: CAMPAIGN_CHARGE, referenceType: SEO_CAMPAIGN, amount: cost }
     f. create SeoCampaign { totalCost: cost, status: PENDING }
     g. create N SeoSession rows { status: QUEUED, sessionCost: perSessionCost }
     h. push jobs to BullMQ queue
```

### Session Fail Refund

```
onSessionFailed(sessionId):
  executeInTransaction:
    session = findOne(SeoSession, sessionId, { lock: pessimistic_write })
    session.status = FAILED
    wallet = findOne(Wallet, { userId: campaign.userId }, { lock: pessimistic_write })
    wallet.balance += session.sessionCost
    create WalletTransaction { type: CAMPAIGN_REFUND, referenceType: SEO_SESSION, referenceId: sessionId }
    campaign.refundedAmount += session.sessionCost
```

---

## 4. Decimal Precision — Avoid Float Issues

```typescript
// WRONG: JS float arithmetic
wallet.balance = wallet.balance + amount;

// RIGHT: parse via Number(), arithmetic on JS numbers is fine for 2dp VND/credit
const balanceBefore = Number(wallet.balance);  // coerce from MySQL decimal string
const balanceAfter = balanceBefore + Number(amount);
wallet.balance = balanceAfter;

// Column definition (matches existing pattern)
@Column({ type: 'decimal', precision: 18, scale: 2 }) balance: number;
@Type(() => Number) // class-transformer
```

MySQL DECIMAL(18,2) → TypeORM returns string by default → always `Number()` wrap before arithmetic.

---

## 5. Enum Columns — varchar Pattern (Match Codebase)

```typescript
// DO NOT use MySQL native enum (migration pain on ALTER)
@Column({ name: 'traffic_type', type: 'varchar' })
trafficType: TrafficType;

// For status with default:
@Column({ name: 'status', type: 'varchar', default: CampaignStatus.PENDING })
status: CampaignStatus;
```

Codebase consistently uses `type: 'varchar'` — not `type: 'enum'` — avoids MySQL `ALTER TABLE` cost on enum changes.

---

## 6. Migration Pattern (MySQL)

```typescript
// src/database/migrations/TIMESTAMP-seo-traffic-tables.ts
export class SeoTrafficTables1709000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE tools (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        description TEXT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    // Seed initial tool
    await queryRunner.query(`INSERT INTO tools (slug, name) VALUES ('seo-traffic', 'SEO Traffic Simulation')`);

    await queryRunner.query(`
      CREATE TABLE tool_pricing (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        tool_id INT NOT NULL,
        pricing_key VARCHAR(64) NOT NULL,
        price DECIMAL(18,2) NOT NULL,
        description VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL,
        FOREIGN KEY (tool_id) REFERENCES tools(id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    // ... proxies, workers, seo_campaigns, seo_sessions tables
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS seo_sessions`);
    await queryRunner.query(`DROP TABLE IF EXISTS seo_campaigns`);
    // ...
  }
}
```

---

## 7. WalletTransaction Extension

Add new types to wallet constants (no DB change needed — varchar column):

```typescript
export enum WALLET_TRANSACTION_TYPE {
  ORDER_COMPLETED = 'ORDER_COMPLETED',
  WITHDRAWAL = 'WITHDRAWAL',
  CAMPAIGN_CHARGE = 'CAMPAIGN_CHARGE',   // deduct on campaign creation
  CAMPAIGN_REFUND = 'CAMPAIGN_REFUND',   // refund on session failure
}

export enum WALLET_REFERENCE_TYPE {
  ORDER = 'ORDER',
  WITHDRAWAL_REQUEST = 'WITHDRAWAL_REQUEST',
  SEO_CAMPAIGN = 'SEO_CAMPAIGN',
  SEO_SESSION = 'SEO_SESSION',
}
```

---

## 8. FK Relationship Summary

| FK | From → To | Column |
|---|---|---|
| campaign→user | seo_campaigns.user_id → users.id | |
| campaign→tool | seo_campaigns.tool_id → tools.id | |
| session→campaign | seo_sessions.campaign_id → seo_campaigns.id | CASCADE DELETE |
| session→worker | seo_sessions.worker_id → workers.id | NULLABLE |
| session→proxy | seo_sessions.proxy_id → proxies.id | NULLABLE |
| pricing→tool | tool_pricing.tool_id → tools.id | |

---

## Unresolved Questions

1. **Credit unit**: Is credit denominated in VND (same as wallet) or separate credit points? PRD unclear — assuming VND for simplest integration.
2. **Partial refund scope**: Refund per failed session or only if all sessions fail? Need business rule clarification.
3. **tool_pricing granularity**: Does SOCIAL_REFER cost differ by referrer source (Facebook vs TikTok)? If yes, `pricing_key` must encode source.
4. **migration runner**: Is there an existing `npm run migration:run` script or does team apply raw SQL? No migration files found in codebase.
