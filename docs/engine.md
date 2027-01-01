# The engine

The tick, the bonuses that everything shares, switches and speed.

## Tick pipeline

`runTick(state, dt)` computes the modifiers once, then runs:

1. `updateMacro`: starts the next market regime when the current one is over
1. `processEvents`: ends and starts events that are due, and draws new ones once per market day
1. `runEventChoices`: decisions of the player end with their event, and a new question may open, once per market day
1. `followNews`: analysts hear of news and rumours, and old tips turn out true or false, once per market day
1. `updateProductMarkets`: how many buyers there are for goods with a market of their own, once per market day
1. `updateCommodities`: shocks of raw materials start and end, once per market day
1. `updateGoods`: prices of goods, once per market day
1. `growCompanies`: companies win and lose customers, and boards pick leaders, once per market day
1. `planResearch`: companies decide how much research they want, every few weeks
1. `runDepartments`: officers of companies decide, once per market day
1. `updateQuality`: what every line makes and who wants it, once per market day
1. `updateBrands`: levels move toward what companies deserve, and leaders decide about marketing, once per market day
1. `runMaterials`: permits for mines arrive, contracts end and new ones get signed, and mines get emptier, once per market day
1. `runSubsidiaries`: CEOs run their companies, and owners hear what they earn, once per market day
1. `runGroupVisits`: heads of subsidiaries help other companies of the group, once per market day
1. `runFactories`: customers come, permits arrive, lines get finished, and companies with an account are paid their result, once per market day
1. `runStartup`: helpers in the garage or workshop finish orders and pick new ones, and the rent is paid, once per market day
1. `runSavings`: what the player saves for leaves the list once it is done, and what they ticked is bought, once per market day
1. `runBigOrders`: plants work on their big orders, and managers look for new ones, once per market day
1. `findTalents`: training officers may find a talent among the workers, once per market day
1. `runRegions`: leaders of regions trust the player more or less, once per market day, and now and then hire for vacant jobs and order lines and buildings
1. `runTrade`: contracts between companies get signed, delivered and broken, once per market day
1. `processBankruptcies`: closes companies that lost money for too long, once per market day
1. `runSpinOffs`: a listed company gives a part of itself its own stock while the market misses one, at most once per market day
1. `processFoundings`: new companies start, and good ones go public, once per market day
1. `updateStakes`: stakes follow companies that went public or closed, once per market day
1. `runScouting`: analysts bring companies that nobody knows, once per market day
1. `publishReports`: companies whose turn it is report to investors, once per market day
1. `reviewFunds`: funds look which stocks fit their rule by now, every few weeks
1. `updateMarket`: stock prices, then ETF prices from their constituents
1. `runDeliveries`: delivery contracts of raw materials end and are agreed, once per market day
1. `processDividends`: builds up dividends, then pays cash or buys more of the same shares
1. `runHousekeeping`: cleaners come and go, and the office gets cleaner or dirtier, once per market day
1. `runSeating`: the office manager decides who sits together, once per market day
1. `chooseFocus`: traders and analysts pick what they work on, once per market day
1. `updateKnowledge`: traders and analysts learn about the industry they work in, once per market day
1. `processStaff`: XP, levels, skill plans, burnout and morale, lessons and good days, then risk officers, and traders who study something or trade
1. `noteEyes`: what pictures from above brought and cost, once per market day
1. `runCourses`: whoever is done with a course knows more, once per market day
1. `awardItems`: counts what people went through, and hands out personal items, once per market day
1. `runRivals`: people of rival firms work in every tick, and founders look at their firm, once per market day
1. `updateRecruits`: recruits leave and arrive, once per market day
1. `updateInsight`: people at work show more of themselves, and HR talks to someone, once per market day
1. `runTeams`: money goes to and from the extra teams, people get offers from elsewhere, and chiefs look at their team, once per market day
1. `runLifeGoals`: traders and chiefs pick what they want from life, get closer to it, reach it or give up, once per market day
1. `runRuleSteward`: staff pick, judge and drop house rules of their own, when it is time for a look
1. `runTeamRules`: chiefs decide which house rules fit their team, when it is time for a look
1. `runAutomation`: checks the rules by priority and places their orders
1. `processUpkeep`: each account pays its salaries, rent, cleaners and gear upkeep from built-up dividends, then cash, then `upkeep.unpaid`
1. `runFund`: the hedge fund pays fees and investors who leave, once per market day, and reports each quarter
1. `runClients`: jobs for clients end, and clients come and go, once per market day
1. `followPath`: notes which milestones and stages the firm has reached, once per market day
1. `repayRescue`: a recovered firm pays back its rescue loan, once per market day
1. `trackPace`: remembers what each person earns lately, for AFK mode, once per market day
1. `updateStaffReports`: adds up what each person of the firm brought and cost, once per market day
1. `keepDepot`: notes what shares earned, and draws the curves of the depot
1. `rankTeams`: compares the teams of the firm, once there are extra ones

