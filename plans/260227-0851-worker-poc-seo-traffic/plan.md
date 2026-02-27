---
title: "Worker POC — SEO Traffic Simulation"
description: "NestJS Puppeteer-based POC module simulating organic SEO traffic via Google search, direct, and social referral flows."
status: completed
priority: P1
effort: 6h
branch: main
tags: [puppeteer, seo, traffic-simulation, poc, nestjs]
created: 2026-02-27
---

# Worker POC — SEO Traffic Simulation

## Overview

Standalone NestJS module (`SeoWorkerModule`) that simulates browser sessions via Puppeteer + Stealth. No DB, no BullMQ — just a single `POST /api/v1/test/run-session` endpoint.

Three traffic flows: `GOOGLE_SEARCH`, `DIRECT`, `SOCIAL_REFER`.

## Module Location

`src/seo-worker/`

## Phases

| # | Phase | Effort | Status |
|---|-------|--------|--------|
| 01 | [Setup Dependencies](./phase-01-setup-dependencies.md) | 30m | completed |
| 02 | [Core Utilities](./phase-02-core-utilities.md) | 1h | completed |
| 03 | [Browser Factory](./phase-03-browser-factory.md) | 1h | completed |
| 04 | [On-Page Behavior](./phase-04-on-page-behavior.md) | 1h | completed |
| 05 | [Traffic Flows](./phase-05-traffic-flows.md) | 1.5h | completed |
| 06 | [Test Endpoint](./phase-06-test-endpoint.md) | 1h | completed |

## Key Dependencies

- Phase 02 must complete before 03, 04, 05
- Phase 03 must complete before 05
- Phase 04 must complete before 05
- Phase 05 must complete before 06

## Research Reports

- [Puppeteer + Stealth Setup](./research/researcher-01-puppeteer-stealth-setup.md)
- [Google Search Automation](./research/researcher-02-google-search-automation.md)

## Validation Log

### Session 1 — 2026-02-27
**Trigger:** Initial plan validation before implementation
**Questions asked:** 4

#### Questions & Answers

1. **[Architecture]** How should headless mode be configured for the browser?
   - Options: Hardcoded `headless: true` | Configurable via DTO field (default true) | Environment variable
   - **Answer:** Configurable via DTO field (default true)
   - **Rationale:** Allows developers to set `headless: false` during dev/debug to visually inspect browser behavior, while defaulting to headless for normal operation.

2. **[Risk]** What should happen when Google Search selectors fail (e.g., `textarea[name="q"]` not found)?
   - Options: Throw error immediately | Fallback to Direct flow | Retry with ARIA selector
   - **Answer:** Fallback to Direct flow
   - **Rationale:** Maximizes session success rate. If Google UI changes break selectors, the session still completes via Direct flow rather than failing entirely.

3. **[Assumptions]** What should the default navigation timeout be?
   - Options: 30s (per PRD) | 45s (more lenient) | 60s (very lenient)
   - **Answer:** 30s (per PRD)
   - **Rationale:** Aligns with PRD specification. 30s is sufficient for most pages; longer timeouts waste resources on truly unreachable sites.

4. **[Scope]** What should the module directory be named?
   - Options: `src/seo-worker-test/` (temporary POC) | `src/seo-worker/` (use for prod)
   - **Answer:** `src/seo-worker/` (use for prod directly)
   - **Rationale:** Avoids a rename migration later. POC code will evolve into production module — naming it correctly from the start saves refactoring effort.

#### Confirmed Decisions
- **Headless mode**: Configurable via `headless` DTO field (default `true`) — enables visual debugging
- **Selector failure**: Fallback to Direct flow — maximizes session success rate
- **Navigation timeout**: 30s — per PRD specification
- **Module name**: `src/seo-worker/` — production-ready naming from start

#### Action Items
- [x] Rename all `seo-worker-test` references to `seo-worker` across all phase files
- [x] Add `headless` boolean field to DTO and propagate to BrowserFactory
- [x] Change timeout from 45s to 30s in Phase 03 and Phase 05
- [x] Add selector failure fallback logic in Phase 05 google-search flow

#### Impact on Phases
- Phase 01: Rename folder `src/seo-worker-test/` → `src/seo-worker/`
- Phase 02: Rename file paths from `src/seo-worker-test/` → `src/seo-worker/`
- Phase 03: Add `headless` parameter to `BrowserOptions`; change timeout 45s → 30s
- Phase 04: Rename file paths from `src/seo-worker-test/` → `src/seo-worker/`
- Phase 05: Google search selector fail → fallback to Direct; timeout 45s → 30s; rename paths
- Phase 06: Add `headless: boolean` field to DTO (default true); rename all class/module/file references
