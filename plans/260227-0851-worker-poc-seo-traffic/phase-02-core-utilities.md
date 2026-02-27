---
phase: 02
title: "Core Utilities — Random, Fingerprint, Constants"
status: completed
effort: 1h
---

# Phase 02 — Core Utilities

## Context Links
- Research: [Puppeteer + Stealth Setup §4-5](./research/researcher-01-puppeteer-stealth-setup.md)
- Plan overview: [plan.md](./plan.md)
- Blocked by: Phase 01

## Overview

**Priority:** P1 — consumed by every other phase.

Implement stateless pure utility functions and constant pools. No NestJS DI — plain TS modules imported directly.

## Key Insights

- Box-Muller gaussian: `z = sqrt(-2*ln(u1)) * cos(2π*u2)` — clamp to `[min, max]` to prevent outliers blocking the UI thread.
- Fingerprint consistency rule: UA platform (Windows/Mac/Linux) MUST match screen resolution profile AND timezone. E.g., Windows UA → 1920×1080 or 1366×768 profile → `America/New_York` or `Europe/London`.
- `deviceMemory` values per spec: only `0.25 | 0.5 | 1 | 2 | 4 | 8` are valid. Use 4 or 8.
- `hardwareConcurrency` realistic range: 2–16 (even numbers only).
- Keep UA pool current: Chrome 130–133, Firefox 132–135, Edge 130–132.

## Requirements

### `utils/random-utils.ts`
- `gaussianDelay(mean, stdDev, min, max): number` — Box-Muller, integer ms
- `sleep(ms): Promise<void>`
- `randomFromArray<T>(arr: T[]): T`
- `randomInt(min, max): number` — inclusive both ends
- `randomBool(probability?: number): boolean` — default 0.5

### `utils/fingerprint-generator.ts`
- `FingerprintProfile` interface: `{ ua, viewport, timezone, language, platform, deviceMemory, hardwareConcurrency }`
- `generateFingerprint(): FingerprintProfile` — picks consistent set

### `constants/user-agents.constant.ts`
- `UA_POOL: string[]` — 10+ entries, Chrome/Firefox/Edge, Windows/Mac/Linux
- `UA_PLATFORM_MAP: Record<string, string>` — maps UA string fragment to platform string

### `constants/screen-profiles.constant.ts`
- `ScreenProfile` interface: `{ width, height, deviceScaleFactor }`
- `SCREEN_PROFILES: ScreenProfile[]` — 6 realistic desktop profiles

### `constants/social-referrers.constant.ts`
- `SOCIAL_REFERRERS: string[]` — Facebook, Twitter/X, Instagram, LinkedIn, TikTok

### `constants/delay-presets.constant.ts`
- `DelayPreset` interface: `{ mean, std, min, max }`
- `DELAY_PRESETS` object with keys: `navigation`, `scroll`, `keypress`, `clickPre`, `pageWait`

## Architecture

All files are pure TS modules (no decorators, no DI). Imported by services and flows.

```
utils/random-utils.ts         ← gaussianDelay, sleep, helpers
utils/fingerprint-generator.ts ← generateFingerprint()
constants/user-agents.constant.ts
constants/screen-profiles.constant.ts
constants/social-referrers.constant.ts
constants/delay-presets.constant.ts
```

Data flow: `fingerprint-generator` reads from `user-agents.constant` + `screen-profiles.constant` and returns a consistent `FingerprintProfile`.

## Related Code Files

**Create:**
- `src/seo-worker/utils/random-utils.ts`
- `src/seo-worker/utils/fingerprint-generator.ts`
- `src/seo-worker/constants/user-agents.constant.ts`
- `src/seo-worker/constants/screen-profiles.constant.ts`
- `src/seo-worker/constants/social-referrers.constant.ts`
- `src/seo-worker/constants/delay-presets.constant.ts`

## Implementation Steps

### Step 1 — `constants/delay-presets.constant.ts`

```typescript
export interface DelayPreset {
  mean: number; std: number; min: number; max: number;
}

export const DELAY_PRESETS: Record<string, DelayPreset> = {
  navigation: { mean: 2000, std: 500,  min: 800,  max: 5000 },
  scroll:     { mean: 800,  std: 200,  min: 300,  max: 2000 },
  keypress:   { mean: 85,   std: 30,   min: 40,   max: 250  },
  clickPre:   { mean: 250,  std: 80,   min: 100,  max: 500  },
  pageWait:   { mean: 8000, std: 2000, min: 4000, max: 18000 },
};
```

### Step 2 — `constants/user-agents.constant.ts`

Include 12 UAs: Chrome 130–133 on Win/Mac/Linux, Firefox 132–135 on Win/Mac, Edge 131 on Win.

