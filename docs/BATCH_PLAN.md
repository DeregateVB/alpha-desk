# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including `accounts.firm` vs. company/factory money isolation and `KeyPerson` vs. `StaffMember` separation). One continuous world—no resets, challenge modes, or opt-in modifiers. Keep the merge tool unchanged and long soak/ROI runs opt-in. One PR per batch. Verify once at the end of the active batch.

## Active Batch
### Batch P: Staff-Rule ROI, Extra House Rules, Commodity Content & Report Dividends
- Tune staff-automated house rules so stakes/fit matter and master engineers clearly outperform beginners while preserving player locks, vetoes, and fixed numbers on taken-over rules.
- Expand house-rule presets/templates (partial profit-taking / gains-taker, stale-loser review, oil/input-shock spike hedge, dividend/coverage sweep) reusing existing engine evaluation, cooldowns, and attribution.
- Add rules for extra teams (via desk leaders/chiefs), a "main team only" toggle, raw-material perks/items, and delivery contracts.
- Include `Dividends earned so far` (with consistent fee/yield accounting) in staff "worth it" / post-salary return readouts alongside separate trade P&L diagnostics.
- Keep trader-type checks unedited for now (Day Trader news-dependence fix deferred to avoid regressing the PR #202 promotion lift) and log real-device testing as still pending.
- Sync `docs/BATCH_PLAN.md`, `docs/EFFECT_REGISTRY.md`, `docs/SCHEMA_SNAPSHOT.md`, and `ai-context/development-state.md`.

## Backlog / Queue
### Batch Q: Officer/Chief Sample Expansion & Real-Device Parity
- Re-measure master officers and team chiefs beyond the small 8- and 12-game baselines from Batch N.
- Verify remaining real-device checks (phone, Surface, monitor) and earned-item previews on factory/company cards.

## Completed / History
### Batch O (PR #202, merged as `ae2fe8d`)
- Day Trader (+$893) and Quant (+$861) promotions fixed (40 games each), raw materials (oil, metals, crops + funds + factory settlements), staff-run rules (`ruleSteward`), `SAVE_VERSION` 11 (v10 loads), 2,410 tests passed.
### Batch N (PR #201, merged)
- ROI checks, phone item-text squash fix, real-device gap logged, merge tool unchanged (2,391 tests passed).
### Batch M (PR #200, merged)
- Faster intern first-buy pacing, `StaffCard` tap-triggered "What changes" previews, initial 1h ROI/screen notes (2,387 tests passed).

## Rules
- Keep `accounts.firm` isolated from company/factory money; keep `KeyPerson` separate from `StaffMember`.
- Select the model at thread start (Opus for save/schema/ledger-isolation, cross-system coupling, balance fixes, and final PR review; Sonnet only for narrow UI/doc/test follow-ups).
- Run targeted checks by default; keep long soak/full-suite runs opt-in outside PR gates and verify once at the end of the batch.
