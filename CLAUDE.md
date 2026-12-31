# Alpha Desk

A stock market and fund management idle game. Vite, React, TypeScript (strict), Tailwind CSS v4. No backend. Peter owns it and is not a developer, so explain in plain words.

```
npm run dev        # play locally. Add ?dev to the address for 2x and 5x speed and the switches
npm run check      # types and quick tests, 3 minutes, while you work
npm run ready      # before a merge: newest main, build, all tests that matter, up to 13 minutes
npm run land -- --title "feat: ..." --body <file>   # pull request, check, merge, online
npm run fingerprint # 15 s. Same letters before and after = the game plays exactly the same
npm run balance    # play many games without the screen and report on the balance
```

## Work with few steps

Peter has a small plan. Every command sends the whole conversation again, which is about 90,000 tokens before any work and more with each step. So the number of steps costs most, then what gets read, then what gets written.

- Put everything that belongs together into one command: all reads of a part, or edits, `npm run check` and the commit.
- Wait inside one command that ends by itself. Never look at a running command again and again.
- Print only what you need (`grep -n`, `sed -n`, `tail`). Do not read again what you just wrote.
- Balance: test finished features together with `--together`, not one by one. Ask everything about a change in one run. See `docs/tools.md`.
- Start a test from a firm after 5, 15, 50, 100 or 200 hours (`createAt(50)`, `--at 50`) instead of making one up, and run `npm run balance -- --health` once before merging a change of the market, the desk or people.
- Take one picture per changed screen, and look at it once.
- One feature per thread. The next one starts in a new thread, because an old one costs several times as much per step.
- This file says how work goes here. Load skills for brainstorming, planning, test-driven work or reviews only if Peter asks for one.

## Work without reading everything

This file is all that every session has to know. The rest is in `docs/`, one file per part of the game. Before you change a part, read its file, or only the `## ` section that you need. Nobody needs all of them.

| Read | Before you work on |
|---|---|
| [engine](docs/engine.md) | The tick, a new stage, shared bonuses and how they stack, switches, speed |
| [time-and-prices](docs/time-and-prices.md) | Anything that takes time, shows a rate or costs money, and the time that the player is not there |
| [screens](docs/screens.md) | Tabs, layout, the overview, the briefing, hints and the wiki |
| [money](docs/money.md) | Accounts, budgets, savings, loans |
| [market](docs/market.md) | Prices, stocks and funds, events, news, hidden gems |
| [companies](docs/companies.md) | The model of every company: growth, quality, research, brands |
| [factory](docs/factory.md) | The player's own company: plants, teams, lines, building, shipping |
| [garage](docs/garage.md) | The start of the company, and the road for beginners |
| [subsidiaries](docs/subsidiaries.md) | Takeovers, CEOs, contracts, mines |
| [people](docs/people.md) | Staff types, levels, courses, recruits, wishes, who helped whom |
| [perks](docs/perks.md) | Skill trees, born perks, items, abilities, the page with stats |
| [decisions](docs/decisions.md) | How skill becomes a choice, and how people think |
| [desk](docs/desk.md) | Traders, what they work on, posts in the office, seats, gear, house rules |
| [options](docs/options.md) | Calls and puts: price, seller, limits |
| [firm-path](docs/firm-path.md) | Stages of the trading firm, clients, the hedge fund |
| [tools](docs/tools.md) | Balance scenarios, changelog, map, desktop app |
| [batch plan](docs/BATCH_PLAN.md) | A batch from Peter's plan. Where it stands is in `ai-context/development-state.md` |
| [effects](docs/EFFECT_REGISTRY.md) | A perk, item or bonus: every key, who reads it, caps, gaps |
| [schema](docs/SCHEMA_SNAPSHOT.md) | The fields of people, perks, items, offices and saves |

Two more are for searching and not for reading. Each entry is one line or one paragraph:

```
grep -i "scout" docs/files.md                    # which file does what
grep -i "^\*\*.*item" docs/how-to-add.md         # how to add a stock, item, perk, event, role, tab, state slice ...
grep -rn "wordOfMouth\|WORD_OF_MOUTH" docs src   # why a number or rule is as it is
```

- One file per part of the game, also inside `src/types/`, `src/engine/actions/`, `save/`, `views/` and `desk/`. `game.ts`, `actions.ts`, `selectors.ts` and `desk.ts` pass everything on, so import from those. A file that grows past about 500 lines gets split the same way. Lists of data may be longer.
- Look for a function or type with `grep -n`, then read only those lines. Files above about 500 lines are never read whole.
- After a change, bring the file in `docs/` up to date: how to use it, why it is so, how to remove it, and what is not built yet. Leave out what the code says itself. Something new gets a line in `docs/files.md`.
- This file stays below 12,000 characters, and a test checks it. Only what every session needs goes here.

## First goal: easy to add, easy to remove

No mechanic is ever finished in one go. Before anything else, build it so that a later addition or removal is a small job.