Map each UA to platform string (`Win32`, `MacIntel`, `Linux x86_64`) in `UA_PLATFORM_MAP`.

### Step 3 — `constants/screen-profiles.constant.ts`

```typescript
export interface ScreenProfile {
  width: number; height: number; deviceScaleFactor: number;
}
export const SCREEN_PROFILES: ScreenProfile[] = [
  { width: 1920, height: 1080, deviceScaleFactor: 1 },
  { width: 1366, height: 768,  deviceScaleFactor: 1 },
  { width: 1440, height: 900,  deviceScaleFactor: 2 },
  { width: 1280, height: 800,  deviceScaleFactor: 1 },
  { width: 1600, height: 900,  deviceScaleFactor: 1 },
  { width: 2560, height: 1440, deviceScaleFactor: 2 },
];
```

### Step 4 — `constants/social-referrers.constant.ts`

```typescript
export const SOCIAL_REFERRERS: string[] = [
  'https://www.facebook.com/',
  'https://t.co/',
  'https://l.instagram.com/',
  'https://www.linkedin.com/',
  'https://www.tiktok.com/',
  'https://www.reddit.com/',
];
```

### Step 5 — `utils/random-utils.ts`

```typescript
/** Box-Muller: returns gaussian sample clamped to [min, max], integer ms */
export function gaussianDelay(
  mean: number, stdDev: number, min = 0, max = Infinity,
): number {
  const u1 = Math.random() || 1e-10; // avoid log(0)
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.round(Math.min(max, Math.max(min, mean + z * stdDev)));
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));

export function randomFromArray<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomBool(probability = 0.5): boolean {
  return Math.random() < probability;
}
```

### Step 6 — `utils/fingerprint-generator.ts`

```typescript
import { randomFromArray, randomInt } from './random-utils';
import { UA_POOL, UA_PLATFORM_MAP } from '../constants/user-agents.constant';
import { SCREEN_PROFILES } from '../constants/screen-profiles.constant';

export interface FingerprintProfile {
  ua: string;
  viewport: { width: number; height: number; deviceScaleFactor: number };
  timezone: string;
  language: string;
  platform: string;
  deviceMemory: number;          // valid values: 4 | 8
  hardwareConcurrency: number;   // 2 | 4 | 8 | 12 | 16
}

const TIMEZONES = [
  'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Europe/London', 'Europe/Paris', 'Asia/Tokyo',
];

const LANGUAGES = ['en-US,en;q=0.9', 'en-GB,en;q=0.9', 'en-US,en;q=0.8,fr;q=0.7'];
const MEMORY_OPTIONS = [4, 8] as const;
const CONCURRENCY_OPTIONS = [2, 4, 8, 12] as const;

export function generateFingerprint(): FingerprintProfile {
  const ua = randomFromArray(UA_POOL);
  const screen = randomFromArray(SCREEN_PROFILES);
  const platform = UA_PLATFORM_MAP[ua] ?? 'Win32';

  return {
    ua,
    viewport: screen,
    timezone: randomFromArray(TIMEZONES),
    language: randomFromArray(LANGUAGES),
    platform,
    deviceMemory: randomFromArray([...MEMORY_OPTIONS]),
    hardwareConcurrency: randomFromArray([...CONCURRENCY_OPTIONS]),
  };
}
```

## Todo List

- [ ] Create `constants/delay-presets.constant.ts`
- [ ] Create `constants/user-agents.constant.ts` (12 UAs + platform map)
- [ ] Create `constants/screen-profiles.constant.ts`
- [ ] Create `constants/social-referrers.constant.ts`
- [ ] Create `utils/random-utils.ts` (gaussianDelay, sleep, helpers)
- [ ] Create `utils/fingerprint-generator.ts`
- [ ] Run `yarn tsc --noEmit` — confirm no errors

## Success Criteria

- All 6 files compile without errors
- `generateFingerprint()` returns consistent platform/screen/UA combinations
- `gaussianDelay(1000, 300, 500, 3000)` never returns < 500 or > 3000
- `sleep(100)` resolves in ≈100ms

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| UA pool stale (old Chrome versions) | Pin to Chrome 130–133 range; easy to extend array |
| Platform mismatch (Linux UA + Win screen) | UA_PLATFORM_MAP enforces correct mapping |
| `log(0)` in gaussianDelay | Guard: `u1 = Math.random() \|\| 1e-10` |

## Next Steps

→ Phase 03: BrowserFactory service (consumes fingerprint-generator + delay-presets)
→ Phase 04: OnPageBehavior service (consumes random-utils + delay-presets)
