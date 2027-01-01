# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 10 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
None. Batch J is done. Peter makes the next one active.

## Backlog / Queue
### Batch K (TBD)
- Tune `src/data/mastery.ts` curves using Batch J's checkpointed balance artifacts, audit seasonal tournament rules, and verify built-screen badges/company facts.

## Completed / History
### Batch J: Expansion Horizon, Living Ecosystem & Checkpointed Balance Lab
- Era and new-stock queue hooks, charter results and borrow costs, rival moods and tiers, 29 more stocks (328, at least 20 per industry), resumable `--checkpoint` balance runs, `deskSkill` split into one test per game (`SAVE_VERSION` 10).
### Batch I (PR #196, merged)
- Borrow-costed put/hedge accrual & squeeze hooks, analyst early read on deals/outlooks, desk charters, item/title before-and-after previews (`SAVE_VERSION` 10, 2,291 tests passed).
### Batch H (PR #195, merged as `6e44a14`)
- Continuous post-99 staff levels (up to 300) and stats (`src/engine/mastery.ts`, `src/data/mastery.ts`), `creditRegime`, `borrowBps`/`crowdingIndex`, `MOST_THOUGHTS` 3->4 at level 200, v9 saves still loading (2,281 tests passed).
### Batch G (PR #194, merged)
- 299 stocks across 16 industries, `tags`, `hqRegion`, `chronicle`, peers/spillover/crowding hooks, `spinOffs`, catalysts, options delist payout fix, 9 switches (`SAVE_VERSION` 9, 2,270 tests passed).
### Batch F (PR #193, merged)
- Early/mid-game pacing, `84/99` unknown-firm cap, mentorship from level 8, client early-news parity, why-no-buy text, overhead runway HUD, Star Magnet boost (`SAVE_VERSION` 9, 1,982 tests passed).
### Batch E (PR #192, merged)
- Batch E registries, `honours.ts`, Skill Tree/Items filters, `breadthMult`/`channelMult`/dividend-taste wiring (`SAVE_VERSION` 9, 1,974 tests passed).
### Batch D (PR #191, merged)
- Dividend/Options Traders, Industry Specialists, spillover, gated `sideLooks`, beyond-99 XP pacing (`SAVE_VERSION` 9, 1,969 tests passed).
### Batch C (PR #190, merged as `fd64f17`)
- 12 offices, 28 forked gear items, Second Desk hybrid hiring, pool refresh/pin/scout, gated `sideLooks` (`SAVE_VERSION` 9, 1,951 tests passed).
### Batch B (PR #189, merged)
- Client program/analyst parity, `secondThoughts` dampening + anti-stall floor, `LOOK_AGAIN_DAYS`, HR recruit hold (`SAVE_VERSION` 9, 1,872 tests passed).
### Batch A (PR #188, merged)
- Read-only modifier-driven audit and telemetry (`SAVE_VERSION` 9, 1,858 tests passed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- Model routing: Sonnet for catalogs, wiring, UI parity, and routine tests; escalate to Opus for architecture trade-offs, save/migration invariants, or final PR review.
- One PR per batch; justify any long soak outside normal PR verification.
