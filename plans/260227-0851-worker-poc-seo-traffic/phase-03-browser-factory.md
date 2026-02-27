---
phase: 03
title: "Browser Factory Service"
status: completed
effort: 1h
---

# Phase 03 — Browser Factory Service

## Context Links
- Research: [Puppeteer + Stealth Setup §1-4](./research/researcher-01-puppeteer-stealth-setup.md)
- Plan overview: [plan.md](./plan.md)
- Blocked by: Phase 02

## Overview

**Priority:** P1 — required by all three traffic flows.

`BrowserFactoryService` is a NestJS `@Injectable()` that creates a stealth-enabled Puppeteer browser instance per session, applies fingerprint overrides on new pages, and provides a clean teardown method.

## Key Insights

- Use `addExtra(puppeteer).use(Stealth())` per-call pattern — NOT a module-level singleton — to avoid state leakage between concurrent sessions.
- `executablePath`: attempt system Chrome first (`/usr/bin/google-chrome`), fall back to `undefined` (bundled Chromium). Use `fs.existsSync` check.
- Page-level navigator overrides (`webdriver`, `deviceMemory`, `hardwareConcurrency`, `platform`) must be injected via `page.evaluateOnNewDocument()` BEFORE any navigation.
- Set UA via `page.setUserAgent()`, viewport via `page.setViewport()`, timezone via `page.emulateTimezone()`, language via `page.setExtraHTTPHeaders()`.
- Proxy: `--proxy-server=<proto>://host:port` in launch args + `page.authenticate({ username, password })` for auth. If no proxy, omit both.
- `--no-sandbox` + `--disable-setuid-sandbox` required for Linux/Docker environments.

## Requirements

- `createBrowser(options: BrowserOptions): Promise<BrowserSession>` — launches browser with stealth + fingerprint
- `setupPage(browser, fingerprint, proxy?): Promise<Page>` — configures a new page with all overrides
- `closeBrowser(session: BrowserSession): Promise<void>` — graceful cleanup
- `BrowserOptions` interface: `{ fingerprint, proxy? }`
- `BrowserSession` interface: `{ browser, page, fingerprint }`
- `ProxyConfig` interface: `{ host, port, protocol, username?, password? }`

## Architecture

```
BrowserFactoryService
  ├── createBrowser(opts) → BrowserSession
  │     ├── addExtra(puppeteer).use(Stealth())
  │     ├── build launchArgs (sandbox, proxy, window-size, anti-detection)
  │     ├── browser.newPage()
  │     └── setupPage(browser, fingerprint, proxy)
  ├── setupPage(browser, fp, proxy?) → Page
  │     ├── page.evaluateOnNewDocument() ← navigator overrides
  │     ├── page.setUserAgent(fp.ua)
  │     ├── page.setViewport(fp.viewport)
  │     ├── page.emulateTimezone(fp.timezone)
  │     ├── page.setExtraHTTPHeaders({ Accept-Language })
  │     └── page.authenticate() if proxy has credentials
  └── closeBrowser(session) → void
        └── browser.close() with try/catch
```

## Related Code Files

**Create:**
- `src/seo-worker/services/browser-factory.service.ts`

**Imports from:**
- `utils/fingerprint-generator.ts` — `FingerprintProfile`
- NestJS: `@Injectable`, `Logger`
- `puppeteer-extra`, `puppeteer-extra-plugin-stealth`
- `puppeteer` (base, for `addExtra`)
- `fs` (Node built-in, for Chrome binary check)

## Implementation Steps

### Step 1 — Define interfaces (top of file)

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { addExtra } from 'puppeteer-extra';
import Stealth from 'puppeteer-extra-plugin-stealth';
import puppeteer, { Browser, Page } from 'puppeteer';
import { existsSync } from 'fs';
import { FingerprintProfile } from '../utils/fingerprint-generator';

export interface ProxyConfig {
  protocol: 'http' | 'https' | 'socks5';
  host: string;
  port: number;
  username?: string;
  password?: string;
}

export interface BrowserOptions {
  fingerprint: FingerprintProfile;
  proxy?: ProxyConfig;
  headless?: boolean; // default true, set false for dev/debug
}
<!-- Updated: Validation Session 1 - Added headless parameter -->

