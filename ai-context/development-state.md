# Development state

Last update: 2026-12-30, on top of `main` at `434baeb` (pull request 186).

## Current active batch

None. `docs/BATCH_PLAN.md` waits for Peter's plan.

## Completed

- Working files for batches: this folder, the empty batch plan, `docs/EFFECT_REGISTRY.md` and `docs/SCHEMA_SNAPSHOT.md`. No change to the game.

## Open

- No batch items yet.
- Found while listing the effects, not fixed: see "Not wired" in `docs/EFFECT_REGISTRY.md`.

## Save migration status

- `SAVE_VERSION` is 9 (`src/engine/state.ts`). `MIGRATIONS` has every step from 1 to 9.
- No migration is pending.

## Last checks

`npm run check` on 2026-12-30: types fine, 1,690 tests passed, none failed. 163 slow ones are left out by that command. The files in `src/` are the same as on `main`.

## Next steps

1. Peter pastes the plan into `docs/BATCH_PLAN.md`.
2. The next session copies the active batch into this file and starts it.
