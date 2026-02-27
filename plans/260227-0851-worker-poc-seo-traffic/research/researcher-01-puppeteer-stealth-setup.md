# Puppeteer + Stealth Setup Research (2025-2026)

Date: 2026-02-27 | Researcher: researcher-01

---

## 1. puppeteer-extra + Stealth Plugin Setup

### Install
```bash
npm install puppeteer puppeteer-extra puppeteer-extra-plugin-stealth
```

### TypeScript Usage
```typescript
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

const browser = await puppeteer.launch({ headless: true });
```

### Multiple Instances (NestJS pattern — use `addExtra`)
```typescript
import { addExtra } from 'puppeteer-extra';
import puppeteer from 'puppeteer';
import Stealth from 'puppeteer-extra-plugin-stealth';

// In a NestJS provider/service:
@Injectable()
export class BrowserService {
  private pptr = addExtra(puppeteer).use(Stealth());

  async launch() {
    return this.pptr.launch({ headless: true });
  }
}
```
`addExtra` is preferred over global singleton when running multiple workers.

---

## 2. Headless Chrome Detection Avoidance (2025)

### Key Signals Targeted by Anti-bots
- `navigator.webdriver` — primary flag, must be hidden
- Chrome DevTools Protocol (CDP) traces
- WebGL renderer/vendor mismatch
- Missing plugins (`navigator.plugins.length === 0`)
- Canvas/audio fingerprint consistency

### What Works in 2025
| Technique | Status |
|---|---|
| `--disable-blink-features=AutomationControlled` | Required |
| Stealth plugin evasion scripts | Effective baseline |
| Headful mode (`headless: false`) | Best, but resource heavy |
| Fake WebGL renderer injection | Effective |
| Real Chrome binary (not Chromium) | Strongly recommended |

### Launch Args
```typescript
const browser = await puppeteer.launch({
  headless: false, // or 'new' for Chrome Headless Shell
  args: [
    '--disable-blink-features=AutomationControlled',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-accelerated-2d-canvas',
    '--disable-gpu',
    '--window-size=1920,1080',
  ],
  executablePath: '/usr/bin/google-chrome', // real Chrome binary
});
```

### navigator.webdriver Override
```typescript
await page.evaluateOnNewDocument(() => {
  Object.defineProperty(navigator, 'webdriver', { get: () => false });
});
```

### Note on 2025 Evolution
Newer anti-bot systems (Cloudflare Turnstile, DataDome v3) now target **CDP connection traces** and **timing anomalies**, not just static flags. Stealth plugin alone is insufficient — behavioral simulation (delays, mouse movement) is now required.

---

## 3. Browser Fingerprint Randomization

### User-Agent Pool (sample — rotate per session)
```typescript
const UA_POOL = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
];

const ua = UA_POOL[Math.floor(Math.random() * UA_POOL.length)];
await page.setUserAgent(ua);
```

### Screen + Viewport (must match UA — Windows UA → Windows screen)
```typescript
const PROFILES = [
  { width: 1920, height: 1080, dpr: 1 },
  { width: 1366, height: 768,  dpr: 1 },
  { width: 1440, height: 900,  dpr: 2 },
  { width: 1280, height: 800,  dpr: 1 },
];
const profile = PROFILES[Math.floor(Math.random() * PROFILES.length)];
await page.setViewport({ width: profile.width, height: profile.height, deviceScaleFactor: profile.dpr });
```

### Timezone + Language (must be consistent with proxy geo)
```typescript
await page.emulateTimezone('America/New_York');  // match proxy region
await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });
```

### Device Memory + Hardware Concurrency Spoof
```typescript
await page.evaluateOnNewDocument(() => {
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 });
});
```

### fingerprint-suite (Apify) — production-grade option
```bash
npm install @apify/fingerprint-generator fingerprint-injector
```
Generates full consistent profiles; preferred for high-volume workers.

---

## 4. Proxy Configuration

### HTTP Proxy (no auth)
```typescript
const browser = await puppeteer.launch({
  args: ['--proxy-server=http://proxy-host:port'],
});
```

### HTTP/SOCKS5 with Auth
```typescript
const browser = await puppeteer.launch({
  args: ['--proxy-server=socks5://proxy-host:1080'],
});
const page = await browser.newPage();
await page.authenticate({ username: 'user', password: 'pass' });
```

