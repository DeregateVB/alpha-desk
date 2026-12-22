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
| `src/engine/market.ts`, `dividends.ts` | Working stages |
| `src/engine/staff.ts`, `automation.ts`, `upkeep.ts` | Stubbed stages |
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
3. `processStaff`: stub
4. `runAutomation`: stub
5. `processUpkeep`: stub

- Each stage is `(state, dt, mods) => GameState`.
- `dt` is always `TICK_DT` (1/20 s). Game speed runs more ticks and never changes `dt`.
- The UI gets snapshots at 10 FPS, whatever the tick rate.
- One market day is 20 ticks, and one market year is 252 days (252 s at 1x). Rates named `...Annual` use market years.
- Prices always pass through `clampPrice`, which removes `NaN` and `Infinity` and applies the floor and ceiling.
- The loop catches up after a throttled background tab, up to 120 s. There is no offline progress yet.

## Modifier pipeline

`getModifiers(state)` starts at `BASE_MODIFIERS` and applies every entry in `MODIFIER_SOURCES`. `...Mult` keys multiply. Keys in `OFFSET_KEYS` add. To connect a system, add a source:

```ts
const officeModifiers: ModifierSource = (state) => {
  const tier = OFFICE_TIERS.find((t) => t.id === state.office?.tierId)
  return tier?.modifiers ? [tier.modifiers] : []
}
const MODIFIER_SOURCES: readonly ModifierSource[] = [officeModifiers]
```

To add a new kind of bonus, add the key to `GameModifiers` and `BASE_MODIFIERS`, then use it in the stage it affects. An additive key also goes in `OFFSET_KEYS`.

## How to add things

**Asset.** Append to `ASSETS` in `src/data/assets.ts` and add its sprite. For an ETF: set `kind: 'etf'`, `volatility: 0`, and `constituents` with weights that sum to 1 and refer to stocks only, not other ETFs. `dividendYieldAnnual` is before the expense ratio. Existing saves pick the asset up on load. Never rename or delete a shipped id, because players would lose that holding.

**Staff role.** Append people to `STAFF_ARCHETYPES`. For a new role, extend `StaffRole` and add a group in `StaffTab`. Behaviour goes in `processStaff`, hiring in a new action, salaries in `getUpkeepPerMinute`, bonuses in a modifier source.

**Office or equipment.** Append to `OFFICE_TIERS` or `EQUIPMENT` with its `modifiers`. The first time, also add the buy action, the modifier source, and the rent or upkeep.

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
