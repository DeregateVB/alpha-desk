# Development state

Last update: 2026-12-31, on top of `main` at `1dd2d1c`.

## Current active batch

Batch B of `docs/BATCH_PLAN.md`, "Client Parity, Re-Check Dampening & Recruit Hold". Done with the pull request that brings this file.

- **Traders with clients** (feature `clientSupport`): the engineer's program saves them time (`look`, not `book`), and analysts of the firm give them a part of their time. One rule for all: `getHelpDesk` in `src/engine/accounts.ts`. No money crosses over. See `docs/firm-path.md`, "Clients".
- **Doubts after a no, and a floor under it** (feature `turnedDown`): `src/engine/secondThoughts.ts`, and the wait after an empty search in `src/engine/looks.ts`. See `docs/desk.md`, "After a no".
- **Asking a recruit to wait** (feature `recruitHold`): `src/engine/actions/recruits.ts`, rules in `src/engine/recruits.ts`. See `docs/people.md`, "Potential and recruits".

## Completed

- Working files for batches (pull request 187).
- Batch A (pull request 188), an audit without changes: [batch-a-findings.md](batch-a-findings.md).
- Batch B.

## Open

- Early news and what analysts find out about bosses still stay with the account of the firm. A trader with a client does not hear them.
- Doubts count for purchases only. A sale that somebody studied and left can be studied again at once.
- An order that the risk officer refused leaves no doubt.
- `getForecast` for clients does not count analysts and programs, so it is a little careful.
- The rest of the list in the findings of Batch A: smallest order, caution in a downturn, the inverse fund, gaps in the effects.
- Not started, on purpose: Batch C and D.

## Save migration status

- `SAVE_VERSION` stays 9 (`src/engine/state.ts`). No migration was needed.
- New and optional in a save: `desk.turnedDown`, `desk.quiet`, `bar` on a position, `isHeld` on a recruit. A save without them starts empty.

## Last checks

On 2026-12-31, with the code of this pull request:

- `npm run balance -- --audit` on Peter's four saves, before and after: the numbers are in `docs/desk.md`.
- `--together turnedDown,clientSupport --at 15 --games 32` and `trader-types --games 8 --against origin/main`: nothing beyond chance.
- `npm run balance -- --health`: before and after, the careless player of one station owns nothing for 67% of the time. New is one careless firm with nothing new for 4 minutes.
- `npm run ready`: the result is in the pull request.

## Next steps

1. Peter makes the next batch active in `docs/BATCH_PLAN.md`.
2. The next session copies the active batch into this file and starts it.