### Per-Page Proxy (puppeteer-page-proxy)
```bash
npm install puppeteer-page-proxy
```
```typescript
import useProxy from 'puppeteer-page-proxy';
await useProxy(page, 'socks5://user:pass@host:1080');
```
Supports http/https/socks4/socks5 with auth. Useful for per-worker proxy rotation.

### Key Rules
- Do NOT mix `--proxy-server` arg with `page.authenticate()` interception — pick one
- SOCKS5 requires Chrome to be built with SOCKS support (standard builds: yes)
- 407 error = wrong credentials; 503 = proxy unreachable

---

## 5. Gaussian Random Delays (Box-Muller)

### Core Implementation
```typescript
/** Box-Muller transform: returns normal(mean, stdDev) value, clamped to [min, max] */
function gaussianDelay(mean: number, stdDev: number, min = 0, max = Infinity): number {
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.min(max, Math.max(min, Math.round(mean + z * stdDev)));
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

// Usage examples
await sleep(gaussianDelay(1500, 400, 800, 3000));  // navigation pause
await sleep(gaussianDelay(80, 25, 30, 200));        // keypress interval
await sleep(gaussianDelay(300, 80, 100, 600));      // click pre-delay
```

### Preset Profiles
```typescript
const DELAYS = {
  navigation:  { mean: 2000, std: 500,  min: 800,  max: 5000 },
  scroll:      { mean: 800,  std: 200,  min: 300,  max: 2000 },
  keypress:    { mean: 85,   std: 30,   min: 40,   max: 250  },
  mouseMove:   { mean: 50,   std: 15,   min: 20,   max: 120  },
  clickPre:    { mean: 250,  std: 80,   min: 100,  max: 500  },
};
```

---

## Summary

| Topic | Recommended Approach |
|---|---|
| Stealth install | `puppeteer-extra` + `StealthPlugin` + `addExtra` for NestJS |
| Detection evasion | `--disable-blink-features=AutomationControlled` + behavioral delays |
| Fingerprint | Per-session UA/viewport/timezone profile rotation; `fingerprint-suite` for prod |
| Proxy | `--proxy-server` arg + `page.authenticate()` or `puppeteer-page-proxy` |
| Delays | Box-Muller Gaussian with presets per action type |

---

## Unresolved Questions

1. Does `headless: 'new'` (Chrome Headless Shell mode) still evade modern anti-bots in 2026 or is full headful required?
2. fingerprint-suite vs manual spoofing — maintenance burden in monorepo context?
3. Per-request proxy rotation feasibility with `puppeteer-page-proxy` under high concurrency?
4. Cloudflare Turnstile bypass still viable with stealth alone in 2026, or requires residential proxies mandatory?

---

Sources:
- [puppeteer-extra npm](https://www.npmjs.com/package/puppeteer-extra)
- [puppeteer-extra-plugin-stealth npm](https://www.npmjs.com/package/puppeteer-extra-plugin-stealth)
- [Puppeteer Extra Tutorial 2026 - ZenRows](https://www.zenrows.com/blog/puppeteer-extra)
- [From Puppeteer stealth to Nodriver - castle.io](https://blog.castle.io/from-puppeteer-stealth-to-nodriver-how-anti-detect-frameworks-evolved-to-evade-bot-detection/)
- [Headless vs Headful Browsers 2025 - ScrapingAnt](https://scrapingant.com/blog/headless-vs-headful-browsers-in-2025-detection-tradeoffs)
- [Puppeteer Proxy Guide 2025 - Apify](https://blog.apify.com/puppeteer-proxy/)
- [puppeteer-page-proxy npm](https://www.npmjs.com/package/puppeteer-page-proxy)
- [Box-Muller Transform - Wikipedia](https://en.wikipedia.org/wiki/Box%E2%80%93Muller_transform)
- [fingerprint-suite - roundproxies](https://roundproxies.com/blog/fingerprint-suite/)
- [Puppeteer Fingerprinting Guide - Medium](https://medium.com/@datajournal/puppeteer-fingerprinting-guide-step-by-step-easy-4bfb5335e440)
