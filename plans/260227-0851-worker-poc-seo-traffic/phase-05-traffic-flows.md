---
phase: 05
title: "Traffic Flows — Google Search, Direct, Social Refer"
status: completed
effort: 1.5h
---

# Phase 05 — Traffic Flows

## Context Links
- Research: [Google Search Automation §1-3](./research/researcher-02-google-search-automation.md)
- Research: [Puppeteer + Stealth Setup §1-2](./research/researcher-01-puppeteer-stealth-setup.md)
- Plan overview: [plan.md](./plan.md)
- Blocked by: Phase 02, Phase 03, Phase 04

## Overview

**Priority:** P1 — core business logic of the POC.

Three flow files, each standalone function that receives a `BrowserSession` + config and returns a standardized `FlowResult`. Consumed by `SeoWorkerTestService` in Phase 06.

## Key Insights

- **Google Search flow**: `textarea[name="q"]` is 2023+ selector; comma fallback `textarea[name="q"], input[name="q"]` handles edge cases. Type with per-keypress gaussian delays, not `page.fill()`.
- **Selector failure fallback**: If Google search selectors fail (e.g., `waitForSelector` timeout), fallback to Direct flow instead of throwing error — maximizes session success rate.
<!-- Updated: Validation Session 1 - Selector fail → fallback to Direct -->
- Result URL parsing: Google wraps organics in `/url?q=<encoded>` — extract with `new URL(...).searchParams.get('q')`. Also check `h3 > a` href as fallback. Filter by whether URL contains the target domain.
- Pagination: up to 3 pages max. Stop early if domain found. If not found after 3 pages → fallback to direct navigation (same URL, same session).
- CAPTCHA bail-out: check `/sorry/` URL + `.g-recaptcha` DOM + body text regex after every navigation.
- **Direct flow**: `page.goto(url, { waitUntil: 'networkidle2' })` → naturalScroll → waitOnPage → clickInternalLinks. Simplest flow, highest reliability.
- **Social Refer flow**: `page.goto(url, { referer: socialUrl, waitUntil: 'networkidle2' })` sets both HTTP Referer header and `document.referrer`. Pick random referrer from `SOCIAL_REFERRERS`.
- All flows return `FlowResult` with `{ success, flow, url, durationMs, pagesVisited, blockedByCaptcha, error? }`.
- Each flow file must stay under 200 lines — split helper logic into small private functions within the file.

## Requirements

### Shared type
```typescript
export interface FlowResult {
  success: boolean;
  flow: 'GOOGLE_SEARCH' | 'DIRECT' | 'SOCIAL_REFER';
  url: string;
  durationMs: number;
  pagesVisited: number;
  blockedByCaptcha: boolean;
  error?: string;
}
```

### `flows/google-search.flow.ts`
- `runGoogleSearchFlow(session, config): Promise<FlowResult>`
- Navigate to `https://www.google.com`
- Type keyword char-by-char with keypress delays
- Parse results for target domain across up to 3 pages
- Click matching result → on-page behavior
- Fallback to direct if not found

### `flows/direct.flow.ts`
- `runDirectFlow(session, config): Promise<FlowResult>`
- Navigate directly to URL
- On-page behavior: naturalScroll + waitOnPage + clickInternalLinks

### `flows/social-refer.flow.ts`
- `runSocialReferFlow(session, config): Promise<FlowResult>`
- Navigate with random social referrer header
- On-page behavior: naturalScroll + waitOnPage + clickInternalLinks

### Shared config type
```typescript
export interface FlowConfig {
  url: string;           // target URL
  keyword?: string;      // for GOOGLE_SEARCH
  dwellSeconds: number;  // time to spend on each page
  internalLinksCount: number;
}
```

## Architecture

```
flows/
  google-search.flow.ts
    runGoogleSearchFlow(session, config)
      ├── goto google.com
      ├── checkCaptcha() → bail if blocked
      ├── typeKeyword(page, keyword)       ← keypress delays
      ├── for page 1..3:
      │     ├── parseResults(page) → urls[]
      │     ├── find url matching config.url domain
      │     ├── if found: clickResult → onPageBehavior → return
      │     └── else: clickNextPage or break
      └── fallback: runDirectFlow(session, config)

  direct.flow.ts
    runDirectFlow(session, config)
      ├── page.goto(url, networkidle2)
      └── onPageBehavior(page, config)

  social-refer.flow.ts
    runSocialReferFlow(session, config)
      ├── pick random SOCIAL_REFERRERS entry
      ├── page.goto(url, { referer, networkidle2 })
      └── onPageBehavior(page, config)
```

