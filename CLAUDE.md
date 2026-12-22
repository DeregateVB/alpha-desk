# Alpha Desk

A stock market and fund management idle game. Vite, React, TypeScript (strict), Tailwind CSS v4. No backend.

```
npm run dev        # play locally
npx tsc --noEmit   # type check
npm run build      # type check + production build
```

Both checks must pass before every commit.

## Architectural laws

1. **No game math, timers or business logic in React components.** The UI reads snapshots with `useGame()`, takes derived values from `src/engine/selectors.ts`, and changes the game with `gameStore.dispatch((s) => someAction(s, ...))`. View-only state, such as the open tab, may stay in React.
2. **Content is data.** Assets, staff, offices, equipment and sprites are typed arrays in `src/data/`. Tuning numbers live in `src/data/config.ts`. New content is appended, not coded.
3. **One modifier pipeline.** Every global bonus goes through `getModifiers(state)`. Never check for an owned upgrade inside a tick stage.
4. **One tick pipeline.** Anything that happens over time is a stage in `src/engine/tick.ts`. No other timers may change the game.
5. **Changes by the player are actions.** They live in `src/engine/actions.ts`, validate their input, and return `{ ok, state }` or `{ ok, error }`.
6. **Saves are versioned.** Old saves must always load.

Engine functions are pure: they return a new state and never mutate the one they get. `src/engine/` never imports from React or `src/components/`. `GameState` is plain JSON (no `Map`, `Date`, class or function). Use the seeded generator in `src/engine/rng.ts` inside ticks, never `Math.random()`.

## Map

| Path | Purpose |
|---|---|
| `src/types/` | Types only |
| `src/data/` | Registries and tuning constants |
| `src/engine/tick.ts` | Runs the stages in order |
| `src/engine/market.ts`, `dividends.ts`, `staff.ts`, `upkeep.ts` | Working stages |
| `src/engine/desk.ts` | Daily trading by staff, called by `processStaff` |
| `src/engine/staffMember.ts` | Facts about one person, shared by stages, actions and UI |
| `src/engine/office.ts` | Facts about the office and gear: seats, slots, levels, resale |
| `src/engine/automation.ts` | Stubbed stage |
| `src/engine/modifiers.ts` | Combines all bonuses |
| `src/engine/actions.ts`, `trading.ts` | Player actions, trade pricing |
| `src/engine/state.ts`, `save.ts` | New game, persistence |
| `src/engine/store.ts` | Live state, game loop, autosave, snapshots |
| `src/engine/selectors.ts` | Derived values for the UI |
| `src/components/` | UI. `Sprite.tsx` is the only way to show a game image |

## Tick pipeline

`runTick(state, dt)` computes the modifiers once, then runs:

1. `updateMarket`: stock prices, then ETF prices from their constituents
2. `processDividends`: builds up dividends, then pays cash or reinvests (DRIP)
3. `processStaff`: XP, levels, burnout and morale, then one desk trade per trader per market day
4. `runAutomation`: stub
5. `processUpkeep`: takes salaries, rent and gear upkeep from built-up dividends, then cash, then `upkeep.unpaid`

- Each stage is `(state, dt, mods) => GameState`.
- `dt` is always `TICK_DT` (1/20 s). Game speed runs more ticks and never changes `dt`.
- The UI gets snapshots at 10 FPS, whatever the tick rate.
- One market day is 20 ticks, and one market year is 252 days (252 s at 1x). Rates named `...Annual` use market years.
- Prices always pass through `clampPrice`, which removes `NaN` and `Infinity` and applies the floor and ceiling.
- The loop catches up after a throttled background tab, up to 120 s. There is no offline progress yet.

## Modifier pipeline

`getModifiers(state)` starts at `BASE_MODIFIERS` and applies every entry in `MODIFIER_SOURCES`. `...Mult` keys multiply. Keys in `OFFSET_KEYS` add. To connect a system, add a source. The UI shows each source on its own with `getSourceModifiers`.

```ts
const equipmentModifiers: ModifierSource = (state) =>
  getInstalledLevels(state).map((level) => level.modifiers)

const MODIFIER_SOURCES = {
  staff: staffModifiers,
  office: officeModifiers,
  equipment: equipmentModifiers,
} satisfies Record<string, ModifierSource>
```