- Give each kind of thing one registry or one list of sources, and let everything else read that list. Nothing outside should name a single entry.
- Keep steps apart that may change on their own, such as what is true, what is possible, what is chosen and how it is carried out.
- A system owns its state slice. Take the slice away, and the rest still has to make sense.
- Unknown ids in a save are dropped or shown as they are. They never break a load.
- Leave out what nobody needs yet, but say in its file in `docs/` where it would go.

## Second goal: a game for months

Peter's rule: this is a long-term idle game, like NGU Idle, Trimps or Evolve Idle, that people can play for months. Keep that in mind for every feature and every balance decision.

- A new system should still give the player something to reach long after the first hours. Say where its next steps would go.
- Prefer a next goal that is always in sight to a number that only gets larger, and a new decision to a longer wait.
- Nothing may run out for good or reach a limit without something that follows it.
- The player never sees an in-game calendar. See "Real time".
- How the long-term progression works is still being planned. Until then, do not stretch numbers only to make things last longer.

## Architectural laws

1. **No game math, timers or business logic in React components.** The UI reads snapshots with `useGame()`, takes derived values from `src/engine/selectors.ts`, and changes the game with `gameStore.dispatch((s) => someAction(s, ...))`. View-only state, such as the open tab, may stay in React.
2. **Content is data.** Assets, staff, offices, equipment and sprites are typed arrays in `src/data/`. Tuning numbers live in `src/data/config.ts`. New content is appended, not coded.
3. **One modifier pipeline.** Every global bonus goes through `getModifiers(state)`. Never check for an owned upgrade inside a tick stage.
4. **One tick pipeline.** Anything that happens over time is a stage in `src/engine/tick.ts`. No other timers may change the game.
5. **Changes by the player are actions.** They live in `src/engine/actions/`, validate their input, and return `{ ok, state }` or `{ ok, error }`.
6. **Saves are versioned.** Old saves must always load.
7. **Money stays in its account.** A stage or action names the account it works on. The only cash that goes from one to another is the hedge fund's fees, by `payFees`, what clients pay, by `finishJob`, and the money of extra teams, by `giveMoney`. Prefer these helpers. A transfer that none of them fits may be a new action, if `docs/money.md` says why; the firm and the company still share no money. In AFK mode the fund stands still, so `fromFund` brings the firm its usual fees instead.
8. **Staff decide through `decision.ts`.** A person's choice is made by `decide`, then carried out with a normal action.

Engine functions are pure: they return a new state and never mutate the one they get. `src/engine/` never imports from React or `src/components/`. `GameState` is plain JSON (no `Map`, `Date`, class or function). Use the seeded generator in `src/engine/rng.ts` inside ticks, never `Math.random()`.

## Peter's rules for everything

- **Always better by hand.** The game runs well alone, and tuning it well is clearly better. No chores: whatever the player does needs a reason and an effect that they can feel.
- **No rails.** No scripted story, no missions. Stories come from systems that work on each other.
- **People have minds of their own.** The player supervises and nudges, but never controls. Everyone who decides uses `decide` (see `docs/decisions.md`).
- **Skill changes how likely something is**, and never switches it on or off. People never age and are never lost through time.
- **Nobody important is the same in two games.** People are made up from `state.seed`.
- **No cheating.** Nothing that trades, advises or sets a price may ask who owns a company. The trading firm and the company share no money, and each is a complete game alone.
- **Real causes.** A price falls for a calculated reason, and the player can see what happened, why and through whom. Never make up an effect to have something to show.
- **Real time.** No "per year", "quarter" or "tomorrow" on a screen: use `realTime.ts`. Whatever takes time picks a step of `PACE`, and whatever is saved for costs a `goalPrice`. See `docs/time-and-prices.md`.
- **It runs next to other work**, 6 to 8 hours a day. A break never ruins anybody, and no answer is always a safe answer.
- **Everything explains itself**: a hint and a wiki topic for each feature, in the same pull request. See `docs/screens.md`.
- **Everything can be switched off** in `FEATURES`. See `docs/engine.md`.

## Git

- Work on a short-lived branch: `feat/...`, `fix/...` or `chore/...`. Keep `main` playable.
- Use Conventional Commits, such as `feat: add trader hiring`. One logical change per commit, and explain why in the body when it is not obvious.
- Before a commit, run `npm run check` and review what is staged.
- For a change that must not change the game, `npm run fingerprint` comes first.
- Add a file to the changelog if the player will notice the change.
- Bring `map/points/` up to date: what is new, what is finished and what is gone.
- An internal batch that only diagnoses updates just the docs it touches. Map, changelog and readme polish can wait; note it in `ai-context/development-state.md`.
- To merge, commit everything, run `npm run ready`, then `npm run land`. They print what to do if something is in the way, such as a `main` that moved or a deployment that failed. If production is broken, fix that before anything else.
- Check the balance of whatever changes numbers.
- Keep balance changes apart from engine changes. A bugfix may bring the smallest tuning that it needs to be verified; name it in the pull request.
- Never commit `node_modules`, `dist`, `.env` or secrets. Commit `package-lock.json`.
- Never force-push `main`.
