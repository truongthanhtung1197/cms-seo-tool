# Implementation Guide

**Last Updated:** 2026-02-27 | **Version:** 2.0

## Quick Start

### Prerequisites
- Node.js v18+
- MySQL 8.0+
- Redis 6.0+
- Docker (optional)

### Setup API Server

```bash
# 1. Clone and install
git clone <repo>
cd cms-seo-tool
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your database, Redis, and JWT settings

# 3. Run migrations
npm run migration:run

# 4. Seed initial data (tools, pricing)
npm run seed:run -- --name InitialSeeder

# 5. Start API server
npm run start
# Or with watch mode:
npm run start:dev
```

### Setup Worker Microservice

```bash
# 1. Navigate to worker directory
cd worker

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with Redis host (via VPN), worker ID, concurrency

# 4. Start worker
npm run start
# Or with watch mode:
npm run start:dev
```

### Verify Setup

```bash
# Check API health
curl http://localhost:3000/health

# Check worker is connected to Redis
redis-cli info stats | grep connected_clients

# Create test campaign (requires auth token)
curl -X POST http://localhost:3000/api/seo-campaign/create \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "toolId": 1,
    "domain": "example.com",
    "trafficType": "DIRECT",
    "totalSessions": 5,
    "internalClicks": 1,
    "timeOnLanding": 10,
    "timeOnSubpage": 5,
    "deviceType": "DESKTOP"
  }'
```

## Database Setup

### 1. Create Database

```bash
mysql -u root -p

CREATE DATABASE cms_seo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'cms_user'@'localhost' IDENTIFIED BY 'password';
GRANT ALL PRIVILEGES ON cms_seo.* TO 'cms_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Run Migrations

```bash
# Create new migration
npm run migration:create -- --name AddNewTable

# Run all pending migrations
npm run migration:run

# Revert last migration
npm run migration:revert
```

### 3. Seed Initial Data

Create `src/db/seeders/initial-seeder.ts`:

```typescript
import { Seeder } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { Tool } from '../entities/tool.entity';
import { ToolPricing } from '../entities/tool-pricing.entity';

export class InitialSeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    const toolRepo = dataSource.getRepository(Tool);
    const pricingRepo = dataSource.getRepository(ToolPricing);

    // Create tool
    const tool = await toolRepo.save({
      name: 'SEO Traffic',
      description: 'Organic SEO traffic simulation',
      active: true,
    });

    // Create pricing
    const trafficTypes = ['DIRECT', 'GOOGLE_SEARCH', 'SOCIAL_REFER'];
    const prices = [
      { type: 'DIRECT', base: 300, unit: 50 },
      { type: 'GOOGLE_SEARCH', base: 500, unit: 100 },
      { type: 'SOCIAL_REFER', base: 400, unit: 80 },
    ];

    for (const price of prices) {
      await pricingRepo.save({
        toolId: tool.id,
        trafficType: price.type,
        basePrice: price.base,
        unitPrice: price.unit,
        active: true,
      });
    }

    console.log('Seeding completed');
  }
}
```

Run:
```bash
npm run seed:run -- --name InitialSeeder
```

## Environment Configuration

### API Server (.env)

```env
# Database
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_NAME=cms_seo
DATABASE_USER=cms_user
DATABASE_PASSWORD=secure_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=redis_password (optional)

# JWT
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRATION=24h

# Application
NODE_ENV=development
APP_PORT=3000
API_PREFIX=/api

# Wallet
WALLET_SYSTEM_ENABLED=true
CURRENCY=USD

# Logging
LOG_LEVEL=debug
```

### Worker (.env)

```env
# Redis (must reach API's Redis via VPN)
REDIS_HOST=api-redis.vpn
REDIS_PORT=6379
REDIS_PASSWORD=redis_password

# Worker Configuration
WORKER_ID=worker-001
WORKER_CONCURRENCY=3
WORKER_LOCK_DURATION=300000
WORKER_MAX_STALLED=2

# Browser
HEADLESS_MODE=true
BROWSER_TIMEOUT=60000

# Environment
NODE_ENV=production
LOG_LEVEL=info
```

## Key Module Setup

### 1. SeoCampaign Module

**File:** `src/seo-campaign/seo-campaign.module.ts`

```typescript
import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeoCampaign } from './entities/seo-campaign.entity';
import { SeoSession } from 'src/seo-session/entities/seo-session.entity';
import { SeoCampaignService } from './seo-campaign.service';
import { SeoCampaignController } from './seo-campaign.controller';
import { SeoCampaignReconcileCron } from './seo-campaign-reconcile.cron';
import { SeoSessionModule } from 'src/seo-session/seo-session.module';
import { SeoQueueModule } from 'src/seo-queue/seo-queue.module';
import { ProxyModule } from 'src/proxy/proxy.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SeoCampaign, SeoSession, Tool, ToolPricing, Wallet]),
    SeoSessionModule,
    forwardRef(() => SeoQueueModule),
    ProxyModule,
  ],
  controllers: [SeoCampaignController],
  providers: [SeoCampaignService, SeoCampaignReconcileCron],
  exports: [SeoCampaignService],
})
export class SeoCampaignModule {}
```

### 2. SeoQueue Module (BullMQ)

**File:** `src/seo-queue/seo-queue.module.ts`

```typescript
import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SeoQueueService } from './seo-queue.service';
import { SeoSessionModule } from 'src/seo-session/seo-session.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'SEO_QUEUE',
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
      },
    }),
    forwardRef(() => SeoSessionModule),
  ],
  providers: [SeoQueueService],
  exports: [SeoQueueService],
})
export class SeoQueueModule {}
```

### 3. Worker Module

**File:** `worker/src/worker-processor/worker-processor.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { BrowserModule } from '../browser/browser.module';
import { WorkerProcessorService } from './worker-processor.service';
import { WorkerHeartbeatService } from './worker-heartbeat.service';

