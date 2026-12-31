# Development state

Last update: 2026-12-31, on top of `main` at `caa69b6`.

## Current active batch

Batch C of `docs/BATCH_PLAN.md`, "Offices, Forked Gear Catalog, Staff/Management Slots, Hiring Pool Refresh & Optional Concurrency Hooks". Done with the pull request that brings this file.

- **12 offices** (feature `officeChoices`): six beside the road, `OFFICE_CHOICES` in `src/data/offices.ts`, moves in `getOfficeMoves` and `moveOffice`. See `docs/desk.md`, "Office and equipment".
- **28 pieces of gear**: 22 new ones in `src/data/gear/`, each with two directions and a theme.
- **Hiring for the second desk** (feature `teamHiring`): `src/engine/actions/teamHiring.ts`. See `docs/firm-path.md`, "Extra teams".
- **Pool of recruits** (feature `hiringPool`): `src/engine/hiringPool.ts`. See `docs/people.md`, "Potential and recruits".
- **Several thoughts at once**: a hook, off. `THOUGHTS_AT_ONCE` in `src/data/config.ts`, `src/engine/desk/sideLooks.ts`.

## Completed

- Working files for batches (pull request 187).
- Batch A (pull request 188), an audit without changes: [batch-a-findings.md](batch-a-findings.md).
- Batch B (pull request 189).
- Batch C.

## Open

- Keys that were proposed and not built, and what the gear does instead: `docs/EFFECT_REGISTRY.md`, "Not wired".
- There are no pictures for the new offices and gear. A badge stands for each, as for the old ones.
- There is still one place for an extra team. Two chiefs who change places can only be seen in a test until there is a second one, and before that traders have to take turns (`docs/engine.md`, "Speed").
- Not measured: what the thinking hook brings in money, and what a known firm gains from better recruits over many hours.
- A rival firm only climbs the road and never picks an office beside it.
- From Batch B: early news and what analysts find out about bosses stay with the account of the firm, doubts count for purchases only, and an order that the risk officer refused leaves no doubt.
- The rest of the list in the findings of Batch A.
- Not started, on purpose: Batch D (levels past 99, dividend traders).

## Save migration status

- `SAVE_VERSION` stays 9 (`src/engine/state.ts`). No migration was needed.
- New and optional in a save: `hiring` on a team, `isPinned` on a recruit, `recruits.nextRefreshTick`, `recruits.scoutFor`, `desk.sideLooks`. A save without them behaves as before.
- New ids of offices and gear, and the new team events `hired` and `chiefGone`.

## Last checks

On 2026-12-31, with the code of this pull request:

- `npm run fingerprint`: with the growth of the pool and the 22 new items taken out for the test, all 34 saved games play exactly as before. So offices, teams, the hook and the rest change nothing for a player who does not use them.
- `npm run balance -- --journey gear --hours 5` and `gear-kinds`: the numbers are in `docs/desk.md`. No new item is better alone than the best of the old ones.
- `npm run balance -- --health`: the same two remarks as after Batch B, both about careless players.
- `npm run balance -- --robot`: the new buttons break nothing. It still finds small differences after loading (the supplier of a trade, plans of the rival firm), which it also finds without this batch. One of a trader who studied a share that is gone showed up only in this run. The code that loads it follows the same rule as before.
- `npm run ready`: the result is in the pull request.

## Next steps

1. Peter makes the next batch active in `docs/BATCH_PLAN.md`.
2. The next session copies the active batch into this file and starts it.
