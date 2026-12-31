# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 9 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression while keeping new item/perk/skill-line authoring scoped to the batch rules.

## Active Batch
### Batch D: Archetypes, Options/Dividend Tracks, Simultaneous Thoughts & Beyond-99 Growth
- Trader & analyst archetypes: expand beyond baseline macro/quant/day/normal roles with distinct base cadences, scope biases (single stock vs. sector vs. portfolio), and real weaknesses (asymmetric balance, not parity).
- Options foundation: add a scoped calls/puts calculation and settlement layer (pricing/vol inputs, deposit caps, counterparty/seller accounting, and firm risk limits) plus a dividend-focused trader archetype.
- Anti-paralysis & look breadth: prevent single-industry stock scarcity from causing zero-trade stalls via bounded spillover/fallback rules while preserving wide skill/breadth gaps between weak and veteran traders (accounting for XP, skills, traits, perks, and items in scaling hooks).
- Simultaneous thoughts: enable and measure capped concurrent evaluation channels (`sideLooks` / `THOUGHTS_AT_ONCE`) scaling with level/skill/progression without raising global tick speed or order-size caps.
- Progression beyond 99: smooth pre-99 XP pacing for multi-hundred-hour second-monitor play, remove "100% no bad trades" certainty, add post-99 growth hooks + level-scaled look breadth, and keep new skill lines, perks, personalities, and item reworks out of scope.
- Registry & carryover hygiene: document/wire only verified effect keys (no silent no-ops); defer chief-swap UI and new sprites unless needed.
- Verification: run typecheck, build, targeted save/scenario/balance checks (including `sideLooks` ROI and idle/stall rates), and the test suite once at the end of Batch D.

## Completed / History
### Batch C (PR #190, merged as `fd64f17`)
- Expanded to 12 offices (`OFFICE_CHOICES`, `OFFICES`, same-price half-price move-back) and 28 gear pieces (22 new forked items across 5 themes + `GEAR_THEMES`, `clumsyMult` wired).
- Second Desk hybrid hiring/routing (`hireToTeam`, `setTeamHiring`, `reassignChief`, cash/seat caps, `giveMoney` boundary), hiring pool refresh/pin/scout (`hiringPool.ts`, `HiringBoard.tsx`), and gated `sideLooks` concurrency hook (`SAVE_VERSION` 9 unchanged, 1,951 tests passed).

### Batch B (PR #189, merged)
- Client program/analyst support parity (`clientSupport`), repeat-rejection dampening and `LOOK_AGAIN_DAYS` floor / anti-stall fallback (`turnedDown`), and HR recruit-hold action (`recruitHold`); 1,872 tests passed, `SAVE_VERSION` 9 unchanged.

### Batch A (PR #188)
- Read-only modifier-driven audit and telemetry (`batch-a-findings.md`, `desk/passes.ts`, `balance/audit.ts`, `passes.test.ts`); no hard fixes, `SAVE_VERSION` 9 unchanged, 1,858 tests passed.

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- One PR per batch; run verification once at the end of that batch.
