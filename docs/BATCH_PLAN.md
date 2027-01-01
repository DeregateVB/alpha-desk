# Alpha Desk Batch Plan

Rule: English only across UI, code, docs, logs, and prompts. Respect `CLAUDE.md` (including trading-firm vs. company money isolation) and `SAVE_VERSION` 10 compatibility unless a migration is strictly required. One PR per batch. Verify once at the end of the active batch. Standing shorthand: treat user references to skills, XP, personality traits, perks, and items as an interconnected bundle for long-term (hundreds-of-hours) idle progression.

## Active Batch
### Batch M: Early-Game Pacing, Tap Previews, Promotion/Officer ROI & Visual Audit
- Tune early-game pacing before promotion so day-1 `Intern` desks feel responsive without distorting mid/late-game progression or `accounts.firm` isolation.
- Run a short, targeted (non-blocking) check measuring multi-hour ROI for master officers/chiefs (`getWorkSkill` in `src/engine/staffMember.ts`, `src/data/skillCurves.ts`) and verifying `src/data/promotions.ts` gate / +25% wage thresholds (no multi-hour cloud soak inside the PR gate).
- Verify tap-triggered before/after previews on `StaffCard.tsx` (since phones have no hover) and keep **Smartphone**, **Surface**, and **27-inch Monitor** layouts clean.
- Audit the remaining uninspected UI surfaces (level/skill badges, `crowding` and `borrowCost` on company pages, charter results, rival tier/mood, factory `KeyPerson` item previews, and dividends on report cards) and log any real-device checks still pending.
- Confirm remaining `99` stops are documented as intentional non-choice limits (e.g., applicant counts) or company/factory `KeyPerson` roles, keeping `accounts.firm` isolated from company money and `SAVE_VERSION` 10 intact.
- Verification: run targeted tests, typecheck, and build once at the end (no unrequested full-suite marathons).

## Completed / History
### Batch L (PR #199, merged)
- Lifted remaining `99` caps on HR, office manager, risk officer, team chiefs, temptation, and risk limits using continuous post-99 steps (`getWorkSkill` in `src/engine/staffMember.ts`, `src/data/skillCurves.ts`, `riskOffice.ts`, `desk/trader.ts`, `teamStage.ts`, `StaffCard.tsx`, `tests/batchL.test.ts`); below 99 unchanged. Text era/next-unlock cues added for phone/Surface/monitor views; 2,384 tests passed (one-off merge-gate full run).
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
