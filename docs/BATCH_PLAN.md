# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 10 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch.

## Active Batch
### Batch N: ROI Verification, Device/Preview Closure & Docs Sync
- Run opt-in, checkpointed ROI checks for master officers, team chiefs, and promotion gates (beyond 4x 1h games); keep out of blocking PR gates.
- Verify factory earned-item previews and record remaining real-device testing gaps without inventing coverage.
- Wire/document only scoped registry/hook gaps (e.g., `sees` / `BONUS_INFO` notes) plus at most one small attribution/mandate readout.
- Sync `docs/BATCH_PLAN.md`, `docs/EFFECT_REGISTRY.md`, `docs/SCHEMA_SNAPSHOT.md`, and `ai-context/development-state.md` in one PR.

## Backlog / Queue
### Batch O (Research Expansion — Wave 1)
- Evaluate and scope cyclical/opt-in challenge modifiers (no core resets), R&D/data-feed tiers, and private-equity/IPO allocation depth.
### Batch P (Research Expansion — Wave 2, Deferred)
- Scope broader asset classes (bonds/rates, commodities/forex, crypto) and long-horizon wealth sinks (preserving off-Earth/intergalactic as late-game only).

## Completed / History
### Batch M (PR #200, merged)
- Faster intern first-buy pacing, `StaffCard` tap-triggered "What changes" previews, initial 1h ROI/screen notes (2,387 tests passed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Keep `accounts.firm` isolated from company/factory money; keep `KeyPerson` separate from `StaffMember`.
- Model routing: Sonnet for UI/wiring/docs/routine tests; escalate to Opus only for save/migration, ledger isolation, or architecture trade-offs.
