---
phase: 01
title: "Setup Dependencies & Folder Structure"
status: completed
effort: 30m
---

# Phase 01 — Setup Dependencies & Folder Structure

## Context Links
- Research: [Puppeteer + Stealth Setup](./research/researcher-01-puppeteer-stealth-setup.md)
- Plan overview: [plan.md](./plan.md)

## Overview

**Priority:** P1 — must complete first; all other phases depend on it.

Install Puppeteer packages, verify Chrome binary, and scaffold the module folder tree.

## Key Insights

- Use `puppeteer-extra` + `puppeteer-extra-plugin-stealth`; `addExtra` pattern (not global singleton) for NestJS multi-instance safety.
- Puppeteer v22+ ships with Chromium; for anti-detection, real Chrome binary is recommended. Verify at `/usr/bin/google-chrome` or `/usr/bin/chromium-browser`.
- `@types/puppeteer` is NOT needed for puppeteer ≥ v20 — types are bundled.
- `puppeteer-extra` has its own `@types/puppeteer-extra` but the module is typed via its own `.d.ts`.

## Requirements

- Install: `puppeteer`, `puppeteer-extra`, `puppeteer-extra-plugin-stealth`
- Verify Chrome/Chromium binary path
- Create module folder tree under `src/seo-worker/`
- All subdirectories: `constants/`, `dto/`, `flows/`, `services/`, `utils/`

## Architecture

```
src/seo-worker/
├── constants/
│   ├── user-agents.constant.ts
│   ├── screen-profiles.constant.ts
│   ├── social-referrers.constant.ts
│   └── delay-presets.constant.ts
├── dto/
│   └── run-session.dto.ts
├── flows/
│   ├── google-search.flow.ts
│   ├── direct.flow.ts
│   └── social-refer.flow.ts
├── services/
│   ├── browser-factory.service.ts
│   └── on-page-behavior.service.ts
├── utils/
│   ├── random-utils.ts
│   └── fingerprint-generator.ts
├── seo-worker.controller.ts
├── seo-worker.service.ts
└── seo-worker.module.ts
```

## Related Code Files

- Modify: `src/app.module.ts` — add `SeoWorkerTestModule` import (Phase 06)
- Create: all files under `src/seo-worker/` (Phases 02–06)

## Implementation Steps

1. Install packages:
   ```bash
   yarn add puppeteer puppeteer-extra puppeteer-extra-plugin-stealth
   ```

2. Verify Chrome binary availability:
   ```bash
   which google-chrome || which chromium-browser || which chromium
   # Also check:
   ls /usr/bin/google-chrome 2>/dev/null || echo "not found — will use bundled Chromium"
   ```
   Note: If no system Chrome, Puppeteer's bundled Chromium works but real Chrome is preferred for anti-detection.

3. Create folder structure:
   ```bash
   mkdir -p src/seo-worker/{constants,dto,flows,services,utils}
   ```

4. Verify TypeScript resolves puppeteer types — no `@types/puppeteer` needed:
   ```bash
   yarn tsc --noEmit 2>&1 | grep puppeteer || echo "Types OK"
   ```

## Todo List

- [ ] Run `yarn add puppeteer puppeteer-extra puppeteer-extra-plugin-stealth`
- [ ] Check Chrome binary path, document result in a comment in `browser-factory.service.ts`
- [ ] Create `src/seo-worker/` folder tree
- [ ] Confirm no TS type errors after install (`yarn tsc --noEmit`)

## Success Criteria

- `node_modules/puppeteer-extra` and `node_modules/puppeteer-extra-plugin-stealth` present
- `src/seo-worker/` directory exists with all subdirectories
- `yarn tsc --noEmit` passes (no type errors from new packages)

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| No system Chrome on CI | Fallback to bundled Chromium via `executablePath: undefined` |
| puppeteer-extra type conflicts with puppeteer | Pin compatible versions; check peer deps |
| Large binary download on install | Expected (~150MB); document in README |

## Next Steps

→ Phase 02: Implement core utilities (random-utils, fingerprint-generator, constants)