In AFK mode `runAfkTick` runs instead of all of these.

- Each stage is `(state, dt, mods) => GameState`.
- `dt` is always `TICK_DT` (1/20 s). Game speed runs more ticks and never changes `dt`.
- The UI gets snapshots at 10 FPS, whatever the tick rate.
- One market day is 20 ticks, and one market year is 252 days (252 s at 1x). Rates named `...Annual` use market years.
- Prices always pass through `clampPrice`, which removes `NaN` and `Infinity` and applies the floor and ceiling.
- The loop catches up after a throttled background tab, up to 120 s. Nothing happens while the game is closed.
- Players get only pause and normal speed (`GAME_SPEEDS`). `?dev` in the address offers `DEV_GAME_SPEEDS`, and a normal game slows a faster save down.

## Modifier pipeline

`getModifiers(state)` starts at `BASE_MODIFIERS` and applies every entry in `MODIFIER_SOURCES`. `...Mult` keys are factors and stack by the rules below. Keys in `OFFSET_KEYS` are plain sums. To connect a system, add a source. The UI shows each source on its own with `getSourceModifiers`.

```ts
const equipmentModifiers: ModifierSource = (state) =>
  getInstalledLevels(state).map((level) => level.modifiers)

const MODIFIER_SOURCES = {
  staff: staffModifiers,
  office: officeModifiers,
  equipment: equipmentModifiers,
  closeTeam: closeTeamModifiers,
} satisfies Record<string, ModifierSource>
```

**Stacking.** `stacking.ts` is the only place that knows how bonuses of one kind stack. The firm, a person, a factory, a subsidiary and a site all use it, so never multiply bonuses by hand.

- The data says what a bonus does alone, as a factor. Gains add up: ten times `1.1` is `2`. Cuts add up as what they divide by: twice `0.5` leaves a third, and nothing ever reaches zero.
- A chance or a share that bonuses can raise goes through `capChance`, which stops at `MAX_CHANCE`.
- Pipelines still multiply with each other, such as the XP of the firm and the own XP of a person. Keep it at one pipeline per kind of owner, or bonuses explode again.
- Not built yet: bonuses that multiply after all, for key steps and very rare perks (a second list of factors in `stackMults`), and a cap of its own for each chance.

To add a new kind of bonus, add the key to `GameModifiers` and `BASE_MODIFIERS`, then use it in the stage it affects and list it in `BONUS_INFO` in `views/bonuses.ts`. An additive key also goes in `OFFSET_KEYS`.

A bonus for a system that is not in the game yet is marked `dormant` in `BONUS_INFO`. No bonus is dormant now.

## Switches

Everything can be switched off without deleting it, to test the balance or because it is not good enough yet. What players have of it stays in their save, does nothing, and works again later.

- `FEATURES` in `src/data/features.ts` lists whole features, and `SWITCHED_OFF` beside it is what is off for everyone. A key is `feature:clients`, or `perk:old-umbrella` for one entry.
- In dev mode (`?dev`), a list at the bottom of the page turns them off and on while the game runs. It never counts in a normal game.
- `npm run balance -- strategies --off feature:clients,job:floor` plays any scenario without them, `off` on a `Variant` does it for one variant, and the scenario `without` compares the game with and without each feature.
- Ask as close to the source as possible: `partOf` for a stage in `tick.ts`, `whenOn` for an entry in a list of sources, `onlyOn` where a registry is offered, and `isFeatureOn` in the action that starts something. Never ask in `save.ts`, or a save would lose what is off.
- An event is drawn before its switch is asked, so the luck of everything else stays the same.
- Switches belong to the program, like the numbers in `config.ts`, and are not in `GameState`. No stage and no action may set one.
- `tests/switches.test.ts` plays without each feature and without all entries of each kind, and checks that the switch does something.
- Not built yet: a switch for research, quality and stakes, which other systems lean on. A department can be switched off instead.

