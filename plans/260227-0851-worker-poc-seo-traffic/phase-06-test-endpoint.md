---
phase: 06
title: "Test Endpoint — DTO, Service, Controller, Module"
status: completed
effort: 1h
---

# Phase 06 — Test Endpoint

## Context Links
- Existing: `src/app.module.ts` — add `SeoWorkerModule` here
- Existing: `src/main.ts` — global prefix `api/v1`, Swagger at `api/v1/docs`
- Plan overview: [plan.md](./plan.md)
- Blocked by: Phase 05

## Overview

**Priority:** P1 — wires everything together into a single testable endpoint.

Endpoint: `POST /api/v1/test/run-session`

Accepts session config in request body, executes the appropriate flow, returns `FlowResult`. No auth guard — POC only. Visible in Swagger.

## Key Insights

- Controller prefix is `test` (maps to `/api/v1/test` with global prefix). Route is `run-session`.
- `SeoWorkerService` orchestrates: generates fingerprint → creates browser session → runs flow → closes browser (always in `finally`).
- `BrowserFactoryService` and `OnPageBehaviorService` are both `@Injectable()` — provided in `SeoWorkerModule`.
- Flow functions are plain async functions (not services) — imported and called directly from `SeoWorkerService`.
- DTO uses `class-validator` decorators — consistent with existing codebase pattern (see `ValidationPipe` in `main.ts`).
- No `@UseGuards` on this controller — POC convenience. Add note in Swagger description.
- `@ApiTags('SEO Worker Test')` for Swagger grouping.
- Timeout: Puppeteer sessions can run 30–120s. NestJS default response timeout is not an issue (server timeout is set to 2.5h in `main.ts`).

## Requirements

### `dto/run-session.dto.ts`
- `flow: FlowType` — `@IsEnum`
- `url: string` — `@IsUrl`
- `keyword?: string` — `@IsOptional @IsString` (required when flow = GOOGLE_SEARCH)
- `dwellSeconds: number` — `@IsInt @Min(3) @Max(60)`, default 10
- `internalLinksCount: number` — `@IsInt @Min(0) @Max(5)`, default 2
- `headless?: boolean` — `@IsOptional @IsBoolean`, default `true`. Set `false` for dev/debug visual inspection.
- `proxy?: ProxyConfigDto` — `@IsOptional @ValidateNested`
  - `protocol: 'http' | 'https' | 'socks5'`
  - `host: string`
  - `port: number`
  - `username?: string`
  - `password?: string`

### `seo-worker.service.ts`
- `runSession(dto: RunSessionDto): Promise<FlowResult>`
- Generates fingerprint, creates session, dispatches flow, always closes browser

### `seo-worker.controller.ts`
- `POST /test/run-session` → `runSession(dto)`
- Swagger: `@ApiOperation`, `@ApiResponse`

### `seo-worker.module.ts`
- Provides: `SeoWorkerService`, `BrowserFactoryService`, `OnPageBehaviorService`
- No imports (no TypeORM, no BullMQ)

### `src/app.module.ts`
- Add `SeoWorkerModule` to imports array

## Architecture

```
Request: POST /api/v1/test/run-session
  │
  ▼
SeoWorkerController.runSession(dto)
  │
  ▼
SeoWorkerService.runSession(dto)
  ├── generateFingerprint()           ← utils/fingerprint-generator
  ├── browserFactory.createBrowser()  ← BrowserFactoryService
  ├── dispatch flow:
  │   ├── GOOGLE_SEARCH → runGoogleSearchFlow(session, config, behavior)
  │   ├── DIRECT        → runDirectFlow(session, config, behavior)
  │   └── SOCIAL_REFER  → runSocialReferFlow(session, config, behavior)
  └── finally: browserFactory.closeBrowser(session)
  │
  ▼
Response: FlowResult JSON
```

## Related Code Files

**Create:**
- `src/seo-worker/dto/run-session.dto.ts`
- `src/seo-worker/seo-worker.service.ts`
- `src/seo-worker/seo-worker.controller.ts`
- `src/seo-worker/seo-worker.module.ts`

**Modify:**
- `src/app.module.ts` — add `SeoWorkerModule` to `imports`

## Implementation Steps

### Step 1 — `dto/run-session.dto.ts`

