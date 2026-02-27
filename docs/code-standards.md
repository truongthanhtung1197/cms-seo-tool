# Code Standards & Implementation Guidelines

**Last Updated:** 2026-02-27 | **Version:** 2.0

## Project Structure

### API Server (`src/`)

```
src/
├── app.module.ts                          # Root module
├── main.ts                                # Entry point
├── shared/
│   ├── baseEntity.entity.ts               # Base entity with id, timestamps
│   ├── pagination.dto.ts                  # Pagination helpers
│   └── decorators/                        # Custom decorators
├── auth/                                  # Authentication
├── wallet/                                # Credit/payment system
├── seo-campaign/                          # SEO campaign management
│   ├── seo-campaign.module.ts
│   ├── seo-campaign.controller.ts
│   ├── seo-campaign.service.ts
│   ├── seo-campaign-reconcile.cron.ts    # Hourly reconciliation job
│   ├── dto/
│   │   ├── create-seo-campaign.dto.ts
│   │   └── update-seo-campaign.dto.ts
│   ├── entities/
│   │   └── seo-campaign.entity.ts
│   └── ...
├── seo-session/                           # Session result tracking
│   ├── seo-session.module.ts
│   ├── seo-session.service.ts
│   ├── entities/
│   │   └── seo-session.entity.ts
│   └── ...
├── seo-queue/                             # BullMQ producer & listener
│   ├── seo-queue.module.ts
│   ├── seo-queue.service.ts
│   └── ...
├── tool/                                  # Tool management
├── tool-pricing/                          # Dynamic pricing
├── proxy/                                 # Proxy pool management
├── worker/                                # VPS worker registry
├── seo-worker/                            # Worker management endpoints
├── user/                                  # User accounts
├── db/                                    # Database configuration
├── file/                                  # File storage
├── order/                                 # Orders (legacy CRM)
├── service/                               # Services (legacy CRM)
└── ... (other CRM modules)
```

### Worker Microservice (`worker/src/`)

```
worker/src/
├── main.ts                                # Entry point
├── app.module.ts                          # Root module
├── worker-processor/
│   ├── worker-processor.module.ts
│   ├── worker-processor.service.ts        # BullMQ job handler
│   ├── worker-heartbeat.service.ts        # Health check cron
│   └── ...
├── browser/
│   ├── browser.module.ts
│   ├── browser-factory.service.ts         # Puppeteer setup
│   ├── on-page-behavior.service.ts        # Human-like simulation
│   └── ...
├── flows/
│   ├── flow.types.ts                      # Type definitions
│   ├── google-search.flow.ts              # Google Search implementation
│   ├── direct.flow.ts                     # Direct traffic implementation
│   ├── social-refer.flow.ts               # Social referral implementation
│   └── ...
├── interfaces/
│   └── seo-job.interface.ts               # Job data structures
├── constants/
│   ├── user-agents.constant.ts            # Desktop & mobile UAs
│   ├── screen-profiles.constant.ts        # Device screen sizes
│   ├── social-referrers.constant.ts       # Social media referrers
│   ├── delay-presets.constant.ts          # Human-like timing
│   └── ...
└── utils/
    ├── fingerprint-generator.ts           # Random fingerprint creation
    ├── random-utils.ts                    # Random helpers
    └── ...
```

## Naming Conventions

### Files & Folders
- **Kebab-case** for all filenames (TypeScript/JavaScript)
- **Descriptive names** that clearly indicate purpose
- **Pattern:** `{entity-name}.{type}.ts`

Examples:
- `seo-campaign.entity.ts` → Entity definition
- `seo-campaign.controller.ts` → HTTP controller
- `seo-campaign.service.ts` → Business logic
- `create-seo-campaign.dto.ts` → Data transfer object
- `seo-campaign-reconcile.cron.ts` → Scheduled task
- `browser-factory.service.ts` → Factory pattern service
- `on-page-behavior.service.ts` → Behavior simulation
- `google-search.flow.ts` → Traffic flow implementation

### Variables & Functions
- **camelCase** for variables and functions
- **UPPER_SNAKE_CASE** for constants
- **PascalCase** for classes and interfaces

Examples:
```typescript
// Variables
const campaignId = 123;
let sessionCount = 0;
const proxy = {...};

// Functions
async function createCampaign(dto: CreateSeoCampaignDto) {}
const generateFingerprint = (deviceType: string) => {};

// Constants
const SEO_QUEUE_NAME = 'SEO_QUEUE';
const WORKER_CONCURRENCY = 3;
const PROXY_FAIL_THRESHOLD = 5;

// Classes & Interfaces
class SeoCampaignService {}
interface SeoJobData {}
type TrafficType = 'DIRECT' | 'GOOGLE_SEARCH' | 'SOCIAL_REFER';
```