## Speed

Measured on 2026-12-31 with Batch G, which has 299 stocks instead of 179 (`npm run fingerprint`, a second of play): 157 and 173 ms after 200 hours against 174 and 191 before, 118 ms against 125 after 100, 20 against 18 in a new game, and about a third more for a young firm (31 against 24), because there the companies weigh more than the people. Cold prices and long lists that take turns pay for the larger market. Working on the companies in shards was measured and left out: all their stages together take 1 to 6 ms per second of play. A hidden tab plays on at full speed and no longer draws the screen.

Measured on 2026-12-24 with 312 companies and 180 stocks: a second of play takes 20 ms with 12 people and about 60 ms with 72, and the screens less than a tenth of one core. So there is a lot of room, and depth is worth more than speed for now. In a finished build in Chromium, no tab took more than 13% of a core.


On 2026-12-25 people started to think only what matters for the question at hand. In ms for a second of play, played without the screen:

| Firm | People | Before | After |
|---|---|---|---|
| 5 hours | 4 | 53 | 32 |
| 50 hours | 12 | 75 | 52 |
| 200 hours | 20 | 135 to 173 | 67 to 82 |
| 200 hours, everyone four times | 80 | 679 | 186 |
| 200 hours, everyone ten times | 200 | stood still | 351 |

So a person costs 1 to 2 ms, however many there are. Nearly all of that falls into the one tick per day in which the desk works: 130 ms with 80 people, 250 ms with 200. With several teams that is a jerk every second, long before the computer has too much to do. **Before there are more than about 30 traders, let the desk take a part of them in each of the 20 ticks.** Everybody still decides once per day, but at other prices, so games go another way from then on and the balance has to be checked.

`npm run fingerprint` prints the time of each firm in `balance/stations/`. It plays several at once, so compare it only with itself.

- Ask only what matters. `TraderView.isAsked` says which orders count now, and every source in `desk/options.ts` looks at it before it forms an opinion. A new source has to do the same.
- `src/engine/remember.ts` keeps answers. `rememberEach` is for a reader that looks at one state, and `rememberWhile` for what follows from a person, the staff or the whole state. Neither may keep an answer that depends on anything else.
- A thought is kept without the traps (`getThought` in `opinions.ts`), because most perks only change those, and each decision is thought through once more without each perk (`proof.ts`). Whatever a thought should also depend on goes into `ThoughtKey`.
- Not done: accounts share no outlooks, so a second desk with its own account reads all signals again. That is worth it once teams have accounts of their own.
- `desk/sideLooks.ts` lets good veterans study several things at once. Each further thought costs as much as another trader on the day of the decision, so `MOST_THOUGHTS` caps it for one person and `EXTRA_THOUGHTS_PER_DAY` for the whole firm. They take turns.
- Look at a profile before making anything faster: `node --cpu-prof balance/run.js ...`. The guess is usually wrong.
- Whatever many people or stocks ask for in the same tick is worked out once and kept in a `WeakMap` by the object that it follows from, such as `getPersonModifiers` by the list of perks, `getCompanyEffects` by the company and `getLastingProfit` by the prices of goods. If it depends on a switch, compare `getSwitches()` as well.
- `readCurve` is among the most asked functions. Keep it free of destructuring: that was 8.5% of the time of a 200 hour firm in a profile on 2026-12-31.
- Such a change is right only if `npm run fingerprint` stays the same.
- What is new for each person should cost the same for each, and never look at all others or all companies per person.
- The next limit is the one tick per day that everything shares (below about 50 ms nobody sees it). First split the work of the day over its 20 ticks, since a stage can take a part of the companies each time. Move the game to a worker when that is not enough: `GameStore` is the only place that would change, because actions are plain functions and `GameState` is plain JSON. Each snapshot is then copied to the page, so send less than everything.
