# Brainstorm: Frontend Integration Documentation

## Problem Statement
Need comprehensive FE docs for AI agents to implement full SEO Traffic Simulation CMS frontend — auth, campaigns, admin dashboard, wallet — without reading backend code.

## Decisions
| Decision | Choice | Rationale |
|----------|--------|-----------|
| FE Location | Separate repo | Docs = API contract + types only |
| Target audience | AI Agent (Claude/Cursor) | Structured, machine-readable, full context |
| Scope | Admin + Regular User | Both admin dashboard + user dashboard |
| Language | English | International standard |
| Doc structure | Single comprehensive file | Simple to reference, ~800 lines |
| UI detail | Component list per page | AI chooses layout, no ASCII wireframes |

## Document Outline
1. **Overview & Auth** (~80 lines) — JWT flow, route protection, response format
2. **TypeScript Types** (~150 lines) — All enums, entity interfaces, DTOs, response wrappers
3. **API Reference** (~250 lines) — 32+ endpoints, grouped by module
4. **Pages & Routes** (~200 lines) — Route table, per-page component + data specs
5. **Business Logic** (~80 lines) — Cost calc, campaign lifecycle, wallet ops
6. **Patterns** (~40 lines) — Query keys, error handling, pagination

## Key Data Sources
- Backend exploration report: `plans/reports/Explore-260301-2016-seo-backend-deep-dive.md`
- PRD: `docs/SEO_Traffic_Simulation_PRD.md`
- System architecture: `docs/system-architecture.md`

## Next Step
Write `docs/frontend-integration.md` based on this outline.