```typescript
import { Type } from 'class-transformer';
import {
  IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUrl,
  Max, Min, ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FlowType } from '../flows/flow.types';

export class ProxyConfigDto {
  @ApiProperty({ enum: ['http', 'https', 'socks5'] })
  @IsEnum(['http', 'https', 'socks5'])
  protocol: 'http' | 'https' | 'socks5';

  @ApiProperty() @IsString() host: string;
  @ApiProperty() @IsInt() @Min(1) @Max(65535) port: number;
  @ApiPropertyOptional() @IsOptional() @IsString() username?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() password?: string;
}

export class RunSessionDto {
  @ApiProperty({ enum: ['GOOGLE_SEARCH', 'DIRECT', 'SOCIAL_REFER'] })
  @IsEnum(['GOOGLE_SEARCH', 'DIRECT', 'SOCIAL_REFER'])
  flow: FlowType;

  @ApiProperty({ example: 'https://example.com' })
  @IsUrl()
  url: string;

  @ApiPropertyOptional({ description: 'Required for GOOGLE_SEARCH flow' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({ default: 10, minimum: 3, maximum: 60 })
  @IsInt() @Min(3) @Max(60)
  dwellSeconds: number = 10;

  @ApiProperty({ default: 2, minimum: 0, maximum: 5 })
  @IsInt() @Min(0) @Max(5)
  internalLinksCount: number = 2;

  @ApiPropertyOptional({ default: true, description: 'Set false to see browser (dev/debug)' })
  @IsOptional()
  @IsBoolean()
  headless?: boolean = true;
  <!-- Updated: Validation Session 1 - Added headless DTO field -->

  @ApiPropertyOptional({ type: ProxyConfigDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProxyConfigDto)
  proxy?: ProxyConfigDto;
}
```

### Step 2 — `seo-worker.service.ts`

```typescript
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { BrowserFactoryService } from './services/browser-factory.service';
import { OnPageBehaviorService } from './services/on-page-behavior.service';
import { generateFingerprint } from './utils/fingerprint-generator';
import { runGoogleSearchFlow } from './flows/google-search.flow';
import { runDirectFlow } from './flows/direct.flow';
import { runSocialReferFlow } from './flows/social-refer.flow';
import { FlowResult } from './flows/flow.types';
import { RunSessionDto } from './dto/run-session.dto';

@Injectable()
export class SeoWorkerService {
  private readonly logger = new Logger(SeoWorkerService.name);

  constructor(
    private readonly browserFactory: BrowserFactoryService,
    private readonly behavior: OnPageBehaviorService,
  ) {}

  async runSession(dto: RunSessionDto): Promise<FlowResult> {
    if (dto.flow === 'GOOGLE_SEARCH' && !dto.keyword) {
      throw new BadRequestException('keyword is required for GOOGLE_SEARCH flow');
    }

    const fingerprint = generateFingerprint();
    const session = await this.browserFactory.createBrowser({
      fingerprint,
      proxy: dto.proxy,
      headless: dto.headless,
    });

    const config = {
      url: dto.url,
      keyword: dto.keyword,
      dwellSeconds: dto.dwellSeconds,
      internalLinksCount: dto.internalLinksCount,
    };

    try {
      this.logger.log(`Running ${dto.flow} session for ${dto.url}`);
      switch (dto.flow) {
        case 'GOOGLE_SEARCH':
          return await runGoogleSearchFlow(session, config, this.behavior);
        case 'DIRECT':
          return await runDirectFlow(session, config, this.behavior);
        case 'SOCIAL_REFER':
          return await runSocialReferFlow(session, config, this.behavior);
      }
    } finally {
      await this.browserFactory.closeBrowser(session);
    }
  }
}
```

### Step 3 — `seo-worker.controller.ts`

```typescript
import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SeoWorkerService } from './seo-worker.service';
import { RunSessionDto } from './dto/run-session.dto';
import { FlowResult } from './flows/flow.types';

@ApiTags('SEO Worker Test')
@Controller('test')
export class SeoWorkerController {
  constructor(private readonly service: SeoWorkerService) {}

  @Post('run-session')
  @ApiOperation({
    summary: 'Run a single SEO traffic simulation session',
    description: 'POC only — no auth required. Runs Puppeteer session and returns result.',
  })
  @ApiResponse({ status: 201, description: 'Session completed', schema: { example: {
    success: true, flow: 'DIRECT', url: 'https://example.com',
    durationMs: 15420, pagesVisited: 3, blockedByCaptcha: false,
  }}})
  async runSession(@Body() dto: RunSessionDto): Promise<FlowResult> {
    return this.service.runSession(dto);
  }
}
```