### Database Naming
- **snake_case** for table and column names
- **Plural** for table names
- **Singular** for column names (unless it's a count)

Examples:
```sql
-- Tables
CREATE TABLE seo_campaigns (...)
CREATE TABLE seo_sessions (...)
CREATE TABLE tool_pricing (...)

-- Columns
campaign_id (FK)
total_sessions (count)
created_at (timestamp)
traffic_type (enum)
```

## Code Organization Patterns

### Module Structure

Each module follows NestJS convention:

```typescript
// module.ts
@Module({
  imports: [TypeOrmModule.forFeature([Entity]), OtherModule],
  controllers: [Controller],
  providers: [Service, ...CronJobs],
  exports: [Service],
})
export class FeatureModule {}

// service.ts
@Injectable()
export class FeatureService {
  constructor(
    @InjectRepository(Entity) private repo: Repository<Entity>,
    private otherService: OtherService,
  ) {}

  async create(dto: CreateDto): Promise<Entity> {
    // Validation
    // Business logic
    // Database operation
    return result;
  }
}

// controller.ts
@Controller('api/feature')
export class FeatureController {
  constructor(private service: FeatureService) {}

  @Post()
  @UseGuards(AuthGuard)
  async create(@Body() dto: CreateDto): Promise<Entity> {
    return this.service.create(dto);
  }
}
```

### Entity Structure

```typescript
import { Entity, Column, ManyToOne, OneToMany } from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';

@Entity('table_name')
export class MyEntity extends BaseEntity {
  @ApiProperty({ example: 'value' })
  @Expose()
  @Column({ name: 'column_name', type: 'varchar', length: 100 })
  fieldName: string;

  @ApiProperty({ example: 123 })
  @Expose()
  @Column({ name: 'numeric_field', type: 'int' })
  numericField: number;

  @ManyToOne(() => RelatedEntity)
  @JoinColumn({ name: 'related_id' })
  related: RelatedEntity;

  @OneToMany(() => ChildEntity, (child) => child.parent)
  children: ChildEntity[];
}
```

### Service Pattern (with error handling)

```typescript
@Injectable()
export class MyService {
  private readonly logger = new Logger(MyService.name);

  constructor(
    @InjectRepository(MyEntity) private repo: Repository<MyEntity>,
  ) {}

  async findAll(page: number, limit: number): Promise<PaginatedResult> {
    try {
      const [items, total] = await this.repo.findAndCount({
        skip: (page - 1) * limit,
        take: limit,
        order: { createdAt: 'DESC' },
      });
      return { items, total, page, limit };
    } catch (error) {
      this.logger.error(`Failed to fetch items: ${error.message}`);
      throw new InternalServerErrorException('Failed to fetch items');
    }
  }

  async create(dto: CreateDto): Promise<MyEntity> {
    try {
      // Validate
      if (!dto.name || dto.name.trim().length === 0) {
        throw new BadRequestException('Name is required');
      }

      // Check duplicate
      const exists = await this.repo.findOne({
        where: { name: dto.name },
      });
      if (exists) {
        throw new ConflictException('Name already exists');
      }

      // Create
      const entity = this.repo.create(dto);
      const saved = await this.repo.save(entity);
      this.logger.log(`Created entity with ID: ${saved.id}`);
      return saved;
    } catch (error) {
      this.logger.error(`Create failed: ${error.message}`);
      throw error;
    }
  }

  async update(id: number, dto: UpdateDto): Promise<MyEntity> {
    try {
      const entity = await this.findById(id);
      Object.assign(entity, dto);
      const updated = await this.repo.save(entity);
      return updated;
    } catch (error) {
      this.logger.error(`Update failed: ${error.message}`);
      throw error;
    }
  }

  private async findById(id: number): Promise<MyEntity> {
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) {
      throw new NotFoundException(`Entity with ID ${id} not found`);
    }
    return entity;
  }
}
```

### Worker/Queue Processing Pattern

```typescript
@Injectable()
export class SeoQueueService {
  private readonly logger = new Logger(SeoQueueService.name);

  constructor(
    @InjectQueue(SEO_QUEUE_NAME) private queue: Queue<SeoJobData>,
    private seoSessionService: SeoSessionService,
  ) {}

  async enqueueJob(data: SeoJobData): Promise<Job<SeoJobData>> {
    try {
      const job = await this.queue.add('process-seo', data, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      });
      this.logger.log(`Job ${job.id} enqueued for session ${data.sessionId}`);
      return job;
    } catch (error) {
      this.logger.error(`Failed to enqueue job: ${error.message}`);
      throw error;
    }
  }

  onModuleInit() {
    const events = new QueueEvents(SEO_QUEUE_NAME, {
      connection: { host: 'localhost', port: 6379 },
    });

    events.on('completed', ({ jobId, returnvalue }) => {
      this.logger.log(`Job ${jobId} completed`);
      this.handleJobCompleted(returnvalue);
    });

    events.on('failed', ({ jobId, failedReason }) => {
      this.logger.error(`Job ${jobId} failed: ${failedReason}`);
      this.handleJobFailed(jobId, failedReason);
    });
  }

  private async handleJobCompleted(result: SeoJobResult) {
    try {
      await this.seoSessionService.updateWithSuccess(result);
    } catch (error) {
      this.logger.error(`Error handling completed job: ${error.message}`);
    }
  }

  private async handleJobFailed(jobId: string, reason: string) {
    try {
      await this.seoSessionService.markFailed(jobId, reason);
    } catch (error) {
      this.logger.error(`Error handling failed job: ${error.message}`);
    }
  }
}
```

## Key Patterns & Best Practices

### 1. Dependency Injection

Always use NestJS DI container:

```typescript
@Injectable()
export class MyService {
  constructor(
    @InjectRepository(Entity) private repo: Repository<Entity>,
    private otherService: OtherService,
    @Inject(CONFIG_SERVICE) private config: ConfigService,
  ) {}
}
```

### 2. DTOs for Input Validation

```typescript
import { IsString, IsInt, IsEnum, IsOptional } from 'class-validator';

export class CreateSeoCampaignDto {
  @IsInt()
  toolId: number;

  @IsString()
  domain: string;

  @IsEnum(['DIRECT', 'GOOGLE_SEARCH', 'SOCIAL_REFER'])
  trafficType: string;

  @IsString()
  @IsOptional()
  keyword?: string;

  @IsInt()
  totalSessions: number;

  @IsInt()
  internalClicks: number = 0;
}
```

### 3. Transaction Safety for Critical Operations

```typescript
@Injectable()
export class SeoCampaignService {
  constructor(
    @InjectRepository(SeoCampaign) private campaignRepo: Repository<SeoCampaign>,
    @InjectRepository(Wallet) private walletRepo: Repository<Wallet>,
    private connection: Connection,
  ) {}

  async createCampaign(
    userId: number,
    dto: CreateSeoCampaignDto,
  ): Promise<SeoCampaign> {
    const queryRunner = this.connection.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Check wallet balance
      const wallet = await queryRunner.manager.findOne(Wallet, {
        where: { userId },
      });
      if (wallet.balance < dto.totalCost) {
        throw new BadRequestException('Insufficient balance');
      }

      // 2. Create campaign
      const campaign = queryRunner.manager.create(SeoCampaign, {
        userId,
        ...dto,
      });
      await queryRunner.manager.save(campaign);

      // 3. Deduct wallet
      wallet.balance -= dto.totalCost;
      await queryRunner.manager.save(wallet);

      // 4. Log transaction
      const txn = queryRunner.manager.create(WalletTransaction, {
        walletId: wallet.id,
        amount: -dto.totalCost,
        type: 'CHARGE',
        reference: `campaign_${campaign.id}`,
      });
      await queryRunner.manager.save(txn);

      await queryRunner.commitTransaction();
      return campaign;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
```

### 4. Async Error Handling

```typescript
async function safeAsyncCall<T>(
  fn: () => Promise<T>,
  context: string,
  logger: Logger,
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    logger.error(`${context} failed: ${error.message}`);
    return null;
  }
}

// Usage
const result = await safeAsyncCall(
  () => this.browserService.navigate(url),
  'Browser navigation',
  this.logger,
);
```

### 5. Cron Jobs

```typescript
@Injectable()
export class MyScheduledTask {
  private readonly logger = new Logger(MyScheduledTask.name);

  constructor(private service: MyService) {}

  @Cron('0 * * * *') // Every hour at :00
  async runHourlyTask() {
    this.logger.log('Running hourly task');
    try {
      await this.service.doSomething();
      this.logger.log('Hourly task completed');
    } catch (error) {
      this.logger.error(`Hourly task failed: ${error.message}`);
      // Could send alert here
    }
  }
}
```

## Testing Standards

### Unit Test Pattern

```typescript
describe('SeoCampaignService', () => {
  let service: SeoCampaignService;
  let repo: Repository<SeoCampaign>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeoCampaignService,
        {
          provide: getRepositoryToken(SeoCampaign),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<SeoCampaignService>(SeoCampaignService);
    repo = module.get<Repository<SeoCampaign>>(
      getRepositoryToken(SeoCampaign),
    );
  });

  it('should create campaign', async () => {
    const dto: CreateSeoCampaignDto = { /* ... */ };
    const expected = { id: 1, ...dto };
    jest.spyOn(repo, 'create').mockReturnValue(expected);
    jest.spyOn(repo, 'save').mockResolvedValue(expected);

    const result = await service.create(dto);
    expect(result).toEqual(expected);
  });
});
```

## Error Handling Strategy

### HTTP Exception Hierarchy

```typescript
// 400 Bad Request - validation errors
throw new BadRequestException('Invalid input');

// 401 Unauthorized - authentication required
throw new UnauthorizedException('Invalid credentials');

// 403 Forbidden - authorization required
throw new ForbiddenException('Access denied');

// 404 Not Found
throw new NotFoundException('Resource not found');

// 409 Conflict - duplicate resource
throw new ConflictException('Resource already exists');

// 422 Unprocessable Entity - business logic violation
throw new UnprocessableEntityException('Cannot process request');

// 500 Internal Server Error
throw new InternalServerErrorException('System error');
```

### Logging Pattern

```typescript
private readonly logger = new Logger(MyService.name);

// Info level
this.logger.log('Campaign created: ID ' + campaignId);

// Warn level
this.logger.warn('Proxy failed, retrying with fallback');

// Error level
this.logger.error(`Failed to process job: ${error.message}`);

// Debug level
this.logger.debug('Worker fingerprint: ' + JSON.stringify(fingerprint));
```

## Code Quality

### Linting Rules
- Run `npm run lint` before commit
- Fix auto-fixable issues: `npm run lint -- --fix`
- Don't commit with linting errors

### Pre-commit Checklist
1. Code passes linting
2. All tests pass
3. No console.log() statements (use logger)
4. No hardcoded secrets
5. Meaningful commit message

### Documentation
- Add JSDoc comments for public methods
- Document complex business logic
- Keep comments up-to-date with code changes

Example:
```typescript
/**
 * Creates a new SEO campaign and enqueues jobs.
 *
 * @param userId - User creating the campaign
 * @param dto - Campaign configuration
 * @returns Created campaign with job count
 * @throws BadRequestException if validation fails
 * @throws ConflictException if duplicate campaign exists
 */
async createCampaign(userId: number, dto: CreateSeoCampaignDto) {
  // Implementation
}
```

## Security Standards

### Input Validation
- Use class-validator for DTOs
- Sanitize string inputs
- Validate enum values

### Database Security
- Use parameterized queries (TypeORM handles this)
- Never concatenate SQL strings
- Validate FK references

### API Security
- Use AuthGuard on protected endpoints
- Verify resource ownership in service logic
- Log unauthorized access attempts

### Secret Management
- Use .env files (never commit to git)
- Use environment variables in production
- Rotate secrets regularly

## Performance Guidelines

### Query Optimization
```typescript
// BAD: N+1 query problem
const campaigns = await this.repo.find();
for (const campaign of campaigns) {
  campaign.user = await this.userService.findById(campaign.userId);
}

// GOOD: Single query with relations
const campaigns = await this.repo.find({
  relations: ['user', 'sessions'],
  take: 100,
});
```

### Batch Operations
```typescript
// BAD: Multiple individual inserts
for (const item of items) {
  await this.repo.save(item);
}

// GOOD: Batch insert
await this.repo.save(items);
```

### Indexing
Add database indexes for:
- Foreign keys
- Frequently queried columns (status, trafficType)
- Range queries (createdAt, updatedAt)

## Migration Guidelines

### Creating a Migration
```bash
npm run migration:create -- --name AddNewColumnToTable
```

Edit generated file:
```typescript
import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddNewColumnToTable1234567890 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'table_name',
      new TableColumn({
        name: 'new_column',
        type: 'varchar',
        length: '100',
        isNullable: false,
        default: "'default_value'",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('table_name', 'new_column');
  }
}
```

Run migration:
```bash
npm run migration:run
```

## Configuration Management

### Environment Variables Pattern
```typescript
// config.service.ts
@Injectable()
export class AppConfig {
  get databaseHost(): string {
    return process.env.DATABASE_HOST || 'localhost';
  }

  get redisPort(): number {
    return parseInt(process.env.REDIS_PORT || '6379', 10);
  }

  get workerConcurrency(): number {
    return parseInt(process.env.WORKER_CONCURRENCY || '3', 10);
  }
}

// Usage
constructor(private config: AppConfig) {
  const host = this.config.databaseHost;
}
```

Never hardcode configuration values.
