---
phase: 04
title: "On-Page Behavior Service"
status: completed
effort: 1h
---

# Phase 04 — On-Page Behavior Service

## Context Links
- Research: [Google Search Automation §4-5](./research/researcher-02-google-search-automation.md)
- Research: [Puppeteer + Stealth Setup §5](./research/researcher-01-puppeteer-stealth-setup.md)
- Plan overview: [plan.md](./plan.md)
- Blocked by: Phase 02

## Overview

**Priority:** P1 — consumed by all three traffic flows after landing on a page.

`OnPageBehaviorService` simulates human reading behavior: smooth scrolling, timed dwell, and clicking internal links. All timing uses gaussian delays from `random-utils`.

## Key Insights

- `scrollBy` with random 60–180px chunks + `requestAnimationFrame` yield avoids constant-velocity bot signature.
- Partial scroll-back (≈20%) after reaching bottom simulates a reader re-reading something.
- `waitOnPage` adds ±20% jitter so dwell time is never a fixed integer.
- Internal link filter: same `origin`, no `#fragment`, no `javascript:`, no asset extensions (`.pdf .jpg .png .gif .zip .css .js .svg .webp`).
- Click internal links with a new `page.goto()` (not click event) to avoid popups/new tabs — simpler and reliable for multi-hop navigation.
- `getInternalLinks` uses `$$eval` with the origin passed as an argument (Puppeteer v20+ serialization pattern).
- Always resolve relative hrefs with `new URL(href, window.location.href)`.

## Requirements

- `smoothScroll(page, totalPx?): Promise<void>` — scroll by random chunks with rAF micro-pauses
- `naturalScroll(page): Promise<void>` — scroll 70% down, pause, scroll back ~20%
- `waitOnPage(page, seconds): Promise<void>` — sleep with ±20% jitter
- `getInternalLinks(page, domain): Promise<string[]>` — same-origin filter
- `clickInternalLinks(page, count, baseUrl, waitPerPage): Promise<void>` — navigate to `count` random internal links
- File stays under 200 lines

## Architecture

```
OnPageBehaviorService (@Injectable)
  ├── smoothScroll(page, totalPx?)
  │     └── page.evaluate(scrollBy chunks + rAF + micro-pauses)
  ├── naturalScroll(page)
  │     ├── smoothScroll(page, height * 0.7)
  │     ├── sleep(gaussian pause)
  │     └── page.evaluate(scrollBy -scrollY * 0.2)
  ├── waitOnPage(page, seconds)
  │     └── sleep(seconds * 1000 ± 20% gaussian jitter)
  ├── getInternalLinks(page, baseUrl) → string[]
  │     └── page.$$eval('a[href]', anchors, origin)
  └── clickInternalLinks(page, count, baseUrl, waitPerPage)
        ├── getInternalLinks → deduplicate → shuffle → take count
        └── for each: page.goto + naturalScroll + waitOnPage
```

## Related Code Files

**Create:**
- `src/seo-worker/services/on-page-behavior.service.ts`

**Imports from:**
- `utils/random-utils.ts` — `gaussianDelay`, `sleep`, `randomInt`
- `constants/delay-presets.constant.ts` — `DELAY_PRESETS`
- NestJS: `@Injectable`, `Logger`
- `puppeteer` — `Page` type

## Implementation Steps

### Step 1 — Scaffold `@Injectable` class

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Page } from 'puppeteer';
import { gaussianDelay, sleep, randomInt } from '../utils/random-utils';
import { DELAY_PRESETS } from '../constants/delay-presets.constant';