export interface BrowserSession {
  browser: Browser;
  page: Page;
  fingerprint: FingerprintProfile;
}
```

### Step 2 — Chrome binary resolution helper

```typescript
const CHROME_PATHS = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

function resolveChromePath(): string | undefined {
  return CHROME_PATHS.find(existsSync);
}
```

### Step 3 — `createBrowser` method

```typescript
async createBrowser(options: BrowserOptions): Promise<BrowserSession> {
  const { fingerprint, proxy, headless = true } = options;
  const pptr = addExtra(puppeteer).use(Stealth());

  const args = [
    '--disable-blink-features=AutomationControlled',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    `--window-size=${fingerprint.viewport.width},${fingerprint.viewport.height}`,
  ];

  if (proxy) {
    args.push(`--proxy-server=${proxy.protocol}://${proxy.host}:${proxy.port}`);
  }

  const browser = await pptr.launch({
    headless,
    executablePath: resolveChromePath(),
    args,
  });
  <!-- Updated: Validation Session 1 - headless configurable via DTO, default true -->

  const page = await this.setupPage(browser, fingerprint, proxy);
  return { browser, page, fingerprint };
}
```

### Step 4 — `setupPage` method

```typescript
async setupPage(
  browser: Browser,
  fp: FingerprintProfile,
  proxy?: ProxyConfig,
): Promise<Page> {
  const page = await browser.newPage();

  // Navigator overrides — must be before any navigation
  await page.evaluateOnNewDocument(
    (platform, deviceMemory, hardwareConcurrency) => {
      Object.defineProperty(navigator, 'webdriver',            { get: () => false });
      Object.defineProperty(navigator, 'platform',             { get: () => platform });
      Object.defineProperty(navigator, 'deviceMemory',         { get: () => deviceMemory });
      Object.defineProperty(navigator, 'hardwareConcurrency',  { get: () => hardwareConcurrency });
    },
    fp.platform,
    fp.deviceMemory,
    fp.hardwareConcurrency,
  );

  await page.setUserAgent(fp.ua);
  await page.setViewport(fp.viewport);
  await page.emulateTimezone(fp.timezone);
  await page.setExtraHTTPHeaders({ 'Accept-Language': fp.language });

  if (proxy?.username && proxy?.password) {
    await page.authenticate({ username: proxy.username, password: proxy.password });
  }

  return page;
}
```

### Step 5 — `closeBrowser` method

```typescript
async closeBrowser(session: BrowserSession): Promise<void> {
  try {
    await session.browser.close();
  } catch (err) {
    this.logger.warn(`Browser close error: ${(err as Error).message}`);
  }
}
```

### Step 6 — Wire up as `@Injectable()`

Full class:
```typescript
@Injectable()
export class BrowserFactoryService {
  private readonly logger = new Logger(BrowserFactoryService.name);

  // ... all methods above
}
```

## Todo List

- [ ] Create `src/seo-worker/services/browser-factory.service.ts`
- [ ] Implement `ProxyConfig`, `BrowserOptions`, `BrowserSession` interfaces
- [ ] Implement `resolveChromePath()` helper
- [ ] Implement `createBrowser()` with stealth + args + proxy
- [ ] Implement `setupPage()` with all navigator overrides + UA/viewport/tz/lang
- [ ] Implement `closeBrowser()` with try/catch
- [ ] Run `yarn tsc --noEmit` — confirm no errors

## Success Criteria

- `createBrowser()` returns a `BrowserSession` without throwing
- `page.evaluate(() => navigator.webdriver)` returns `false`
- `page.evaluate(() => navigator.platform)` matches the fingerprint platform
- Browser closes without uncaught errors
- File stays under 200 lines

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| `addExtra` import fails (ESM vs CJS) | Check puppeteer-extra v3 CJS export; use `require` if needed |
| `emulateTimezone` not available in older puppeteer | Requires puppeteer ≥ v2; v22 bundled — fine |
| Bundled Chromium detected by anti-bot | Document trade-off; real Chrome path recommended for prod |
| Memory leak if `closeBrowser` not called | Flows must always call `closeBrowser` in `finally` block |

## Security Considerations

- Proxy credentials must come from env vars, never hardcoded in DTOs or logs
- Log proxy host only (never username/password) in Logger output

## Next Steps

→ Phase 04: OnPageBehavior service (scroll, wait, link clicking)
→ Phase 05: Traffic flows consume both BrowserFactory + OnPageBehavior
