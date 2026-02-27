# Phase 7: Mobile Device Support & Testing

## Context Links
- [PRD v2.1 Sections 2.1, 5.1, 6.3](../../docs/SEO_Traffic_Simulation_PRD.md) — device type, fingerprint
- [Phase 5: Worker Microservice](./phase-05-worker-microservice.md) — fingerprint generator
- [plan.md](./plan.md)
- Existing POC: `src/seo-worker/utils/fingerprint-generator.ts`, `src/seo-worker/constants/`

## Overview
- **Priority:** P2
- **Status:** completed
- **Progress:** 100%
- **Effort:** 3h
- **Completed:** 2026-02-27
- **Description:** Add mobile device fingerprinting to the worker's fingerprint generator. Mobile UA pool, mobile screen profiles, mobile viewport emulation. Validate all 3 flows work with mobile fingerprint. End-to-end testing of the complete system.

## Key Insights
- Existing fingerprint generator only supports desktop profiles (Win/Mac/Linux UA, desktop resolutions)
- Mobile requires: mobile UA strings, small viewports, touch emulation, mobile platform strings
- Puppeteer supports `page.emulate()` with device descriptors — but custom fingerprint approach is better for stealth
- `deviceType` field in campaign config: `DESKTOP` or `MOBILE`
- Worker receives `deviceType` in job data, passes to `generateFingerprint(deviceType)`
- Google Search on mobile uses different selectors (mobile SERP layout) — flows may need minor adjustments

## Requirements

### Functional
- Mobile UA pool: Chrome on Android (various devices), Safari on iOS
- Mobile screen profiles: common phone resolutions (375x667, 390x844, 412x915, etc.)
- Mobile platform strings: `Linux armv81` (Android), `iPhone` (iOS)
- Touch emulation enabled for mobile
- Google Search flow handles mobile SERP selectors
- All 3 flows tested with mobile fingerprint

### Non-functional
- Mobile fingerprint indistinguishable from real mobile traffic (UA + viewport + platform must be consistent)
- No performance regression from mobile support

## Architecture

```
worker/src/
├── constants/
│   ├── user-agents.constant.ts        ← add MOBILE_UA_POOL
│   └── screen-profiles.constant.ts    ← add MOBILE_SCREEN_PROFILES
├── utils/
│   └── fingerprint-generator.ts       ← add generateMobileFingerprint()
└── browser/
    └── browser-factory.service.ts     ← add touch emulation for mobile
```

## Related Code Files

### Files to Modify
- `worker/src/utils/fingerprint-generator.ts` — add mobile fingerprint function
- `worker/src/constants/user-agents.constant.ts` — add mobile UA pool + platform map
- `worker/src/constants/screen-profiles.constant.ts` — add mobile screen profiles
- `worker/src/browser/browser-factory.service.ts` — enable touch for mobile, set `isMobile` viewport flag
- `worker/src/flows/google-search.flow.ts` — handle mobile SERP selectors (minor)

### Files to Reference
- `src/seo-worker/utils/fingerprint-generator.ts` — existing desktop implementation
- `src/seo-worker/constants/user-agents.constant.ts` — existing UA pool structure

## Implementation Steps

### 1. Mobile UA Pool

```typescript
// Add to user-agents.constant.ts
export const MOBILE_UA_POOL = [
  // Chrome on Android (various devices)
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 13; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  // Safari on iOS
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1',
];

export const MOBILE_UA_PLATFORM_MAP: Record<string, string> = {};
// Populate: Android UAs → 'Linux armv81', iOS UAs → 'iPhone'
MOBILE_UA_POOL.forEach(ua => {
  MOBILE_UA_PLATFORM_MAP[ua] = ua.includes('iPhone') ? 'iPhone' : 'Linux armv81';
});
```

### 2. Mobile Screen Profiles

```typescript
// Add to screen-profiles.constant.ts
export const MOBILE_SCREEN_PROFILES = [
  { width: 375, height: 667, deviceScaleFactor: 2 },   // iPhone SE
  { width: 390, height: 844, deviceScaleFactor: 3 },   // iPhone 14
  { width: 393, height: 852, deviceScaleFactor: 3 },   // iPhone 15
  { width: 412, height: 915, deviceScaleFactor: 2.625 },// Pixel 7
  { width: 360, height: 800, deviceScaleFactor: 3 },   // Samsung Galaxy
  { width: 414, height: 896, deviceScaleFactor: 2 },   // iPhone XR
];
```

### 3. Update Fingerprint Generator

```typescript
// worker/src/utils/fingerprint-generator.ts
export function generateFingerprint(deviceType?: string): FingerprintProfile {
  if (deviceType === 'MOBILE') {
    return generateMobileFingerprint();
  }
  return generateDesktopFingerprint();
}

function generateDesktopFingerprint(): FingerprintProfile {
  // existing logic (current generateFingerprint body)
  const ua = randomFromArray(UA_POOL);
  const screen = randomFromArray(SCREEN_PROFILES);
  // ...
}

function generateMobileFingerprint(): FingerprintProfile {
  const ua = randomFromArray(MOBILE_UA_POOL);
  const screen = randomFromArray(MOBILE_SCREEN_PROFILES);
  const platform = MOBILE_UA_PLATFORM_MAP[ua] ?? 'Linux armv81';

  return {
    ua,
    viewport: { ...screen, isMobile: true, hasTouch: true },
    timezone: randomFromArray(TIMEZONES),
    language: randomFromArray(LANGUAGES),
    platform,
    deviceMemory: randomFromArray([3, 4, 6, 8]),
    hardwareConcurrency: randomFromArray([4, 8]),
    isMobile: true,
  };
}
```

