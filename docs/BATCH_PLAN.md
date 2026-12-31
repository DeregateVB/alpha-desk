# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation). One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
### Batch I: Living Credit/Short Mechanics, Catalyst Intel & H Payoffs
- **Borrow-costed short/hedge & squeezes:** Wire `borrowBps` and `crowdingIndex` into firm-side short/hedge accrual, risk limits, and squeeze catalysts with explicit attribution.
- **Analyst catalyst lead:** Let high-mastery/specialist analysts spot `dealState` rumors and `guidanceDelta` shifts earlier.
- **Mandates & allocation priority:** Gate rotating desk mandates and IPO/primary allocation queues on era/level and firm reputation.
- **Hover parity & balance:** Add before/after hover deltas for items and titles, tune `src/data/mastery.ts` over long play, keep the smooth XP curve (no 99 jump), and stabilize `deskSkill` test timing.
- **Verification:** Run typecheck, build, targeted progression/credit tests, and the full test suite once at the end.

## Backlog / Queue
### Batch J (TBD)
- Expand per-sector stock depth from Batch G's 13–27 range toward 35–65, measure per-switch ROI, and add seasonal tournament scoreboards / visual badge checks.

## Completed / History
### Batch H (PR #195, merged as `6e44a14`)
- Continuous post-99 staff levels (up to 300) and stats (`src/engine/mastery.ts`, `src/data/mastery.ts`), `creditRegime` and `borrowBps`/`crowdingIndex` (`src/engine/credit.ts`), `MOST_THOUGHTS` 3->4 at level 200, v9 saves still loading (`SAVE_VERSION` 10 in config, 2,281 tests passed).
### Batch G (PR #194, merged)
- 299 stocks across 16 industries, `tags`, `hqRegion`, `chronicle`, peers/spillover/crowding hooks, `spinOffs`, catalysts, options delist payout fix, 9 switches (`SAVE_VERSION` 9, 2,270 tests passed).
### Batch F (PR #193, merged)
- Early/mid-game pacing, `84/99` unknown-firm cap, mentorship from level 8, client early-news parity, why-no-buy text, overhead runway HUD, Star Magnet boost (`SAVE_VERSION` 9, 1,982 tests passed).
### Batch E (PR #192, merged)
- Batch E registries, `honours.ts`, Skill Tree/Items filters, `breadthMult`/`channelMult`/dividend-taste wiring (`SAVE_VERSION` 9, 1,974 tests passed).
### Batch D (PR #191, merged)
- Dividend/Options Traders, Industry Specialists, spillover, gated `sideLooks`, beyond-99 XP pacing (`SAVE_VERSION` 9, 1,969 tests passed).
### Batch C (PR #190, merged as `fd64f17`)
- 12 offices, 28 forked gear items, Second Desk hybrid hiring, pool refresh/pin/scout, gated `sideLooks` (`SAVE_VERSION` 9).
### Batch B (PR #189, merged)
- Client program/analyst parity, `secondThoughts` dampening + anti-stall floor, `LOOK_AGAIN_DAYS`, HR recruit hold (`SAVE_VERSION` 9, 1,872 tests passed).
### Batch A (PR #188, merged)
- Read-only modifier-driven audit and telemetry (`SAVE_VERSION` 9, 1,858 tests passed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- Model routing: Sonnet for tables/wiring/UI/tests; Opus only for credit/short risk invariants, save/migration edge cases, or final PR review.
- One PR per batch; run verification once at the end.