@Injectable()
export class OnPageBehaviorService {
  private readonly logger = new Logger(OnPageBehaviorService.name);
}
```

### Step 2 — `smoothScroll`

```typescript
async smoothScroll(page: Page, totalPx?: number): Promise<void> {
  await page.evaluate(async (maxPx: number | null) => {
    const target = maxPx ?? document.documentElement.scrollHeight;
    const rAF = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    let scrolled = 0;
    while (scrolled < target) {
      const chunk = Math.floor(Math.random() * 120) + 60; // 60–180px
      window.scrollBy({ top: chunk, behavior: 'instant' });
      scrolled += chunk;
      await new Promise<void>((r) =>
        setTimeout(r, 80 + Math.random() * 150),        // 80–230ms micro-pause
      );
      await rAF();
    }
  }, totalPx ?? null);
}
```

### Step 3 — `naturalScroll`

```typescript
async naturalScroll(page: Page): Promise<void> {
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  await this.smoothScroll(page, Math.floor(height * 0.7));

  // Pause — simulate reading
  const pause = gaussianDelay(
    DELAY_PRESETS.scroll.mean,
    DELAY_PRESETS.scroll.std,
    DELAY_PRESETS.scroll.min,
    DELAY_PRESETS.scroll.max,
  );
  await sleep(pause);

  // Scroll back ~20%
  await page.evaluate(() => {
    window.scrollBy({ top: -(window.scrollY * 0.2), behavior: 'smooth' });
  });
}
```

### Step 4 — `waitOnPage`

```typescript
async waitOnPage(_page: Page, seconds: number): Promise<void> {
  const jitter = 0.2; // ±20%
  const base = seconds * 1000;
  const deviation = base * jitter;
  const actual = gaussianDelay(base, deviation / 2, base * 0.8, base * 1.2);
  this.logger.debug(`Dwelling on page for ${actual}ms`);
  await sleep(actual);
}
```

### Step 5 — `getInternalLinks`

```typescript
async getInternalLinks(page: Page, baseUrl: string): Promise<string[]> {
  const origin = new URL(baseUrl).origin;
  const EXCLUDED_EXT = /\.(pdf|jpg|jpeg|png|gif|svg|webp|zip|css|js|woff2?)$/i;

  const links = await page.$$eval(
    'a[href]',
    (anchors, origin, excludedPattern) => {
      const regex = new RegExp(excludedPattern);
      return anchors
        .map((a) => {
          try {
            return new URL((a as HTMLAnchorElement).getAttribute('href') ?? '', window.location.href).href;
          } catch {
            return null;
          }
        })
        .filter((href): href is string => {
          if (!href) return false;
          if (!href.startsWith(origin)) return false;
          if (href.includes('#')) return false;
          if (/^javascript:/i.test(href)) return false;
          if (regex.test(href)) return false;
          return true;
        });
    },
    origin,
    EXCLUDED_EXT.source,
  );

  return [...new Set(links)];
}
```

### Step 6 — `clickInternalLinks`

```typescript
async clickInternalLinks(
  page: Page,
  count: number,
  baseUrl: string,
  waitPerPage: number,
): Promise<void> {
  const links = await this.getInternalLinks(page, baseUrl);
  if (links.length === 0) {
    this.logger.debug('No internal links found');
    return;
  }

  // Shuffle and take `count`
  const shuffled = links.sort(() => Math.random() - 0.5).slice(0, count);

  for (const link of shuffled) {
    try {
      const delay = gaussianDelay(
        DELAY_PRESETS.clickPre.mean,
        DELAY_PRESETS.clickPre.std,
        DELAY_PRESETS.clickPre.min,
        DELAY_PRESETS.clickPre.max,
      );
      await sleep(delay);
      this.logger.debug(`Navigating to internal link: ${link}`);
      await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.naturalScroll(page);
      await this.waitOnPage(page, waitPerPage);
    } catch (err) {
      this.logger.warn(`Internal link nav failed: ${(err as Error).message}`);
    }
  }
}
```

## Todo List

- [ ] Create `src/seo-worker/services/on-page-behavior.service.ts`
- [ ] Implement `smoothScroll` with rAF + random chunk pattern
- [ ] Implement `naturalScroll` (70% down, pause, 20% back)
- [ ] Implement `waitOnPage` with ±20% gaussian jitter
- [ ] Implement `getInternalLinks` with full origin + exclusion filters
- [ ] Implement `clickInternalLinks` with shuffle + sequential navigation
- [ ] Run `yarn tsc --noEmit` — confirm no errors
- [ ] Verify file is under 200 lines

## Success Criteria

- `smoothScroll` completes without hanging on a page with `scrollHeight > 0`
- `getInternalLinks` returns only same-origin, non-asset, non-fragment URLs
- `waitOnPage(page, 5)` sleeps between 4000–6000ms
- `clickInternalLinks` navigates at most `count` pages, skips on nav error
- No uncaught promise rejections

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| `page.evaluate` serialization: RegExp cannot be passed directly | Pass `regex.source` as string, reconstruct inside `$$eval` |
| `scrollHeight = 0` on SPA before hydration | `waitUntil: 'networkidle2'` in flows before calling scroll |
| Internal link navigates to external redirect | Origin check catches it; external redirects filtered out |
| `clickInternalLinks` infinite loop if all links throw | `try/catch` per link; loop is bounded by `count` |

## Next Steps

→ Phase 05: Traffic flows consume `OnPageBehaviorService` + `BrowserFactoryService`
