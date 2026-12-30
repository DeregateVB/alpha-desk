# Development state

Last update: 2026-12-30, on top of `main` at `e8049a9`.

## Current active batch

Batch A of `docs/BATCH_PLAN.md`, "Modifier-Driven Audit & Telemetry (No Hard Fixes)". Done with the pull request that brings this file.

- Audit of idle cash, orders of day traders, the inverse fund, people who look for a job and the pace of decisions: [batch-a-findings.md](batch-a-findings.md).
- Skip and hold codes for every look at the desk: `src/engine/desk/passes.ts`, read by `npm run balance -- --audit`.
- Gaps of the effect registry as notes: "Not wired" in `docs/EFFECT_REGISTRY.md`.

## Completed

- Working files for batches (pull request 187).
- Batch A. No rule, number or price of the game changed.

## Open

- Nothing that the audit found is fixed, on purpose. The list for later batches is at the end of the findings.
- Map, changelog and readme are left out, because the player notices nothing.

## Save migration status

- `SAVE_VERSION` is 9 (`src/engine/state.ts`). `MIGRATIONS` has every step from 1 to 9.
- No migration is needed or pending: Batch A saves nothing. Four saves of Peter from December 27 and 28 load without a single changed value.

## Last checks

On 2026-12-30, with the code of this pull request:

- `npm run fingerprint`: the same letters before and after for all 34 fixed games, so the game plays exactly the same.
- `npm run check`: types fine, 1,694 tests passed. One failed, because `docs/files.md` named a file twice. It passed after the fix.
- `npm run ready`, with the slow tests: the result is in the pull request.
- Peter's four saves: version 9 before and after, no value changed by loading, no broken number after 60 market days.

## Next steps

1. Peter picks what Batch B is, in `docs/BATCH_PLAN.md`.
2. The next session copies the active batch into this file and starts it.
