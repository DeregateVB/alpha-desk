# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 9 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch.

## Active Batch
### Batch C: Offices, Forked Gear Catalog, Staff/Management Slots, Hiring Pool Refresh & Optional Concurrency Hooks
- Expanded offices (12 types): keep the 6 existing tiers and add same-price/bridge decisions (`Garage / Annex Loft`, `Research Den`, `Prime Execution Hub`, `Midtown Exchange Floor`, `Quant Campus`, `Sovereign Citadel / Orbital Hub`) with explicit seat vs. gear/room trade-offs and safe downgrade/storage handling.
- Forked gear catalog (+22 items, 28 total): keep the Level 1-3 base -> Level 4-6 exclusive fork with trade-offs across execution, research/macro, culture/burnout, risk/compliance, and living-world gear; check `EFFECT_REGISTRY.md` (wire data-only keys like `clumsyMult` where supported; flag any new key proposals rather than shipping dead stats).
- Staff & management slots / Second Desk: support hybrid hiring (autonomous chief hiring/scoring by default plus direct hire/routing to extra teams without wasting main-team seats), cash caps, seat limits, chief reassignment, and batched logs.
- Hiring Manager pool refresh, pin & growth: tie rotation to visible timers, firm growth/reputation supply, and HR/Hiring Manager hold/pin/scout mechanics alongside `recruitHold`.
- Optional concurrency hooks: add gated/capped concurrent evaluation hooks (preserving `SAVE_VERSION` 9 compatibility unless a migration is strictly required).
- Verification: run typecheck, build, targeted save/scenario checks, and the test suite once at the end of Batch C.

## Completed / History
### Batch B (PR #189, merged)
- Client program/analyst support parity (`clientSupport`), repeat-rejection dampening and `LOOK_AGAIN_DAYS` floor / anti-stall fallback (`turnedDown`), and HR recruit-hold action (`recruitHold`); 1,872 tests passed, `SAVE_VERSION` 9 unchanged.

### Batch A (PR #188)
- Read-only modifier-driven audit and telemetry (`batch-a-findings.md`, `desk/passes.ts`, `balance/audit.ts`, `passes.test.ts`); no hard fixes, `SAVE_VERSION` 9 unchanged, 1,858 tests passed.

## Backlog / Queue
- Batch D: Content Registries (Archetypes including a future dividend-focused trader with distinct base decision speeds, Traits, Perks, Skill Lines, Items with Trade-Offs), Progression Beyond 99, Level-Scaled Stock Look Breadth & Simultaneous Thoughts (scaling with levels/skills/items/perks against `EFFECT_REGISTRY.md` without runaway speed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- One PR per batch; run verification once at the end of that batch.
