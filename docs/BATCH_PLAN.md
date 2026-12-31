# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 9 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch.

## Active Batch
### Batch B: Client Parity, Re-Check Dampening & Recruit Hold
- Carry `getProgramEffects` (or a scoped portion) and analyst support into client evaluations so client deadlines match firm pacing.
- Treat recent look rejections as doubt/cooldown in `secondThoughts.ts` (and/or scale `LOOK_AGAIN_DAYS` with skill/`lookMult`) to reduce repeated checks, while preserving a bounded fallback/activity floor so traders prefer imperfect/smaller trades over prolonged zero-trade stalls.
- Add an HR Manager recruit-hold action in `recruits.ts` without breaking save compatibility (`SAVE_VERSION` 9).
- Verification: run typecheck, build, targeted audit/save checks, and the test suite once at the end of Batch B.

## Completed / History
### Batch A (PR #188, pending merge)
- Read-only modifier-driven audit and telemetry (`batch-a-findings.md`, `desk/passes.ts`, `balance/audit.ts`, `passes.test.ts`); no hard fixes, `SAVE_VERSION` 9 unchanged, 1,858 tests passed.

## Backlog / Queue
- Batch C: Second Desk / Extra Teams, Building & Staff Slot Overhaul, Hiring Manager Pool Refresh & Vendors (optional early hook for concurrent evaluation slots tied to office/gear modifiers)
- Batch D: Content Registries (Archetypes with distinct base decision speeds, Traits, Perks, Skill Lines, Items with Trade-Offs), Progression Beyond 99, Level-Scaled Stock Look Breadth & Simultaneous Thoughts (scaling with levels/skills/items/perks against `EFFECT_REGISTRY.md` without runaway speed)

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- One PR per batch; run verification once at the end of that batch.
