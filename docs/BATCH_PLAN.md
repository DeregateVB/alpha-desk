# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 10 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
None. Peter makes the next batch active here.

## Completed / History
### Batch L (merged 2027-01-01)
- Masters count past 99 in every choice of the staff, in temptation and in risk limits (`getWorkSkill`), nobody else changes (same fingerprint). Promotion gates checked and left as they are, seed-sensitive test made robust, era of a master shown on their card, screens checked at 390, 1180 and 2560 wide (`SAVE_VERSION` 10).
### Batch K (PR #198, merged)
- Consolidated day-1 starters into plain `Intern`s with gated archetype promotions (`src/data/promotions.ts`, `src/engine/promotions.ts`, `promoteStaff`, `getPromotions`, `getSkillCeiling`, `MOST_WORK_SKILL`, `RETIRED_ARCHETYPES`, `promotions` switch), mapped `Day Trading Intern` to `Day Trader` on load, wired >99 clue/news/company checks, and added mastery-rank/era cues on cards.
### Batch J (PR #197, merged)
- 29 new stocks, rival tight-credit restraint (no rival puts), `HORIZON_ERAS` hooks, and resumable checkpointed balance runs (`SAVE_VERSION` 10, 2,374 tests passed).
### Batch I (PR #196, merged)
- Borrow-costed put accrual & squeeze hooks, analyst early read on deals/outlooks, desk charters, item/title before-and-after previews (`SAVE_VERSION` 10, 2,291 tests passed).
### Batch H (PR #195, merged as `6e44a14`)
- Continuous post-99 staff levels (up to 300) and stats, `creditRegime`, `borrowBps`/`crowdingIndex`, `MOST_THOUGHTS` 3->4 at level 200, `SAVE_VERSION` 10 (2,281 tests passed).

## Rules
- English only across UI, code, docs, logs, and prompts.
- Full-file replacement of `docs/BATCH_PLAN.md` per update.
- Keep `accounts.firm` vs. company money isolated.
- Model routing: Sonnet for catalogs, wiring, UI parity, and routine tests; escalate to Opus for architecture trade-offs, save/migration invariants, or final PR review.
- One PR per batch; justify any long soak outside normal PR verification.
