# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including `accounts.firm` vs. company/factory money isolation and `KeyPerson` vs. `StaffMember` separation). One continuous world—no resets, challenge modes, or opt-in modifiers. Backward save compatibility is NOT required for Batch O (clean schema changes and `SAVE_VERSION` bumps are allowed). One PR per batch. Verify once at the end of the active batch.

## Active Batch
### Batch O: Promotion Balance Fixes, Commodities Side Market & Staff-Automated House Rules
Follow `batch_o_spec.md` plus these Batch N carryover fixes in one PR:
- Fix Day Trader and Quant promotion balance so they outperform staying an intern on the $30k solo baseline (without breaking Sector Specialist / master-chief headroom or firm/company isolation).
- Commodities side market (starting with energy/oil, metals, and agriculture) coupled to macro/credit regimes, company/factory input costs via explicit isolated settlements, and trade/margin attribution.
- Staff-automated house rules (rule selection, evaluation, and tuning tied to the best-fitting staff role and scaled by level/stats, with player locks, cooldowns, and anti-thrashing guardrails).
- Clean save/schema design allowed (no `SAVE_VERSION` 10 compatibility shims required).
- Record real-device testing as still pending (phone item-text squash fixed in PR #201) and leave the merge tool unchanged.
- Sync `docs/BATCH_PLAN.md`, `docs/EFFECT_REGISTRY.md`, `docs/SCHEMA_SNAPSHOT.md`, and `ai-context/development-state.md`.

## Backlog / Queue
### Batch P: Subtypes, Automation Meta-Tuning & Content Expansion
- Trader/analyst commodity subtypes/scopes, expanded automation rule-routing hooks for `systemsEngineer` and `deskLeader`, and commodity-aware traits/items respecting rarity caps.

## Completed / History
### Batch N (PR #201, merged)
- ROI checks (Day Trader -$1,400, Quant -$2,600, Sector Specialist +$2,500 vs. intern on $30k; master chief clearly up, master officers slightly up), phone item-text squash fix, real-device gap logged, merge tool unchanged (2,391 tests passed).
### Batch M (PR #200, merged)
- Faster intern first-buy pacing, `StaffCard` tap-triggered "What changes" previews, initial 1h ROI/screen notes (2,387 tests passed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Keep `accounts.firm` isolated from company/factory money; keep `KeyPerson` separate from `StaffMember`.