`onPageBehavior` is a shared inline helper (not a service call) within each flow — calls `OnPageBehaviorService` methods.

## Related Code Files

**Create:**
- `src/seo-worker/flows/google-search.flow.ts`
- `src/seo-worker/flows/direct.flow.ts`
- `src/seo-worker/flows/social-refer.flow.ts`

**Imports from:**
- `services/browser-factory.service.ts` — `BrowserSession`
- `services/on-page-behavior.service.ts` — `OnPageBehaviorService`
- `utils/random-utils.ts` — `gaussianDelay`, `sleep`, `randomFromArray`
- `constants/delay-presets.constant.ts` — `DELAY_PRESETS`
- `constants/social-referrers.constant.ts` — `SOCIAL_REFERRERS`

## Implementation Steps

### Step 1 — Shared types file

Create `src/seo-worker/flows/flow.types.ts`:
```typescript
export type FlowType = 'GOOGLE_SEARCH' | 'DIRECT' | 'SOCIAL_REFER';

export interface FlowConfig {
  url: string;
  keyword?: string;
  dwellSeconds: number;
  internalLinksCount: number;
}

export interface FlowResult {
  success: boolean;
  flow: FlowType;
  url: string;
  durationMs: number;
  pagesVisited: number;
  blockedByCaptcha: boolean;
  error?: string;
}
```

### Step 2 — CAPTCHA detector helper (used in google-search flow)

```typescript
async function isCaptchaBlocked(page: Page): Promise<boolean> {
  const url = page.url();
  if (url.includes('/sorry/') || url.includes('google.com/sorry')) return true;
  return page.evaluate(() => {
    const hasForm = !!document.querySelector('form#captcha-form, .g-recaptcha, #recaptcha');
    const hasIframe = [...document.querySelectorAll('iframe')].some(
      (f) => (f as HTMLIFrameElement).src?.includes('recaptcha'),
    );
    const text = document.body?.innerText ?? '';
    return hasForm || hasIframe || /unusual traffic|automated queries|not a robot/i.test(text);
  });
}
```

### Step 3 — `flows/direct.flow.ts`

```typescript
import { Logger } from '@nestjs/common';
import { BrowserSession } from '../services/browser-factory.service';
import { OnPageBehaviorService } from '../services/on-page-behavior.service';
import { FlowConfig, FlowResult } from './flow.types';

const logger = new Logger('DirectFlow');

export async function runDirectFlow(
  session: BrowserSession,
  config: FlowConfig,
  behavior: OnPageBehaviorService,
): Promise<FlowResult> {
  const start = Date.now();
  const { page } = session;
  try {
    await page.goto(config.url, { waitUntil: 'networkidle2', timeout: 30000 });
    await behavior.naturalScroll(page);
    await behavior.waitOnPage(page, config.dwellSeconds);
    await behavior.clickInternalLinks(page, config.internalLinksCount, config.url, config.dwellSeconds);

    return {
      success: true, flow: 'DIRECT', url: config.url,
      durationMs: Date.now() - start, pagesVisited: 1 + config.internalLinksCount,
      blockedByCaptcha: false,
    };
  } catch (err) {
    logger.error(`Direct flow error: ${(err as Error).message}`);
    return {
      success: false, flow: 'DIRECT', url: config.url,
      durationMs: Date.now() - start, pagesVisited: 0,
      blockedByCaptcha: false, error: (err as Error).message,
    };
  }
}
```

### Step 4 — `flows/social-refer.flow.ts`

```typescript
import { Logger } from '@nestjs/common';
import { BrowserSession } from '../services/browser-factory.service';
import { OnPageBehaviorService } from '../services/on-page-behavior.service';
import { SOCIAL_REFERRERS } from '../constants/social-referrers.constant';
import { randomFromArray } from '../utils/random-utils';
import { FlowConfig, FlowResult } from './flow.types';

const logger = new Logger('SocialReferFlow');

export async function runSocialReferFlow(
  session: BrowserSession,
  config: FlowConfig,
  behavior: OnPageBehaviorService,
): Promise<FlowResult> {
  const start = Date.now();
  const { page } = session;
  const referrer = randomFromArray(SOCIAL_REFERRERS);

  try {
    logger.debug(`Using referrer: ${referrer}`);
    await page.goto(config.url, {
      referer: referrer,
      waitUntil: 'networkidle2',
      timeout: 30000,
    });
    await behavior.naturalScroll(page);
    await behavior.waitOnPage(page, config.dwellSeconds);
    await behavior.clickInternalLinks(page, config.internalLinksCount, config.url, config.dwellSeconds);

    return {
      success: true, flow: 'SOCIAL_REFER', url: config.url,
      durationMs: Date.now() - start, pagesVisited: 1 + config.internalLinksCount,
      blockedByCaptcha: false,
    };
  } catch (err) {
    logger.error(`Social refer flow error: ${(err as Error).message}`);
    return {
      success: false, flow: 'SOCIAL_REFER', url: config.url,
      durationMs: Date.now() - start, pagesVisited: 0,
      blockedByCaptcha: false, error: (err as Error).message,
    };
  }
}
```

