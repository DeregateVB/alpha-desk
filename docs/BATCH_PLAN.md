# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 9 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
### Batch F: Early/Mid-Game Pacing, Balance Audit, Hook Completion & Perf Hygiene
- Enforce 1,000+ hour hire potential curves: early hires keep perk/item access with lower stat/growth ceilings; mid/late hires unlock higher potential and stronger synergy with `sideLooks`, `breadthMult`, and `channelMult`.
- Audit PR #192 content in longer runs: check the 11 over-cap skill lines, veteran item/title scaling, and Batch D options pricing across all archetypes (including quant open-trade counts).
- Improve early/mid-game flow (no AFK mode, no social layer):
  - Tighten idle-cash/sizing diagnostics, stop/exit clarity, and client-trader early-news/signal parity.
  - Smooth mid-game office/seat/upkeep transitions and add a scoped mentor/coaching hook so early hires stay useful without replacing high-potential recruits.
- Calculation & performance improvements:
  - Cache/dirty-flag perk & layer resolutions and avoid redundant full-universe scans in hot desk/report/proof passes.
  - Reuse deterministic replay fixtures where appropriate in balance checks and keep background firm/company work minimal.
- Finish small wiring gaps: `Star Magnet` recruit-pool hook, `titles` / `skillBooks` / `honours.ts` edge cases, and documented status for remaining `EFFECT_REGISTRY.md` gaps (`sees` on analysts, `sees.people`).
- Verification: run typecheck, build, balance/health checks, and the test suite once at the end of Batch F.

## Completed / History
### Batch E (PR #192, merged)
- Added Batch E registries under `src/data/batchE/` plus `honours.ts`, Skill Tree/Items grouping & filters, and `breadthMult`/`channelMult`/dividend-taste wiring (`SAVE_VERSION` 9, 1,974 tests passed).
### Batch D (PR #191, merged)
- Added Dividend Traders, Options Traders, Industry Specialists, two new analysts, anti-paralysis spillover, gated `sideLooks` concurrency, and beyond-99 XP pacing (`SAVE_VERSION` 9, 1,969 tests passed).
### Batch C (PR #190, merged as `fd64f17`)
- Expanded to 12 offices, 28 forked gear items, Second Desk hybrid hiring, hiring pool refresh/pin/scout, and gated `sideLooks` hook (`SAVE_VERSION` 9, 1,951 tests passed).
### Batch B (PR #189, merged)
- Client program/analyst parity, `secondThoughts` dampening + anti-stall floor, `LOOK_AGAIN_DAYS` scaling, and HR recruit hold (`SAVE_VERSION` 9, 1,872 tests passed).
### Batch A (PR #188, merged)
- Read-only modifier-driven audit and telemetry (`batch-a-findings.md`, `desk/passes.ts`, `balance/audit.ts`, `passes.test.ts`); no hard fixes, `SAVE_VERSION` 9 unchanged, 1,858 tests passed.

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- Model routing: prefer Sonnet-class execution for standard wiring, catalog audits, and UI polish; escalate to Opus-class reasoning only for complex cross-system debugging, migrations, or final review.
- One PR per batch; run verification once at the end of that batch.