@Module({
  imports: [BrowserModule],
  providers: [WorkerProcessorService, WorkerHeartbeatService],
})
export class WorkerProcessorModule {}
```

## API Integration Examples

### Create Campaign

```bash
curl -X POST http://localhost:3000/api/seo-campaign/create \
  -H "Authorization: Bearer {JWT_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "toolId": 1,
    "keyword": "best seo tools",
    "domain": "example.com",
    "trafficType": "GOOGLE_SEARCH",
    "totalSessions": 50,
    "internalClicks": 3,
    "timeOnLanding": 30,
    "timeOnSubpage": 20,
    "deviceType": "DESKTOP"
  }'
```

**Response:**
```json
{
  "id": 1,
  "userId": 10,
  "toolId": 1,
  "status": "RUNNING",
  "totalCost": 25000,
  "totalSessions": 50,
  "completedSessions": 0,
  "createdAt": "2026-02-27T10:00:00Z"
}
```

### Get Campaign Details

```bash
curl -X GET http://localhost:3000/api/seo-campaign/1 \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

### List Campaign Sessions

```bash
curl -X GET http://localhost:3000/api/seo-campaign/1/sessions?page=1&limit=20 \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

### Pause Campaign

```bash
curl -X PATCH http://localhost:3000/api/seo-campaign/1/pause \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

### Cancel Campaign (with refund)

```bash
curl -X DELETE http://localhost:3000/api/seo-campaign/1/cancel \
  -H "Authorization: Bearer {JWT_TOKEN}"
```

### Admin: Create Pricing

```bash
curl -X POST http://localhost:3000/api/admin/tool-pricing \
  -H "Authorization: Bearer {ADMIN_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "toolId": 1,
    "trafficType": "DIRECT",
    "basePrice": 300,
    "unitPrice": 50
  }'
```

### Admin: List Workers

```bash
curl -X GET http://localhost:3000/api/admin/worker \
  -H "Authorization: Bearer {ADMIN_TOKEN}"
```

## Testing

### Unit Tests

```bash
# Run all unit tests
npm run test

# Run with coverage
npm run test:cov

# Run specific test file
npm run test -- src/seo-campaign/seo-campaign.service.spec.ts

# Run in watch mode
npm run test:watch
```

### Integration Tests

```bash
# Run integration tests
npm run test:e2e

# Run specific e2e test
npm run test:e2e -- seo-campaign.e2e-spec.ts
```

### Example Unit Test

```typescript
// src/seo-campaign/seo-campaign.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SeoCampaignService } from './seo-campaign.service';
import { SeoCampaign } from './entities/seo-campaign.entity';

describe('SeoCampaignService', () => {
  let service: SeoCampaignService;
  let mockRepo: any;

  beforeEach(async () => {
    mockRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeoCampaignService,
        {
          provide: getRepositoryToken(SeoCampaign),
          useValue: mockRepo,
        },
      ],
    }).compile();

    service = module.get<SeoCampaignService>(SeoCampaignService);
  });

  it('should create campaign with correct cost', async () => {
    const dto = {
      toolId: 1,
      domain: 'example.com',
      trafficType: 'DIRECT',
      totalSessions: 50,
      internalClicks: 3,
      timeOnLanding: 30,
      timeOnSubpage: 20,
      deviceType: 'DESKTOP',
    };

    const expected = {
      id: 1,
      ...dto,
      totalCost: 50 * (300 + 3 * 50), // basePrice 300, unitPrice 50
      status: 'RUNNING',
    };

    mockRepo.create.mockReturnValue(expected);
    mockRepo.save.mockResolvedValue(expected);

    const result = await service.create(1, dto);
    expect(result.totalCost).toBe(22500);
  });
});
```

## Deployment

### Docker Deployment

**API Server Dockerfile:**

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY dist ./dist

EXPOSE 3000

CMD ["node", "dist/main.js"]
```

**Build & Run:**

```bash
# Build image
docker build -t cms-seo-api:latest .

# Run container
docker run -d \
  -p 3000:3000 \
  -e DATABASE_HOST=mysql \
  -e REDIS_HOST=redis \
  --name seo-api \
  cms-seo-api:latest