To add a new kind of bonus, add the key to `GameModifiers` and `BASE_MODIFIERS`, then use it in the stage it affects and list it in `BONUS_INFO` in `selectors.ts`. An additive key also goes in `OFFSET_KEYS`.

`macroLeadTimeTicks` and `automationTickSpeedMult` are computed but nothing uses them until macro events and automation exist. When they do, clear `dormant` in `BONUS_INFO`.

## Staff

- Traders work the shares the player holds. Each trades a slice of their book out and back once per market day. Holdings do not change, and the result goes to cash.
- No value is worked by two traders, and each asset uses only its best analyst. Narrow assignments choose first. A trader's book is capped by `bookLimit` times level.
- An analyst's alpha is the extra edge they give the traders who cover the same assets.
- At full burnout a person rests by force and returns alone. `resting` is the player's own switch.
- Salaries take accrued dividends before DRIP does. Unpaid costs are a debt that lowers morale, and are settled first.
- The office's `staffSlots` caps hiring. A team can be larger than that only in a save from before offices. Nobody is fired, but hiring waits for room.

## Office and equipment

- `upgradeOffice` moves up one tier at a time. There is no way back down.
- `state.office` holds the tier, the owned items with their levels, and the installed ids. Slot usage is derived by `getSlotUsage` and never saved.
- `buyEquipment` buys an item, or the next level of an owned one. Each level in the data states its full effect, not the change from the level before.
- Gear in storage gives no bonus, costs no upkeep and takes no slot.
- `getUpkeepBreakdown` is the only place that adds up running costs. The HUD's overhead coverage uses it too.

## How to add things

**Asset.** Append to `ASSETS` in `src/data/assets.ts` and add its sprite. For an ETF: set `kind: 'etf'`, `volatility: 0`, and `constituents` with weights that sum to 1 and refer to stocks only, not other ETFs. `dividendYieldAnnual` is before the expense ratio. Existing saves pick the asset up on load. Never rename or delete a shipped id, because players would lose that holding.

**Staff.** Append people to `TRADER_CANDIDATES` or `ANALYST_CANDIDATES` and job types to the archetype arrays beside them. Skill bonuses are in `SKILL_BUFFS` and scope weights beside it, in `src/data/staff.ts`. Never rename or delete a shipped id. For a new role, extend `StaffRole` and the `StaffMember` union, and add a group in `StaffTab`.

**Office or equipment.** Append to `OFFICE_TIERS` (cheapest first) or `EQUIPMENT` with its `modifiers`, and add its sprite. Never rename or delete a shipped id. Do not give an item only dormant bonuses, because buying it would do nothing.

**Automation rule.** Add rules to `state.automationRules` through an action. `runAutomation` evaluates them by ascending `priority` and must trade through `buyAsset` and `sellAsset`. For a new condition, extend `AutomationRule['condition']`.

**Sprite.** Append to `SPRITES` in `src/data/sprites.ts`, put the file in `public/sprites/`, and render `<Sprite id="..." state="active" size={48} />`. A missing file shows a badge. Sizes are in `public/sprites/README.md`.

**State slice.** Add it to `GameState` and give it a default in `createInitialState` or keep it optional. Old saves then need no version bump. Validate it in `hydrate` in `save.ts`.

**Changed save shape.** When existing data is renamed or restructured, raise `SAVE_VERSION` by 1 and add the step to `MIGRATIONS`, keyed by the old version. Never edit a migration that has shipped. An unreadable save is copied to `alpha-desk:save-backup` before a new game starts.

## Git

- Work on a short-lived branch: `feat/...`, `fix/...` or `chore/...`. Keep `main` playable.
- Use Conventional Commits, such as `feat: add trader hiring`. One logical change per commit, and explain why in the body when it is not obvious.
- Run both checks before committing, and review `git diff --staged`.
- Keep balance changes apart from engine changes.
- Never commit `node_modules`, `dist`, `.env` or secrets. Commit `package-lock.json`.
- Never force-push `main`.
