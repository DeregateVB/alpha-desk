# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 9 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
### Batch G: Deeper Industry Universes, Living Churn & Tiered Market Ticks
- **Expanded industry depth & sub-tags:** Scale the single shared Earth market toward 14–16 sectors with tiered market-cap bands (`micro` / `mid` / `mega`, ~35–65 tickers per sector), lightweight cross-sector `tags`, and optional `hqRegion` affinity without multiplying `AssignmentScope` enums.
- **Peer comparison, anti-paralysis & crowding:** Add intra-sector/tag relative ranking, bounded spillover when home sectors are quiet/rejected, a position-crowding damper (paired with `slippageMult` / `bookLimitMult`), and trait/memory clash gates for `Industry Specialists`.
- **Conserved company churn & short histories:** Add solvency-driven bankruptcies/delistings, mergers/buyouts (with ticker remap & arb settlement), spin-offs, and scheduled IPO backfills preserving `universeTargetCount`, plus a compact 2–4 line `history` ring buffer (`SAVE_VERSION` 9 compatible). Keep `accounts.firm` vs. company money isolated.
- **Tiered tick & watchlist math (Vercel-safe perf):** Enforce 3-tier cadence — **Hot** (open positions + active `sideLooks` / `THOUGHTS_AT_ONCE`), **Warm** (staggered ~60-name watchlist gated by `breadthMult` & `channelMult`), and **Cold** (decimated macro drift/churn pass) — reusing scratch buffers and keeping background-tab work minimal.
- **Corporate actions & catalysts:** Add `surpriseBps`/`catalystKind` (earnings surprises), float-reducing buybacks, `guidanceDelta` (guidance cuts), and `dealStatus` (`none` | `rumor` | `pending`) M&A flags.
- **Verification:** Run typecheck, build, balance/health/perf checks, and the full test suite once at the end of Batch G.
- **Status:** Built, first stage of the target sizes: 16 sectors with 299 stocks, 13 to 27 per sector. Where it stands is in `ai-context/development-state.md`.

## Backlog / Queue
### Batch H: Macro Regimes, Credit/Short Signals, IPOs & Mandates
- Add rate/credit cycles, bond-vs-equity rotation affecting Dividend and Options Traders, short-interest/crowding telemetry, IPO/allocation queues, and optional desk mandates/tournaments.

## Completed / History
### Batch F (PR #193, merged)
- Early/mid-game pacing, potential curves, balance/hook cleanup, and perf hygiene (`SAVE_VERSION` 9, 1,982 tests passed).
### Batch E (PR #192, merged)
- Added Batch E registries under `src/data/batchE/` plus `honours.ts`, Skill Tree/Items grouping & filters, and `breadthMult`/`channelMult`/dividend-taste wiring (`SAVE_VERSION` 9, 1,974 tests passed).
### Batch D (PR #191, merged)
- Added Dividend Traders, Options Traders, Industry Specialists, two new analysts, anti-paralysis spillover, gated `sideLooks` concurrency, and beyond-99 XP pacing (`SAVE_VERSION` 9, 1,969 tests passed).
### Batch C (PR #190, merged as `fd64f17`)
- Expanded to 12 offices, 28 forked gear items, Second Desk hybrid hiring, hiring pool refresh/pin/scout, and gated `sideLooks` hook (`SAVE_VERSION` 9).
### Batch B (PR #189, merged)
- Client program/analyst parity, `secondThoughts` dampening + anti-stall floor, `LOOK_AGAIN_DAYS` scaling, and HR recruit hold (`SAVE_VERSION` 9, 1,872 tests passed).
### Batch A (PR #188, merged)
- Read-only modifier-driven audit and telemetry; `SAVE_VERSION` 9 unchanged, 1,858 tests passed.

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- Model routing: prefer Sonnet-class execution for standard wiring, catalog/universe expansion, and UI updates; escalate to Opus-class reasoning only for complex cross-system debugging, migrations, or final review.
- One PR per batch; run verification once at the end of that batch.
