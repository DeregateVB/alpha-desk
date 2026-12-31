# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 9 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
Batch E is active. Batch D is completed (PR #191).
### Batch E: Rarity & Variance Expansion (Items, Traits, Skill Lines/Books, Title Perks & UI)
- Import and wire the four attached Batch E catalogs against `EFFECT_REGISTRY.md` and `SCHEMA_SNAPSHOT.md`:
  - `batch_e_personal_items.md` (270 personal items — 30 per `StaffRole`, expanded `mostChange` caps).
  - `batch_e_personality_traits.md` (270 personality trait slots — 30 per role, mixed role-unique & shared/all-role traits, `theme` collision guard).
  - `batch_e_skill_lines_and_books.md` (60 skill lines + 40 skill books).
  - `batch_e_earned_title_perks.md` (50 earned/secret title perks).
- Design rule: pure upsides by default; thematic trade-offs only where specified (no filler penalties).
- Wire minimal required hooks (`[NEW_HOOK]` / `[NEW_KEY]`) and claim Batch D's unwired hooks where appropriate (`breadthMult`, `channelMult`, dividend taste on perks/items) while keeping `SAVE_VERSION` 9 compatibility unless a migration is strictly required.
- Update Skill Tree and Personal Items views for large-catalog readability (grouping/filters, compact equipped slots, stable preview/expandable rows).
- Verification: run typecheck, build, save/balance checks, and the test suite once at the end of Batch E.

## Completed / History
### Batch D (PR #191, merged)
- Added Dividend Traders, Options Traders (calls/puts foundation), Industry Specialists, two new analysts, anti-paralysis spillover, gated `sideLooks` concurrency, and beyond-99 XP pacing (`SAVE_VERSION` 9, 1,969 tests passed).
### Batch C (PR #190, merged as `fd64f17`)
- Expanded to 12 offices, 28 forked gear items, Second Desk hybrid hiring, hiring pool refresh/pin/scout, and gated `sideLooks` hook (`SAVE_VERSION` 9, 1,951 tests passed).
### Batch B (PR #189, merged)
- Client program/analyst parity, `secondThoughts` dampening + anti-stall floor, `LOOK_AGAIN_DAYS` scaling, and HR recruit hold (`SAVE_VERSION` 9, 1,872 tests passed).
### Batch A (PR #188, merged)
- Read-only modifier-driven audit and telemetry (`SAVE_VERSION` 9, 1,858 tests passed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- Model routing: prefer Sonnet-class execution for standard wiring, catalog imports, and UI updates; escalate to Opus-class reasoning only for complex cross-system debugging, migrations, or final review.
- One PR per batch; run verification once at the end of that batch.