### Step 5 — `flows/google-search.flow.ts`

Key logic outline (implement fully, split to private functions to stay under 200 lines):

```typescript
export async function runGoogleSearchFlow(
  session, config, behavior
): Promise<FlowResult> {
  // 0. Wrap entire flow in try/catch — on selector/navigation failure → fallback to Direct
  // 1. goto google.com
  // 2. isCaptchaBlocked → bail
  // 3. typeKeyword char-by-char with keypress delay (catch selector fail → fallback)
  // 4. press Enter, wait for results
  // 5. Loop pages 1..3:
  //    a. isCaptchaBlocked → bail
  //    b. parseResultUrls(page) → string[]
  //    c. find url whose hostname matches new URL(config.url).hostname
  //    d. if found: click (page.goto), onPageBehavior, return success
  //    e. else: find #pnnext, click, await navigation
  // 6. fallback: runDirectFlow(session, config, behavior)
}

async function typeKeyword(page: Page, keyword: string): Promise<void> {
  await page.waitForSelector('textarea[name="q"], input[name="q"]', { timeout: 10000 });
  await page.focus('textarea[name="q"]');
  for (const char of keyword) {
    await page.keyboard.type(char);
    await sleep(gaussianDelay(
      DELAY_PRESETS.keypress.mean,
      DELAY_PRESETS.keypress.std,
      DELAY_PRESETS.keypress.min,
      DELAY_PRESETS.keypress.max,
    ));
  }
}

async function parseResultUrls(page: Page): Promise<string[]> {
  return page.$$eval('a[href]', (anchors) =>
    anchors
      .map((a) => {
        const href = (a as HTMLAnchorElement).href;
        // Google wraps: /url?q=<encoded>
        if (href.includes('/url?')) {
          try {
            return new URL(href).searchParams.get('q') ?? '';
          } catch { return ''; }
        }
        return href;
      })
      .filter((h) => h.startsWith('http') && !h.includes('google.com')),
  );
}
```

## Todo List

- [ ] Create `src/seo-worker/flows/flow.types.ts` — `FlowType`, `FlowConfig`, `FlowResult`
- [ ] Create `src/seo-worker/flows/direct.flow.ts`
- [ ] Create `src/seo-worker/flows/social-refer.flow.ts`
- [ ] Create `src/seo-worker/flows/google-search.flow.ts`
  - [ ] `isCaptchaBlocked` helper
  - [ ] `typeKeyword` helper with per-char gaussian delays
  - [ ] `parseResultUrls` with `/url?q=` unwrapping
  - [ ] Pagination loop (max 3 pages)
  - [ ] Fallback to direct flow
- [ ] All files under 200 lines
- [ ] Run `yarn tsc --noEmit` — confirm no errors

## Success Criteria

- `runDirectFlow` navigates to URL and returns `success: true` with realistic `durationMs`
- `runSocialReferFlow` sets `document.referrer` to a social URL (verifiable via `page.evaluate(() => document.referrer)`)
- `runGoogleSearchFlow` types keyword char-by-char (auditable in Puppeteer debug mode)
- CAPTCHA detection returns `blockedByCaptcha: true` and stops without crashing
- Fallback to direct flow when domain not found in 3 Google pages
- All three flows return `FlowResult` with consistent shape

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| Google selector changes (`textarea[name="q"]`) | Comma fallback + `input[name="q"]`; catch `waitForSelector` timeout |
| `networkidle2` times out on heavy SPA | Add 45s timeout; catch and return partial result |
| Result URL not in `/url?q=` format (knowledge panel) | Fallback: also check `h3 a[href]` direct hrefs |
| CAPTCHA after first navigation | Detect immediately after `goto google.com`; bail early |
| Google pagination selector changes (`#pnnext`) | ARIA fallback: `::-p-aria(Next)[role="link"]` |

## Security Considerations

- Never log full URLs with query params that may contain session tokens
- Google search is done without any auth — no credentials stored in flow

## Next Steps

→ Phase 06: DTO + Controller + Service + Module registration