```

**Docker Compose:**

```yaml
version: '3.8'

services:
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: root_pass
      MYSQL_DATABASE: cms_seo
      MYSQL_USER: cms_user
      MYSQL_PASSWORD: user_pass
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_HOST: mysql
      DATABASE_USER: cms_user
      DATABASE_PASSWORD: user_pass
      REDIS_HOST: redis
    depends_on:
      - mysql
      - redis

  worker:
    build: ./worker
    environment:
      REDIS_HOST: redis
      WORKER_ID: worker-001
      WORKER_CONCURRENCY: 3
    depends_on:
      - redis

volumes:
  mysql_data:
  redis_data:
```

Run:
```bash
docker-compose up -d
```

### PM2 Deployment

**API Server (ecosystem.config.js):**

```javascript
module.exports = {
  apps: [
    {
      name: 'seo-api',
      script: './dist/main.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
```

**Start:**

```bash
npm run build
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## Monitoring & Logs

### Application Logs

```bash
# Tail logs (PM2)
pm2 logs seo-api

# View logs (Docker)
docker logs -f seo-api

# Search logs
grep "ERROR" logs/error.log
```

### Worker Health

```bash
# Check worker status
redis-cli get worker:worker-001:heartbeat

# List all workers
redis-cli keys "worker:*:heartbeat"
```

### Queue Status

```bash
# Check queue length
redis-cli LLEN bull:SEO_QUEUE:

# View job details
redis-cli HGETALL bull:SEO_QUEUE:{jobId}
```

### Database Health

```bash
# Check connection
mysql -h localhost -u cms_user -p cms_seo -e "SELECT 1;"

# View table sizes
SELECT table_name, ROUND(((data_length + index_length) / 1024 / 1024), 2) AS size_mb
FROM information_schema.tables
WHERE table_schema = 'cms_seo';
```

## Troubleshooting

### Common Issues

**Issue: "Insufficient balance" error**
```
Solution: Check user's wallet balance
SELECT balance FROM wallets WHERE user_id = {userId};
```

**Issue: Jobs stuck in queue**
```
Solution: Check worker connectivity
redis-cli ping
redis-cli get worker:{workerId}:heartbeat
Check worker logs for errors
```

**Issue: Campaign not progressing**
```
Solution: Check campaign reconciliation cron ran
SELECT * FROM seo_campaigns WHERE status = 'RUNNING' AND updated_at < DATE_SUB(NOW(), INTERVAL 1 HOUR);
Manually trigger reconciliation cron if needed
```

**Issue: Browser automation timeout**
```
Solution: Increase BROWSER_TIMEOUT in worker .env
Increase WORKER_LOCK_DURATION
Check worker system resources (RAM, CPU)
```

**Issue: Proxy connection failures**
```
Solution: Test proxy connectivity manually
curl -x {proxy_host}:{proxy_port} https://example.com
Mark failed proxies as inactive
Verify proxy credentials are correct
```

## Performance Tuning

### Database Optimization

```sql
-- Add indexes on frequently queried columns
CREATE INDEX idx_seo_campaigns_user_id ON seo_campaigns(user_id);
CREATE INDEX idx_seo_campaigns_status ON seo_campaigns(status);
CREATE INDEX idx_seo_campaigns_created_at ON seo_campaigns(created_at);
CREATE INDEX idx_seo_sessions_campaign_id ON seo_sessions(campaign_id);
CREATE INDEX idx_seo_sessions_status ON seo_sessions(status);
```

### Redis Optimization

```bash
# Monitor Redis memory usage
redis-cli INFO memory

# Set max memory policy
redis-cli CONFIG SET maxmemory-policy allkeys-lru
redis-cli CONFIG SET maxmemory 4gb

# Monitor connected clients
redis-cli INFO clients
```

### Worker Optimization

Adjust `WORKER_CONCURRENCY` based on VPS specs:
- 2 vCPU, 4GB RAM → 3 concurrent jobs
- 4 vCPU, 8GB RAM → 5 concurrent jobs
- 8 vCPU, 16GB RAM → 8-10 concurrent jobs

Monitor per-job memory:
```bash
top -p {worker_pid}
```

## Version Control

### Git Workflow

```bash
# Feature branch
git checkout -b feature/seo-campaign-improvements

# Make changes, commit
git commit -m "feat: add campaign scheduling"

# Push and create PR
git push origin feature/seo-campaign-improvements

# After review and approval, merge to main
git checkout main
git merge feature/seo-campaign-improvements
git push origin main
```

### Pre-commit Checks

```bash
# Lint
npm run lint

# Format
npm run format

# Test
npm run test
```

## Additional Resources

- [NestJS Documentation](https://docs.nestjs.com/)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [TypeORM Documentation](https://typeorm.io/)
- [Puppeteer Documentation](https://pptr.dev/)
- [MySQL Documentation](https://dev.mysql.com/doc/)
- [Redis Documentation](https://redis.io/docs/)
