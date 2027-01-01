# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including `accounts.firm` vs. company/factory money isolation and `KeyPerson` vs. `StaffMember` separation). One continuous world—no resets, challenge modes, or opt-in modifiers. Keep the merge tool unchanged and long soak/ROI runs opt-in. One PR per batch. Verify once at the end of the active batch.

## Active Batch
None. Batch Q is next in the queue.

## Backlog / Queue
### Batch Q: Officer/Chief Sample Expansion & Real-Device Parity
- Re-measure master officers and team chiefs beyond the small 8- and 12-game baselines from Batch N.
- Verify remaining real-device checks (phone, Surface, monitor) and earned-item previews on factory/company cards.

## Completed / History
### Batch P (the pull request that brings this line)
- House rules of staff by stakes and fit (orders of masters 89% good, of beginners 54%, 24 games; no proven difference in the gain of the firm), four sets of rules, rules in extra teams with "Main team only", delivery contracts, traits, items and skill lines for raw materials and house rules, dividends in "worth their wage". `SAVE_VERSION` stays 11. Trader-type checks and merge tool unchanged. Real devices still not checked.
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