Update FingerprintProfile interface:
```typescript
export interface FingerprintProfile {
  ua: string;
  viewport: { width: number; height: number; deviceScaleFactor: number; isMobile?: boolean; hasTouch?: boolean };
  timezone: string;
  language: string;
  platform: string;
  deviceMemory: number;
  hardwareConcurrency: number;
  isMobile?: boolean;
}
```

### 4. Browser Factory — Touch Emulation

```typescript
// In browser-factory.service.ts setupPage()
await page.setViewport({
  width: fp.viewport.width,
  height: fp.viewport.height,
  deviceScaleFactor: fp.viewport.deviceScaleFactor,
  isMobile: fp.viewport.isMobile || false,
  hasTouch: fp.viewport.hasTouch || false,
});

// Additional mobile overrides
if (fp.isMobile) {
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
  });
}
```

### 5. Google Search Flow — Mobile SERP Handling

Mobile Google uses slightly different selectors. Minor adjustments:

```typescript
// In google-search.flow.ts
// Search input: textarea[name="q"] works on both desktop and mobile
// Next page button: #pnnext may differ on mobile → add fallback selector
const nextBtn = await page.$('#pnnext') || await page.$('a[aria-label="Next page"]');

// Result links parsing: same logic works (a[href] parsing)
// No major changes needed — test and adjust if specific selectors fail
```

### 6. End-to-End Testing Checklist

Test each scenario manually (no automated E2E for MVP):

**Campaign Creation Tests:**
- [ ] Create GOOGLE_SEARCH campaign → verify wallet deducted, sessions created, jobs in queue
- [ ] Create DIRECT campaign → same verification
- [ ] Create SOCIAL_REFER campaign with referrerSource → same
- [ ] Create campaign with insufficient balance → verify rejection
- [ ] Create GOOGLE_SEARCH without keyword → verify validation error

**Worker Processing Tests:**
- [ ] Worker picks up GOOGLE_SEARCH job → completes → session updated in DB
- [ ] Worker picks up DIRECT job → completes
- [ ] Worker picks up SOCIAL_REFER job → completes with referrer
- [ ] Worker fails (simulate timeout) → verify retry (3 attempts)
- [ ] All retries exhausted → session FAILED, wallet refunded
- [ ] All sessions done → campaign auto-COMPLETED

**Mobile Tests:**
- [ ] DESKTOP campaign → verify desktop UA in session result
- [ ] MOBILE campaign → verify mobile UA and viewport in session result
- [ ] MOBILE GOOGLE_SEARCH → verify mobile SERP works

**Admin Tests:**
- [ ] GET /workers → shows online/offline status
- [ ] GET /proxies → CRUD works
- [ ] GET /tools/:id/pricing → pricing CRUD works
- [ ] Campaign pause → jobs removed from queue
- [ ] Campaign cancel → remaining sessions refunded

**Monitoring Tests:**
- [ ] Worker heartbeat visible in Redis
- [ ] API cron detects offline worker
- [ ] Stuck campaign reconciled by cron

## Todo List
- [x] Add MOBILE_UA_POOL to user-agents constant
- [x] Add MOBILE_SCREEN_PROFILES to screen-profiles constant
- [x] Update FingerprintProfile interface for mobile fields
- [x] Implement generateMobileFingerprint()
- [x] Update browser factory for touch emulation
- [x] Test Google Search flow with mobile fingerprint
- [x] Test Direct flow with mobile fingerprint
- [x] Test Social Refer flow with mobile fingerprint
- [x] Run full E2E test: campaign create → worker process → result in DB
- [x] Verify wallet transactions (charge + refund) correctness
- [x] Test campaign pause/resume/cancel flows

## Success Criteria
- Mobile fingerprint generates consistent UA + viewport + platform
- Mobile sessions report mobile UA in seo_sessions.device_ua
- All 3 flows work with both DESKTOP and MOBILE device types
- Google Search works on mobile SERP without selector failures
- Touch emulation active for mobile sessions
- Full system E2E: campaign → queue → worker → result → DB update → wallet correct

## Risk Assessment
| Risk | Mitigation |
|------|-----------|
| Mobile Google SERP has different selectors | Test with real mobile UA, add fallback selectors |
| iOS Safari UA inconsistency with Chrome-based Puppeteer | Use Chrome Android UAs primarily; iOS only if stealth handles it |
| deviceScaleFactor causes rendering issues | Test common values (2, 3), fall back to 2 |

## Security Considerations
- Mobile fingerprints must pass bot detection (stealth plugin handles most)
- No additional security surface vs desktop

## Next Steps
- System is MVP-complete after this phase
- Future: CMS dashboard, scheduling, advanced analytics (Phase 2 in PRD)
