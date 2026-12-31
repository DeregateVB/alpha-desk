# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation). One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
### Batch H: Unified RPG Progression, Post-99 Level & Stat Scaling & Unlocks
- **Clean break (`SAVE_VERSION` 10):** Backward compatibility with `SAVE_VERSION` 9 is NOT required for Batch H only. Bump `SAVE_VERSION` cleanly to 10 and update `docs/SCHEMA_SNAPSHOT.md` instead of writing legacy hydration shims.
- **De-mystify 99 (Levels & Stats):** Continuous RPG progression for both `MAX_STAFF_LEVEL` (1–300+, future-ready `ERA_LEVEL_CAPS`) and stats (`masteryRank`, `overflowStatCurve`, `roleMasteryAxis`).
- **Concrete unlocks & modifiers:** Extend `LESSON_BY_LEVEL`, `WATCH_BY_LEVEL`, `CHANNELS_BY_LEVEL`, `THOUGHTS_AT_ONCE`, `sideLooks`, `getLessonShare`, `sees` fidelity, and `StaffCard` band-delta tooltips.
- **Regime & save hygiene:** Wire `creditRegime`, `borrowBps`/`crowdingIndex`, and `bandPromotionGate`; keep `accounts.firm` isolated; guard `chronicle` / save-size growth from Batch G (~250 kB baseline) and keep the 11 over-cap skill-line test intact.
- **Verification:** Run typecheck, build, fresh `SAVE_VERSION` 10 checks, and targeted progression tests once at the end.

## Backlog / Queue
### Batch I (TBD)
- Expand IPO/primary-market allocation queues, optional desk mandates/seasonal tournaments, industry depth follow-up (13–27 toward 35–65/sector), and per-switch ROI checks.

## Completed / History
### Batch G (PR #194, merged)
- 299 stocks across 16 industries, `tags`, `hqRegion`, `chronicle`, peers/spillover/crowding hooks, `spinOffs`, catalysts, options delist payout fix, 9 switches (`SAVE_VERSION` 9, 2,270 tests passed; ~250 kB larger saves noted).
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
- Model routing: Sonnet for tables/wiring/UI/tests; Opus only for `SAVE_VERSION` 10 edge cases, modifier-cap invariants, or final PR review.
- One PR per batch; run verification once at the end.