### Step 4 — `seo-worker.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { SeoWorkerController } from './seo-worker.controller';
import { SeoWorkerService } from './seo-worker.service';
import { BrowserFactoryService } from './services/browser-factory.service';
import { OnPageBehaviorService } from './services/on-page-behavior.service';

@Module({
  controllers: [SeoWorkerController],
  providers: [
    SeoWorkerService,
    BrowserFactoryService,
    OnPageBehaviorService,
  ],
})
export class SeoWorkerModule {}
```

### Step 5 — Register in `app.module.ts`

Add import at top:
```typescript
import { SeoWorkerModule } from './seo-worker/seo-worker.module';
<!-- Updated: Validation Session 1 - Renamed module from SeoWorkerTestModule to SeoWorkerModule -->
```

Add to `imports` array (after `WalletModule`):
```typescript
SeoWorkerModule,
```

### Step 6 — Verify and test

```bash
# Compile check
yarn tsc --noEmit

# Start server
yarn start:dev

# Test via curl
curl -X POST http://localhost:4002/api/v1/test/run-session \
  -H "Content-Type: application/json" \
  -d '{"flow":"DIRECT","url":"https://example.com","dwellSeconds":5,"internalLinksCount":1}'
```

Or use Swagger UI at `http://localhost:4002/api/v1/docs` → SEO Worker Test section.

## Todo List

- [ ] Create `src/seo-worker/dto/run-session.dto.ts`
- [ ] Create `src/seo-worker/seo-worker.service.ts`
- [ ] Create `src/seo-worker/seo-worker.controller.ts`
- [ ] Create `src/seo-worker/seo-worker.module.ts`
- [ ] Modify `src/app.module.ts` — add `SeoWorkerModule`
- [ ] Run `yarn tsc --noEmit` — confirm no errors
- [ ] Run `yarn start:dev` — confirm server starts
- [ ] Test `POST /api/v1/test/run-session` with `DIRECT` flow via curl or Swagger
- [ ] Test `POST /api/v1/test/run-session` with `SOCIAL_REFER` flow
- [ ] Test `POST /api/v1/test/run-session` with `GOOGLE_SEARCH` flow + keyword

## Success Criteria

- `POST /api/v1/test/run-session` returns HTTP 201 with `FlowResult` JSON
- `DIRECT` flow completes and returns `success: true`, realistic `durationMs`
- Swagger at `api/v1/docs` shows `SEO Worker Test` tag with `run-session` endpoint
- Missing `keyword` for `GOOGLE_SEARCH` returns HTTP 400 `BadRequestException`
- Invalid `url` (non-URL string) returns HTTP 400 from `class-validator`
- Server compiles without errors (`yarn tsc --noEmit`)
- No existing modules broken (all other endpoints still respond)

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| Puppeteer launch takes 5–15s → request feels slow | Expected for POC; document in Swagger description |
| Port conflict if Chromium leaves zombie process | `finally` block always calls `closeBrowser`; add process-level SIGTERM guard if needed |
| `ValidationPipe` `forbidNonWhitelisted` blocks unknown DTO fields | All DTO fields are explicitly declared; `@IsOptional` on optional ones |
| `SeoWorkerModule` import breaks `app.module.ts` compilation | Add import only after all phase files compile cleanly |

## Security Considerations

- No `@UseGuards` — intentional for POC. Add JWT guard before any production use.
- Proxy `password` field in DTO is `string` — never log it. Logger in service logs only `dto.flow` and `dto.url`.
- `@IsUrl()` on `url` field prevents SSRF to internal services (localhost, 192.168.x.x not allowed by default in `class-validator`).

## Next Steps

POC complete. Future evolution path:
1. Add BullMQ queue integration to run sessions as background jobs
2. Add DB persistence for session results
3. Add proxy pool management
4. Extract flows into configurable worker strategy pattern
5. Add rate limiting + session concurrency cap
