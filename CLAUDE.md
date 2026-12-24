# Alpha Desk

A stock market and fund management idle game. Vite, React, TypeScript (strict), Tailwind CSS v4. No backend.

```
npm run dev        # play locally. Add ?dev to the address for 2x and 5x speed
npx tsc --noEmit   # type check
npm test           # content checks and engine tests
npm run build      # type check + production build
npm run balance    # play many games without the screen and report on the balance
npm run desktop    # play in the desktop app (once: npm --prefix desktop install)
```

All three checks must pass before every commit.

## First goal: easy to add, easy to remove

No mechanic is ever finished in one go. Before anything else, build it so that a later addition or removal is a small job.

- Give each kind of thing one registry or one list of sources, and let everything else read that list. Nothing outside should name a single entry.
- Keep steps apart that may change on their own, such as what is true, what is possible, what is chosen and how it is carried out.
- A system owns its state slice. Take the slice away, and the rest still has to make sense.
- Unknown ids in a save are dropped or shown as they are. They never break a load.
- Leave out what nobody needs yet, but say in this file where it would go.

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
5. **Changes by the player are actions.** They live in `src/engine/actions.ts`, validate their input, and return `{ ok, state }` or `{ ok, error }`.
6. **Saves are versioned.** Old saves must always load.
7. **Money stays in its account.** A stage or action names the account it works on. The only cash that goes from one to another is the hedge fund's fees, by `payFees`, and what clients pay, by `finishJob`. In AFK mode the fund stands still, so `fromFund` brings the firm its usual fees instead.
8. **Staff decide through `decision.ts`.** A person's choice is made by `decide`, then carried out with a normal action.

Engine functions are pure: they return a new state and never mutate the one they get. `src/engine/` never imports from React or `src/components/`. `GameState` is plain JSON (no `Map`, `Date`, class or function). Use the seeded generator in `src/engine/rng.ts` inside ticks, never `Math.random()`.

## Map

| Path | Purpose |
|---|---|
| `src/types/` | Types only |
| `src/data/` | Registries and tuning constants |
| `src/data/pace.ts` | How long things take in the whole game. See "Pace" |
| `src/data/money.ts` | What goals cost in the whole game. See "Prices of goals" |
| `src/engine/tick.ts` | Runs the stages in order |
| `src/engine/market.ts`, `dividends.ts`, `staff.ts`, `upkeep.ts` | Working stages |
| `src/engine/realTime.ts` | Turns market time into the real time that the player sees |
| `src/engine/desk.ts` | Trades that traders make on their own, called by `processStaff` |
| `src/engine/tradeStory.ts` | Why a trade was made, told from what was noted at that moment |
| `src/engine/moves.ts` | What moved a price lately, funds included |
| `src/engine/handledMoney.ts` | How much money a trader handles well, for the firm and for others |
| `src/engine/watchlist.ts` | Which assets a trader follows closely enough to buy |
| `src/engine/focus.ts` | What traders and analysts work on, which they choose themselves |
| `src/engine/knowledge.ts` | How well people know the industries they work in, and what that brings |
| `src/engine/signals.ts` | What there is to know about an asset before trading it |
| `src/engine/positions.ts` | Which shares a trader looks after, and which are the player's |
| `src/engine/riskOffice.ts` | The risk officer: which trades to close, and what may not be bought again for a while |
| `src/engine/housekeeping.ts` | How clean the office is, and how many cleaners the office manager hires |
| `src/engine/seating.ts`, `seatingStage.ts` | Who sits together and what it brings, and how the office manager decides it |
| `src/engine/staffTasks.ts` | Which type of employee does what |
| `src/engine/staffMember.ts` | Facts about one person, shared by stages, actions and UI |
| `src/engine/office.ts` | Facts about the office and gear: seats, slots, levels, resale |
| `src/engine/accounts.ts` | Separate pots of money |
| `src/engine/reserve.ts` | Cash that traders and rules leave alone |
| `src/engine/savings.ts`, `savingsStage.ts`, `savingsView.ts` | What the player saves for, buying it, and derived values |
| `src/engine/goalKinds.ts`, `companyGoals.ts`, `companySpenders.ts` | What the company can save for, and who may spend its money |
| `src/engine/worth.ts` | What an account has, stakes included |
| `src/engine/scouting.ts`, `scoutingView.ts` | Hidden gems: how analysts find unknown companies, and derived values |
| `src/engine/stakes.ts` | Parts of companies without a stock |
| `src/engine/fund.ts`, `fundStage.ts` | The player's hedge fund: units, fees and what investors think, and what happens each day |
| `src/engine/fundView.ts` | Derived values for the hedge fund |
| `src/engine/firmPath.ts` | The stages of the trading firm, its goals, milestones and reputation |
| `src/engine/clients.ts`, `clientStage.ts`, `clientsView.ts` | Clients who give one trader money for a while: who comes, what they want and pay, what happens each day, and derived values |
| `src/engine/jobProgress.ts` | How a trader does with the money of a client, and why. A new reason is one entry in `NOTES` |
| `src/engine/rescue.ts` | The one-time loan for a broke firm |
| `src/engine/company.ts` | The one model of every company: results and fair value |
| `src/engine/growth.ts` | Why companies grow and shrink: demand, rivals, leaders and strain |
| `src/engine/founding.ts` | Companies that the game founds, and when they go public |
| `src/engine/investors.ts` | Reports, public figures and what investors expect |
| `src/engine/companyEffects.ts` | Combines everything that makes a company run better or worse |
| `src/engine/startup.ts`, `startupStage.ts`, `startupView.ts`, `helpers.ts` | The garage and the workshop, before the player's company has a factory: what it can make, what happens each day, derived values, and who offers to help |
| `src/engine/road.ts`, `firmRoad.ts`, `companyRoad.ts` | The next goal for beginners, and the steps of each world |
| `src/engine/startHelp.ts` | What the bank pays when a factory cannot start for lack of cash |
| `src/engine/handledLines.ts` | How many lines a plant runs well, by who leads it and who guides them |
| `src/engine/linePrice.ts` | What the next lines of a site cost, by how full its region is |
| `src/engine/factory.ts`, `factoryStage.ts` | Sites, lines, managers and loans, and what happens to them each day |
| `src/engine/bigOrders.ts` | Big orders of single customers, and extra shifts to finish them in time |
| `src/engine/talents.ts` | Workers who turn out to be made for a job in the team |
| `src/engine/plants.ts`, `plantView.ts` | Plants and their teams: who does which duty where, how plants add up, and derived values |
| `src/engine/regions.ts`, `regionStage.ts`, `regionView.ts` | Regions and their leaders, what a leader does alone, and derived values |
| `src/engine/candidates.ts` | Who can be hired for the jobs in a factory and as CEO, made up anew in each game |
| `src/engine/keyPeople.ts` | The people who run a factory: how they learn, and what their skill trees do for it |
| `src/engine/conditions.ts` | What it is like to work in a factory: mood, dirt, cleaners and what site upgrades do |
| `src/engine/construction.ts` | What building a site costs, and how long it takes |
| `src/engine/freight.ts` | How a factory ships its goods: own trucks, contracts and what they cost |
| `src/engine/logisticsFirm.ts`, `newSubsidiary.ts` | Turning own trucks into a logistics firm, and how the player's company builds a subsidiary |
| `src/engine/factoryView.ts` | Derived values for the player's own company |
| `src/engine/subsidiaries.ts`, `subsidiaryView.ts` | Takeovers, what subsidiaries bring their owner, and derived values |
| `src/engine/materials.ts`, `materialsView.ts` | Raw materials: contracts with suppliers, permits and own mines, and derived values |
| `src/engine/exposure.ts` | How much money an account has in each company, ETFs included |
| `src/engine/management.ts` | The CEO and the team of a subsidiary: what they do, and whom the CEO picks |
| `src/engine/groupVisits.ts`, `groupVisitStage.ts` | Heads of subsidiaries who help another company of the group for a while |
| `src/engine/extraMoney.ts` | What the CEO of a subsidiary does with extra money from its owner |
| `src/engine/departments.ts`, `departmentStage.ts`, `workforce.ts` | Officers who use a budget, when they decide, and workers as numbers |
| `src/engine/listings.ts`, `stockMarket.ts` | What can be traded now, and how companies join and leave |
| `src/engine/fundMembers.ts` | What the funds hold: who fits their rule by now |
| `src/engine/supply.ts` | How many shares are left to buy, and what scarcity does to the price |
| `src/engine/quality.ts`, `ownership.ts` | Facts about quality levels, and who owns a company |
| `src/engine/qualityMarket.ts` | What every line makes, and which levels buyers want |
| `src/engine/research.ts` | What a level of technology costs, and how much companies spend on it |
| `src/engine/brand.ts`, `brandStage.ts`, `brandView.ts` | Brands and reputations: what they bring, what makes them rise and fall, and derived values |
| `src/engine/products.ts` | A company with several products: sales, customers and margin of each |
| `src/engine/productMarkets.ts`, `productsView.ts` | Goods with buyers and rivals of their own, and derived values for the player's products |
| `src/engine/goods.ts`, `goodsMarket.ts` | Goods, their recipes and prices |
| `src/engine/forces.ts` | Combines everything that pushes a stock |
| `src/engine/events.ts`, `journal.ts` | Things that happen, and the record of notable moments |
| `src/engine/eventChoices.ts`, `eventChoiceStage.ts`, `eventChoiceView.ts` | Decisions of the player during events: what they do, who gets asked and what an answer costs, and derived values |
| `src/engine/news.ts` | What the player sees of events |
| `src/engine/overview.ts`, `needs.ts` | The overview of each world: its cards, and what waits for a decision of the player |
| `src/engine/briefing.ts`, `briefingView.ts` | The report for a player who comes back: when it opens and what it compares with, and what it says |
| `src/engine/afk.ts` | AFK mode: what goes on while the player is away, and what it brings |
| `src/engine/devMode.ts` | Dev mode, and the speeds that the player can pick |
| `src/engine/tabNotes.ts` | The number next to the name of a tab or subtab: what waits there for the player |
| `src/engine/worlds.ts` | Which worlds and tabs there are, and which tab belongs where |
| `src/engine/switches.ts`, `switchList.ts` | Turns features and single entries off, and the names of all that can be |
| `src/engine/tips.ts` | Analysts who follow the news: early tips, opinions and rumours |
| `src/engine/companyPage.ts` | What the player can look up about a company |
| `src/engine/influence.ts`, `happenings.ts` | Who had a part in what somebody else did, and the line about what just happened |
| `src/engine/teamWorth.ts` | What the people of a factory are worth to it, for leaders who hire and for the player |
| `src/engine/decision.ts` | How skill turns options into a choice |
| `src/engine/thinking.ts`, `opinions.ts` | How a person thinks something through, for any job, and what a trader makes of an asset |
| `src/engine/mistakes.ts` | What traders got wrong in a trade, whether they see it, and what that teaches them |
| `src/engine/chains.ts` | What follows for a stock from prices of goods that are still on their way |
| `src/engine/curve.ts` | Reads a skill curve |
| `src/engine/minds.ts` | People with minds of their own: what the player asks them for, and how far they trust the player |
| `src/engine/person.ts` | Bonuses of one person |
| `src/engine/stats.ts` | What a person can really do, and where each part of a number comes from |
| `src/engine/proof.ts` | What the skills, items and perks of a trader changed in real decisions |
| `src/engine/companyStats.ts` | The same for the people of the player's company |
| `src/engine/traits.ts` | What people are born with: how it is drawn, what it costs and what the player may see |
| `src/engine/insight.ts` | How well the player knows each person, and who finds out more |
| `src/engine/potential.ts` | How far a person can grow, and what others may guess of it |
| `src/engine/applicants.ts` | Who looks for a job in the office from the start, made up anew in each game |
| `src/engine/recruits.ts` | Who can be hired now, and the recruits who come and go |
| `src/engine/candidateFilter.ts` | Which people who look for a job the player wants to see, and in which order |
| `src/engine/abilities.ts` | What a perk lets a person do that others cannot |
| `src/engine/items.ts` | Personal items: what is counted for each person, and which items they have and use |
| `src/engine/experience.ts`, `moments.ts` | What a level needs and brings, teaching, and rare special moments at work |
| `src/engine/courses.ts` | Courses that the firm pays for, and what they teach |
| `src/engine/skillTree.ts` | Skill points, learning, resets and plans |
| `src/engine/skillLines.ts` | The branch that a person only finds in themselves at work |
| `src/engine/macro.ts` | Market regimes and the forecast of the next shift |
| `src/engine/automation.ts` | The rule engine: cadence, triggers, sizing, orders, log |
| `src/engine/automationRule.ts` | Checks and facts of one rule, shared by actions, saves and UI |
| `src/engine/modifiers.ts` | Combines all bonuses |
| `src/engine/stacking.ts` | How bonuses of one kind stack, for every pipeline |
| `src/engine/actions.ts`, `trading.ts` | Player actions, trade pricing |
| `src/engine/state.ts`, `save.ts` | New game, persistence |
| `src/engine/saveStorage.ts` | Where saves are kept: in the browser, or as files of the desktop app |
| `src/engine/saveText.ts` | A save as packed text to copy or download. `PACKED` names the format, so that another one can follow |
| `src/engine/store.ts` | Live state, game loop, autosave, snapshots |
| `src/engine/clock.ts`, `clock.worker.ts` | Keeps the loop going in a hidden page |
| `src/engine/selectors.ts` | Derived values for the UI |
| `tests/` | Vitest. `content.test.ts` checks every registry |
| `balance/` | Balance tool for developers. Never part of the game |
| `map/` | Everything in the game and every wish, with fixed numbers. Never part of the game. See "Map of the game" |
| `desktop/` | The Windows app around the web build. Never part of the game |
| `src/changelog/` | What changed for the player, one file per change. See "Changelog" |
| `src/help/` | What the hints and the wiki say. One file per group, and `index.ts` is the list |
| `src/components/` | UI. `Sprite.tsx` is the only way to show a game image |

## Tick pipeline

`runTick(state, dt)` computes the modifiers once, then runs:

1. `updateMacro`: starts the next market regime when the current one is over
1. `processEvents`: ends and starts events that are due, and draws new ones once per market day
1. `runEventChoices`: decisions of the player end with their event, and a new question may open, once per market day
1. `followNews`: analysts hear of news and rumours, and old tips turn out true or false, once per market day
1. `updateProductMarkets`: how many buyers there are for goods with a market of their own, once per market day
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
1. `processBankruptcies`: closes companies that lost money for too long, once per market day
1. `processFoundings`: new companies start, and good ones go public, once per market day
1. `updateStakes`: stakes follow companies that went public or closed, once per market day
1. `runScouting`: analysts bring companies that nobody knows, once per market day
1. `publishReports`: companies whose turn it is report to investors, once per market day
1. `reviewFunds`: funds look which stocks fit their rule by now, every few weeks
1. `updateMarket`: stock prices, then ETF prices from their constituents
1. `processDividends`: builds up dividends, then pays cash or buys more of the same shares
1. `runHousekeeping`: cleaners come and go, and the office gets cleaner or dirtier, once per market day
1. `runSeating`: the office manager decides who sits together, once per market day
1. `chooseFocus`: traders and analysts pick what they work on, once per market day
1. `updateKnowledge`: traders and analysts learn about the industry they work in, once per market day
1. `processStaff`: XP, levels, skill plans, burnout and morale, lessons and good days, then risk officers, and traders who study something or trade
1. `runCourses`: whoever is done with a course knows more, once per market day
1. `awardItems`: counts what people went through, and hands out personal items, once per market day
1. `updateRecruits`: recruits leave and arrive, once per market day
1. `updateInsight`: people at work show more of themselves, and HR talks to someone, once per market day
1. `runAutomation`: checks the rules by priority and places their orders
1. `processUpkeep`: each account pays its salaries, rent, cleaners and gear upkeep from built-up dividends, then cash, then `upkeep.unpaid`
1. `runFund`: the hedge fund pays fees and investors who leave, once per market day, and reports each quarter
1. `runClients`: jobs for clients end, and clients come and go, once per market day
1. `followPath`: notes which milestones and stages the firm has reached, once per market day
1. `repayRescue`: a recovered firm pays back its rescue loan, once per market day
1. `trackPace`: remembers what each person earns lately, for AFK mode, once per market day

In AFK mode `runAfkTick` runs instead of all of these.

- Each stage is `(state, dt, mods) => GameState`.
- `dt` is always `TICK_DT` (1/20 s). Game speed runs more ticks and never changes `dt`.
- The UI gets snapshots at 10 FPS, whatever the tick rate.
- One market day is 20 ticks, and one market year is 252 days (252 s at 1x). Rates named `...Annual` use market years.
- Prices always pass through `clampPrice`, which removes `NaN` and `Infinity` and applies the floor and ceiling.
- The loop catches up after a throttled background tab, up to 120 s. Nothing happens while the game is closed.
- Players get only pause and normal speed (`GAME_SPEEDS`). `?dev` in the address offers `DEV_GAME_SPEEDS`, and a normal game slows a faster save down.

## Real time

- Peter's rule: the game progresses in real time, so no screen or text says "per year", "market days", "quarter" or "tomorrow". The engine still counts in market days and years, and only the display converts them.
- `src/engine/realTime.ts` is the only place that converts. `RATE_PERIOD` is the time that every income, cost and rate is shown for, now one minute. Change it there, and all labels and values follow.
- Components use `formatRate` for a yearly amount, `formatMinuteRate` for one per minute, `formatShareRate` for a yearly share, `formatGrowth` for yearly growth, and `formatDays`, `formatYears` and `formatAgo` for times. `PER` and `PER_LONG` are the words behind a rate. Labels in the engine read `RATE_PERIOD`.
- P/E stays the usual number, because players know it from real markets.
- Rules keep market days in the save, and the fields show them as seconds. That only works while a market day is one second.
- `tests/realTime.test.ts` looks for calendar words in the code of the game.

## Pace

Peter's rule: the whole game has one rhythm, and a new feature must not mean tuning the numbers again.

- `PACE` in `src/data/pace.ts` has five steps, from a moment of seconds to many hours of play, each about ten times the one before. It knows no part of the game.
- Whatever takes time or comes now and then picks a step: `lasts('short')` for market days, `lastsTicks` for ticks, and `timesPerYear('medium')` for how often something comes. The second argument is a part or several of it, within `PACE_RANGE`. Never write your own seconds, days or times per year.
- Ask first who has to do something. What the player should see coming or answer is never shorter than `medium`, and the larger an event, the longer it takes to build up and to fade.
- `tests/pace.test.ts` fails for a new time that picks no step. Its list `NOT_MOVED` holds the ones from before, which move over one part of the game at a time. The company has moved, and what is left belongs to the trading firm or is a rate. Rates such as wages and growth stay per year, because they are amounts and not times.
- The `pace` scenario shows how it feels in real time: trades per minute, how long shares are held, news per minute and the worst half minute of a stock.

## Prices of goals

Peter's rule: big prices are nice numbers from one calculation, so that all of them can change at once. The next big goal costs about ten times as much.

- `src/data/money.ts` is the scale, and knows no part of the game. `goalPrice(stage, step, times)` is what a player of that stage earns in that time, rounded up to a nice number. `FIRST_INCOME` moves the prices of all goals.
- For a new goal, ask when it is bought and how long somebody should save for it, and never write a price. `levelPrice` does it for something with several levels.
- It is only for what somebody saves for. Shares, fees, contracts, materials, wages, hiring and takeovers stay exact, because there a few dollars can decide.
- What a trader handles (`bookLimit`) is no price and does not follow the scale. Change both if the start changes a lot.
- Whatever earns money by itself, such as a line or a mine, uses `earningPrice`: it costs what it earns in that time. Lines take about 20 to 30 minutes (`saving` in `industries.ts`), and mines 30. Before this a line paid for itself in 4 minutes, and the company was a giant three hours after the garage.
- The founding loan follows from the prices, by how many first lines the bank pays (`firstLines`).
- `tests/money.test.ts` fails for a new `cost` with a number of its own.
- Money alone does not set the speed of a company. `WORD_OF_MOUTH` does as well, because lines need customers. Change both together.
- The `company-pace` scenario plays the company from the garage for four hours. Measured on 2026-12-24, one game each: first hall after about an hour, ten lines after two, public after nearly three and 50 lines after more than three. Before, it was public after an hour and a half.
- The `firm-start` scenario compares what a firm starts with. Measured in two runs with a first office for $25,000, over an hour: $10,000 got there in 17 of 18 games, after about 45 minutes, $5,000 in 9 and $20,000 in 11. That was before the firm got slower (see "Pace of the trading firm"). What the firm is worth after an hour differs too much between games to tell the three apart.
- Older saves keep their money. Only prices change for them.
- Not built yet: stages after `giant`, and a look at what players really earn per stage.

## Pace of the trading firm

Peter's rule: Peter is the standard, with the game open 6 to 8 hours a day beside other things for months. So count in open hours. `CHAPTERS` in `balance/journey.ts` says where both worlds should be after 1, 45, 125 and 500 of them.

- A market year is over in 4.2 minutes, so an open day has more than a hundred of them. Whatever earns a share of the money, however small, explodes. Only a limit that does not grow with the money can hold the firm, and that is what its people handle (`getHandledMoney`). It is the same idea as in the company, where people limit the lines.
- What a trader brings per minute is what they handle, times what they earn a year, divided by 4.2. Skill counts in both, and levels only in the first (`BOOK_BY_LEVEL`). To make the firm slower or faster, change `bookLimit` for the first hours and this curve for the rest, never the returns.
- Offices and the trust of investors (`FUND_MIN_FIRM_WORTH`) are priced for the hour in which they should come.
- Before, each level added 35% of what someone handles at level 1. Measured in the real game, $8,000 and two beginners without a click made $250,000 to $375,000 in 100 minutes (4 games). It was no bug and came from no single change: traders earned about as much a year on their shares before they learned to think.
- Now, with someone who looks in every half hour: the first office after 50 minutes to 3 hours, and $50,000 to $135,000 after 3.5 hours (4 real games). `npm run balance -- --journey firm --hours 500` works out the rest without a market, from measured returns (`RETURNS`): $2M to $5M after 45 hours, the trading floor at 45 to 60, and a fund at about 100. That is rough: over the first hours the real game brought about twice as much.
- Everyone reaches level 99 there after about 200 hours, because gear and offices speed up learning, and then nothing grows any more. Not built yet: something that follows after that.

## Worlds and tabs

- Peter's rule: the trading firm and the company are two worlds that share no money. The player looks at one at a time and sees only its tabs, people and numbers.
- `src/data/tabs.ts` is the only list of worlds and tabs. `src/components/screens.tsx` says what each tab shows, and `src/engine/worlds.ts` answers which tab belongs where. `App.tsx` names no tab except those that a notice opens.
- What belongs to nobody, such as news and the companies to look up, has `EVERYWHERE` as its worlds.
- `openTab` of `Navigation` also changes the world if it has to, so anything can send the player to any tab.
- The header shows the numbers of the open world, from `STATS` in `TopHud.tsx`. Never show money of one world in the other.
- A tab of every world gets `world` and shows only what belongs to it, such as the news without the firm's analysts.
- The briefing speaks about the open world, by `world` on `FIGURES` and `HIGHLIGHT_KINDS`. The number on the button of the other world counts what waits there.
- `from` hides a tab or subtab until the player can use it, so that beginners see only that. `REVEALS` in `worlds.ts` says when each appears, and nothing else asks. It should not vanish while the player has some of it. Cards, needs and the road leave out what is not there.
- A third world is one entry in `WORLDS` and one in `STATS`.

**Overview.** The first tab of each world (`isOverview`) shows what needs the player, the briefing, the savings list and a card for each part of the world.

- A card is one entry in `FIRM_CARDS` or `COMPANY_CARDS`, and what needs the player is one entry in `NEEDS`, the most urgent first. Both name the exact place they lead to (`Destination`), and go away by themselves when that place is switched off or there is nothing to show. A new system adds one of each.
- Nothing is changed on a card. The player does that where it leads.
- `App.tsx` shows notices in full only on the first tab. Every other one gets a line of each (`ShortLines`). A company without a factory has no overview, because the road says what is next.
- To remove it, delete the two files, `Overview.tsx`, `NeedsYou.tsx`, `ShortLines.tsx`, both tabs and both topics, and show the notices on every tab.
- Not built yet: cards that the player picks or moves (`useKept`).

**Layout.** Peter's rule: nobody should scroll through a whole tab to find something, and every screen has to work on a phone, a small laptop (1280 x 720) and a large monitor.

- A tab with more than about one screen has `pages` in `TABS`, its subtabs, but only where a player would look for them apart. Its screen is a `<TabPages>` with one function per page, and the compiler finds a missing one. A page can have its own `feature` and `worlds`. `openTab(id, { page, picked })` sends the player to the exact place.
- `TabStrip` is every row of tabs, on each level (`look`). `waiting` is the small number for what needs the player. It comes from `NOTES` in `tabNotes.ts`, where something new that waits is one entry.
- `ListDetail` is a short list with the details beside it. A phone shows one of the two, with a way back. The row holds the numbers that people compare, usually as a `<Row>`. A long list goes through `cutList`.
- A person is one card with `PARTS`: the staff in `StaffCard.tsx`, a job of a factory in `FactoryPeople.tsx`, a subsidiary with its CEO in `SubsidiariesTab.tsx`. A new part is one entry there. On a wide screen (`WIDE_SCREEN` in `layout.ts`) the trades move into a third column.
- Inside a card, use container queries such as `@3xl:`, because the same card is narrow on a phone and wide on a monitor.
- `Open...` components, such as `OpenSkillTree`, are for a page of their own, and the ones without it fold up inside a card that has much else.
- `<Explain id="...">` is a longer explanation in a tab. It is open at first, and stays closed once the player closed it.
- `useKept` keeps view-only state in the browser, such as a filter. It is no part of the save, so nothing that the game needs may go there.
- Filters of the Hire page are one field of `CandidateFilter` each. What can be picked follows from the people in the list (`getFilterOptions`), so new types and perks show up by themselves.
- `--header-height` is what the header covers. Use it for anything that stays in view below it.
- `Menu` holds the rarely used buttons of the header. A large monitor shows them all.

## Accounts

- `state.accounts` holds separate pots of money. `firm` is the trading firm and always exists. The hedge fund (`FUND_ID`) and a factory company are entries made with `createAccount`.
- An account has its own cash, holdings, dividends, debt and totals. Staff and automation rules name theirs in `accountId`.
- `buyAsset`, `sellAsset` and `setReinvesting` take an account id and use the firm by default. The office, its gear and hiring belong to the firm.
- `sellAsset` sells only what no trader looks after. Read the player's own part with `getFreeHolding`, never from `holdings`.
- `reserve` is cash that nothing invests by itself. Whatever buys on its own reads `getInvestable(...).cash` in `reserve.ts`, never `account.cash`. Costs and the player's own purchases may use it. A reserve of 0 changes nothing. Not built yet: a reserve for the hedge fund in the UI (the engine has it for every account).
- `reinvestsDividends` is one switch for all dividends of an account. The new shares go to whoever looks after the old ones, or the desk would sell them at once. Until the reserve is full, dividends come as cash.
- `getAccount` returns undefined for an unknown id. Never fall back to the firm, or money lands in the wrong pot.

## Savings lists

- Peter's rule: the player never adds up sums from several tabs. A share of the cash is a limit and never a target, and several of them together must leave the player what they save for.
- `state.savings` holds one list per account, so the frame in `savings.ts` knows no world. `getInvestable` keeps back the cushion (`account.reserve`) and everything on the list. Whoever spends without asking reads `getSpendable` or `getInvestable`, never `account.cash`. Then they take their share of that, one after the other.
- Traders earn the money for the list with the money that is there. So for an account with traders, a thing only counts once its cash and shares can pay for it (`getHeldGoals`). Before this, saving for the first office stopped all trades of a new firm for good.
- Workers, wages and other running costs may use the savings, and so may the player. Otherwise a long list would stop the factory.
- A goal is a kind with a few arguments, such as a site and a number of lines. Its price is never saved. `GOAL_KINDS` says what it is and costs today, and null once it is done, so it leaves the list by itself. `GOAL_ACTIONS` in `actions.ts` buys it with the normal action.
- `<SaveFor>` next to a button that buys puts it on the list. `runSavings` buys what the player ticked, in the order of the list.
- To add something to save for, append an entry to both registries and a `<SaveFor>`. For another world, spread its goals into `GOAL_KINDS` and add it to `SAVINGS_WORLDS` in `savingsView.ts`.
- `companySpenders.ts` and `firmSpenders.ts` list who may spend money of each world. Anyone new who does goes there too.
- To remove it, delete the `savings...`, `goalKinds`, `...Goals` and `...Spenders` files, `SavingsList.tsx`, `SaveFor.tsx`, the slice, the stage, the feature, the topic, the journal kind, and what the compiler then finds.
- Not built yet: hidden gems as a goal (they wait only a short while), saving only a part of the profit so that a long list does not hold staff back, and loans as a goal.

## Market model

- Peter's rule: prices are dynamic, but never random. A fall needs a calculated cause, and a good year alone is no reason for a bad one. `tests/growth.test.ts` checks both.
- A price moves in steps, each worked out from the one before: business (`growth.ts`), results (`company.ts`), reports and expectation (`investors.ts`), then the price (`market.ts`).
- A stock is pulled toward `getExpectedValue`: the last report, plus growth that investors expect to go on. `getFairValue` is what the company really earns today. It is hidden: the UI shows reports, and staff may only see estimates.
- Every company reports each `REPORT_INTERVAL_DAYS`, on different days. A surprise is news, and `HEADLINES` picks its cause.
- Only `PRICE_NOISE` of a stock's `volatility` is pure chance. Do not raise it to make the market livelier. Add a cause.
- Peter's rule: prices move slowly in real time, and only sudden news about a company may move them sharply. The worst half minute of a usual stock in half an hour is about 4%. The clock stayed as it was, because it also sets wages, learning, contracts and permits, and slowing it would only add waiting. `EVENT_REACH_MOVE` says how strong news is by whom it hits. `tests/growth.test.ts` watches the pace.
- Prices, `DESK_JUDGMENT_SCALE`, `RISK_JUDGMENT_SCALE`, `BIG_WIN` and `BIG_LOSS` go together: if moves get larger or smaller, so should the mistakes of traders and what counts as a big win.
- `asset.moves` remembers what moved a price lately, by `MoveCause`. A new force source is included by itself and only needs a name in `MOVE_LABELS` in `moves.ts`.
- Its swings are the sum of a market move (times `beta`), a sector move and its own. `volatility` is the total, so the own part is what is left. `PRICE_NOISE` scales all of it.
- Anything else that pushes a stock is a `ForceSource` in `forces.ts`. Regimes and events are sources.
- Shares are limited. `supply.ts` compares what all accounts hold with the shares that can be traded, and `getExpectedValue` includes the premium. An order moves the price at once by the same curve (`getOrderImpact`), so buying and selling again never makes money.
- Peter's rule: no cheating. People trade the stock of the player's company only because it is worth it, so nothing that trades, advises or sets a price may ask who owns a company. The same goes for later paths: each must be a complete game alone, and what ties them together is the market. `tests/noCheating.test.ts` plays the same world with the player and with a stranger as owner, and both must go the same way.
- To change a business for good, change `state.companies`. The price follows by itself.

## Companies

Every company runs on the same model: the player's own, a subsidiary, a supplier or a rival, listed or not. Never write code for one kind of company.

- `state.companies` is keyed by company id, which is also the asset id if it has a stock. A company without a stock is described by the save alone.
- `getResults` is the only source of revenue, costs and profit. `revenueAnnual` and `netMargin` are the plain business, at normal prices.
- What a company does not have runs normally. `workers: null` means there are always just enough, and a missing department changes nothing. So the many companies in the background cost almost nothing, and any of them can be given more detail at any time.
- Whatever makes a company better or worse is a `CompanyEffectSource` in `companyEffects.ts`. The lowest `capacity` sets the output, and `getBottleneck` names it.
- `ownerId` is the only thing a takeover changes. Use `changeOwner` and `getControl`, and never compare owners by hand.
- `runFactories` pays the result of each day into the account that has the same id as the company. A company without an account keeps its result to itself.

**Growth.** Once a day `growCompanies` compares what a company could sell with its revenue, which follows.

- `demandAnnual` is what it could sell if it was as good as its rivals. Events change it for good, and so will new sites and markets. The regime scales it for everyone.
- `STRENGTH_SOURCES` say what wins customers from the other companies of the same industry: the leader's skill and boldness, and trust. Quality, prices and the brand are one entry each. `stockStrength` counts the held shares of a listed company, and never its price. Otherwise stock and orders would push each other up without end.
- Customers do not vanish. While the makers of the same goods sell less than when the game began (`USUAL_SALES`), all who are left win some of what is missing (`LOST_CUSTOMERS_SPEED`). Before this, the giants of the start died out one by one, and a third of the economy went with them. Goods with a `market` do it by their shortages, and factories win customers in their own way. An economy that grows over months would raise `USUAL_SALES`. The `long-game` scenario watches it.
- A team can handle only so much change per year (`HANDLED_GROWTH`, by skill). Anything above adds `strain`, and `trust` follows it with a delay. Lost trust costs money and customers. So fast growth looks great at first, then takes itself back.
- `leader` is only a skill and a boldness for now. A board replaces its leader now and then, and much sooner when there is trouble. In a subsidiary it is a copy of the CEO. With `null` a company is average and never overdoes it. In a factory the manager's skill counts instead (`getHandledGrowth`).
- The leader of a company that belongs to the player is never replaced by itself.
- Small companies handle more change (`SMALL_AGILITY`, not for factories, which have `ON_SITE_HANDLING`), and hardly count as rivals of large ones (`AGILE_BELOW`).

**New companies.** `processFoundings` founds small companies in the background and lets the best go public.

- Founders pick goods with good prices and few makers. They draw a hidden idea (`demandAnnual`), which is how far the company can get, and `fixedCostsAnnual`, which it can only carry if it grows. So weak ones fail by themselves, through `processBankruptcies`.
- The world has room for `COMPANY_ROOM` companies and `LISTING_ROOM` stocks. The fuller it is, the rarer new ones get. More rooms, such as one per industry, would replace these two numbers.
- A new game starts with `STARTING_COMPANIES` of all sizes. An older save fills up over the first years.
- Measured over 60 years: about 200 companies in the background, 10 to 15 new ones a year, about as many failures, a new stock every 3 years, and a listed company that fails every 10 to 20 years.
- Events hit only listed companies so far. The money from going public is not modelled for them yet.

**Factories.** `factory` on a company holds its sites with their teams, lines, loan and pace. Without it a company always has enough of them, so a subsidiary or a rival can get one at any time.

- The player's company starts in a garage, and `openFirstHall` turns it into a factory with `foundCompany` (see "Garage and workshop"). `getMainCompany` finds it, and is null before that. Industries, sites and managers are registries in `src/data/`.
- Its only money is the founding loan and what it saved before. Nothing goes to or from the trading firm. Losses that cash cannot cover add to the loan, and the bank pays for the first building, line and manager if the cash is gone (`startHelp.ts`), so the player can always go on, or close the company and start again. The bank waives interest that nobody can pay (`payResult`). Before this, the loan of a company that stood still grew by about 15% an hour.
- The player gets permits, builds sites, buys lines, picks the teams and sets budgets. Workers and pace are never the player's choice, because the entries of `DEPARTMENTS` decide them.
- The manager and the key people learn (`keyPeople.ts`). They gain XP each day, and a level brings skill, a higher wage and a point. Their job is the id of their skill tree. Whoever is replaced takes it all along.
- `factoryModifiers` of a skill step count for the plant where the person works, or for all plants if their job serves the whole company. `getPlantModifiers` combines them, `getFactoryModifiers` is the average, and nothing else may ask who learned what.
- Each further line in the same region costs more once there are lines for `REGION_ROOM_LOANS` founding loans (`linePrice.ts`). Without it every line paid for itself equally fast, so a public company doubled about every 15 minutes, and now it adds about the same in the same time. Another region starts at the usual price. Never read `line.cost` for what somebody buys, but `getLinesCost`. To remove it, delete `REGION_ROOM_LOANS`, the feature and the topic, and let `getNextPrices` give `line.cost`.
- Three causes limit how fast it grows, all in `config.ts`, and its people limit how large it gets (`handledLines.ts`). A finished line brings customers from close by, and fewer the more there are already (`NEARBY_LINES`). After that they come by `WORD_OF_MOUTH`, only while orders are filled (`MIN_DELIVERY`) and until `marketAnnual` is reached. And the manager's skill sets how much growth the factory can take (`getHandledGrowth`).
- Money alone must not buy growth without end. Lines used to bring their own customers, and the own stock then beat every trader by far. The `own-stock` scenario watches it.
- `listOwnCompany` takes it public once, when its yearly profit is `LISTING_PROFIT_OF_LOAN` founding loans (`getListingProfit`). A fixed sum would be nothing for a maker of cars. The `industries` scenario checks that the own stock is no money machine in any of them. Investors pay into the company's own account, never into the firm's. If more shares are ever sold later, leave the scarcity premium out of their price, or the firm could pay for the factory by bidding it up.
- Fixed costs are in `getFactoryCosts`, which the effect source and the UI both read. A new cost is one entry there.
- The skill of the manager sets how fast the company can grow. `LEADERSHIP` turns the skill into what workers get done.
- Not built yet for suppliers: large customers with contracts of their own (a list on the company, read by `winCustomers`), and taking over a customer (a third `Relation` in `subsidiaries.ts`).
- The `factory` scenario checks that every industry can live from its loan, and `key-people` that everyone is worth the wage in a large factory but not in a small one.

**Garage and workshop.** Peter's rule: a real rags to riches story. The company starts in a garage with a few thousand dollars and one helper, moves into a rented workshop, and saves for its first hall, which is the factory with its loan.

- `state.startup` is a slice of its own and no `CompanyState`, so the market, reports and every system of a factory know nothing of it. `openFirstHall` founds the normal company, moves the cash of the account over and drops the slice.
- Places, tools, customers and kinds of helpers are registries in `src/data/startup.ts`. The next place is simply the next entry. `SMALL_BEGINNINGS` says how each product starts at home, and the tests want one for every product of every industry.
- Two numbers decide: what people can make and what customers want (`getStartupFlow`). The smaller one is earned. So each purchase is a decision, and the screen shows both. The engine, the hints and the balance player all read the same function.
- Helpers work alone. They pick from `STARTUP_OFFERS` orders with `decide`, learn from each, and get a share instead of a wage. Rent only takes cash that is there. So nobody can go broke, and there is nothing to click for ordinary work.
- Peter's rule: people are made up anew in every game. `getHelpers` makes them from `state.seed`, which never changes in a game, and a number. Use `seed` for whoever else is made up that way. One of the first is always decent, and the game does not say so.
- In the hall they wait as talents (`createTalent`), the most skilled for the job of the manager. The name of the company gives its brand a head start (`getNameHeadStart`).
- Amounts are per minute, because no yearly amount makes sense for a garage.
- Tabs `from` the `factory` on stay away until the first hall.
- The `garage` scenario checks that it takes about an hour, less with a plan, and that the factory after it earns money. `foundCompany` still starts a factory at once, for the balance tool, the tests, and while the feature is off.
- To remove it, delete the four files, `src/data/startup.ts`, `Startup.tsx`, its part of `Founding.tsx`, the slice, the stage, the actions, the scenario with `startupPlayers.ts`, the feature, the four topics, the journal kind and what the compiler then finds.
- Not built yet: letting a helper go, regular customers, things of the workshop on the savings list (`GOAL_KINDS`), and born perks that count in the workshop.

**Road for beginners.** Peter's rule: the player sees light at the end of the tunnel and meets one thing after the other, but is never forced into a path. So the road ends after the beginning.

- `road.ts` knows no world. `ROADS` gives a world its list of steps, and `RoadCard` shows the first one after the last that is done, with the one behind it. So whoever goes ahead passes steps, and an older game with a factory never sees them.
- `isDone` reads the game, so only the wish to hide the road is saved (`hiddenRoads`). It must stay true, or a later step has to cover it.
- Nothing may wait for a step or reward it, or the road becomes a chore.
- The firm's ends with a team of four in the first office. Its last steps read milestones, because those stay when people leave. A third world writes its steps in a file of their own and adds it to `ROADS`.
- `place` is where the player can do it, `feature` leaves a step out while that is switched off, and `progressLabel` says what the bar counts.
- To remove it, delete the three files, `RoadCard.tsx`, the slice, the action, the feature, the topic and the test.

**Products and branches.** An industry can have `branches`: products that the company adds or drops at any time, such as five kinds of computers. All others have one product, and the same code runs for them.

- Each site makes one product (`productId`). `getSiteBranch` gives its line, price and margin, so never read `getIndustry(factory).line` for a site. `setSiteProduct` changes it: free without lines, otherwise for `RETOOL_COST`, and the lines stand still while they are rebuilt.
- The first finished line of a product adds it to the company. A product that no site makes is given up, with its customers. Lines cannot help out with another product (`getLineCapacity`).
- `revenueAnnual`, `demandAnnual` and `netMargin` stay totals of the company. `products.ts` is the only place that splits and changes them by product, and the margin follows the mix.
- What a company knows is a head start for its next product (`BRANCH_HEAD_START`), but never a condition.
- A good with a `market` has buyers and rivals of its own. `wins` says how much each entry of `STRENGTH_SOURCES` counts there. That is what makes gaming computers different from servers.
- `updateProductMarkets` compares buyers with all sales. A shortage brings every maker orders and a better price, so makers grow and founders join until it is crowded. So the best product changes, and always for a reason. Events move the buyers with `goodBuyers`, and must cancel out.
- The `branches` and `part-branches` scenarios check that each product earns money and that looking for buyers pays off.
- Building materials are an industry with branches too. Parts such as memory and screens are goods with a `market` that are no `endProduct`. `PARTS_PULL` of a shortage of computers reaches their makers. Scarce parts cost more, but a line never waits for them. The industry `computer-parts` makes them.
- Not built yet: several products on one site (a list instead of `productId`), a brand per product, a plant that makes parts for the other plants of the same company (today a subsidiary does that), stock that loses value, and rivals that add products (`addSales` works for every company).

**Plant teams.** Every site is a plant with its own `team`: a manager and the `KEY_POSTS` with the scope `plant`. Jobs with the scope `company`, such as logistics, exist once, in `factory.keyPeople`.

- `plants.ts` is the only place that knows who does a duty. `DUTY_SOURCES` lists who could, and the first one who is there does it: the person with the job, the plant's manager on the side, then someone from outside. That is the leader of the region or the people of the main plant, whoever does it better, and less well the more plants they look after. So a plant never stops because nobody was hired.
- The main plant is the largest one with a manager, at home if there is one (`getMainSite`).
- `getDutySkill`, `getFactoryModifiers`, `getLeadership` and `getHandledGrowth` give an average over the plants, where each line counts the same. Use `getDutyHolder` and `getPlantModifiers` for a single plant, and `averageOverPlants` for anything new.
- A plant without lines teaches nobody. `moveKeyPerson` swaps two people between plants, and they keep all they have learned.
- Peter's rule: nobody important is the same in two games. The data only has grades (`MANAGER_GRADES`, `KEY_GRADES`, `LEADER_GRADES`, `CEO_GRADES`): a skill and a wage. `candidates.ts` makes up someone for each from `state.seed` and a number: name, exact skill, born traits and character. So nothing is saved, and every game has someone of each grade. Whoever works for the player keeps what they were, also in older saves.
- In tests and the balance tool nobody can be named. `balance/grades.ts` hires by grade.
- `getKeyCandidates` offers one person per grade. Once someone works for the player, it makes up another one of the same grade, so nobody runs out. `getVisitor` adds one person per job who moves on after `VISITOR_STAY_DAYS`, also from a number. `getApplicants` is everyone who can be hired.
- The `plant-teams` scenario checks that large plants need their own team, and that small ones do better with a shared manager.
- Not built yet: a main plant that the player picks (`getMainSite`), workers, mood, dirt and pace per plant (they are on the factory now, so an officer decides for all plants with the average skill), and promoting someone to another job.

**Lines that a plant runs well.** Peter decided that the people set how large the company gets over months, and not money or customers. Everything is in `handledLines.ts`.

- Any purchase in the economy pays for itself within an hour or two, so no price can carry a hundred hours. Levels of people can. `LINES_BY_LEVEL` and `LINES_BY_SKILL` say what a manager runs well. With more lines everyone there gets less done (`getOverloadWork`), so the total hardly grows and the wages do.
- `PLANTS_BY_LEVEL` says how many plants the manager of the main plant, or the leader of a region, guides well. Otherwise many small plants would get around it. Older plants come first, so a new one never makes them worse, and small ones take less time (`GUIDED_LINES`).
- `usedTo` on a site keeps plants from older saves as good as they were.
- Leaders and managers who order lines count the overload (`getOverloadCost`), and `growFactory` in the balance tool stays within it.
- `npm run balance -- --journey` plays only the company for many hours with someone who looks in now and then, and `CHAPTERS` in `balance/journey.ts` says where a player should be. Measured with a look every half hour, one game each: 14 to 20 lines after 8 hours, 44 to 58 after 30 and 52 to 73 after 45, and it goes on. Before, the whole market was full after 20 to 30 hours. Going 1.5 times over the limit brings a little more, and 2.5 times loses nearly all of the profit.
- To remove it, delete the file, the curves, the constants, `usedTo`, `guidance`, the feature, the topic, the stat, the test and what the compiler then finds.
- With 6 lines at level 1 instead of 3, the first evening keeps moving. Clothing stood still for 70 minutes before.
- Not built yet: the same for subsidiaries of one owner (a rich company can buy as many as it likes), a larger permit for a full plant (cars waited 18 hours for one in a test), going public later (`LISTING_PROFIT_OF_LOAN`), and a use for the money that piles up.

**Big orders.** What only a plant's own manager and floor manager can do (`bigOrder` and `extraShift` in `STAFF_TASKS`). Everything is in `bigOrders.ts` and `factory.bigOrders`.

- A manager finds customers by chance (`BIG_ORDER_CHANCE`) and picks one of a few offers with `decide`. A weak one is tempted by orders that the plant cannot make. Whoever only covers the job gets none.
- Only lines without other work make them. Their size follows what the plant usually sells, never its lines, or lines that nobody needs would earn money without end.
- The result comes once, into the account. It is no part of `getResults`, so neither reports nor the stock price know of it.
- The floor manager looks at the order every `SHIFT_REVIEW_DAYS` and may run an extra shift. It costs wages, mood (`MOOD_SOURCES`) and cleanliness.
- `done` keeps the last results with the part of the floor manager. The section "Big orders" and the line on every tab show them.
- The `big-orders` scenario checks what they bring: little for a weak manager, about a tenth of the profit for a good one.
- To remove them, delete `bigOrders.ts`, `BigOrders.tsx`, its view, the stage, the slice, the two tasks, the feature, the topic, the scenario, the contribution, and what the compiler then finds.
- Not built yet: leaders who count orders when they hire (`getYearlyWorth`), a customer who stays after a good order (`addSales`), items and news about orders, and orders for subsidiaries.

**Talents.** What only a training officer can do (`findTalent`). Everything is in `talents.ts` and `factory.talents`.

- The chance follows the skill of the officer and the number of workers, and takes a training budget (`getTalentChance`). The officer picks one of a few people with `decide`, by skill and born traits.
- A talent is a `FactoryManager` for one job who waits in `getApplicants`. So hiring and learning need no code of their own. The player knows them fully, and they ask for `TALENT_WAGE` of the usual wage.
- Only `TALENT_ROOM` wait at once. That is a decision, and never a loss of someone who works for the player.
- The `talents` scenario checks that they are rare and worth it.
- To remove them, delete `talents.ts`, its stage, the slice, the task, the journal kind, the topic, the scenario and the habit `hireTalents`.
- Not built yet: talents for the leaders of regions or as CEOs (`getJobs`), leaders who hire them (`getKeyCandidates`), and talents who bring a skill line that nobody else has.

**Regions and leaders.** A plant stands in a region from `REGIONS` (`site.regionId`, at home if it is missing). The player picks a leader for each region except home, and the leader does the rest there.

- Peter's rule: the player has full control in the main plant, picks the leaders, and supervises from high up. The people below have their own minds. They can be nudged, never forced.
- `modifiers` of a region count in `getPlantModifiers`, like something that everyone there has learned. Every region needs an upside and a downside.
- A leader is a key person with the slot `leader:<region>` (`getLeaderSlot`). So hiring, learning, letting go and candidates use the normal actions. `factory.regions` holds the leader, the next review and their own luck.
- A leader counts in three ways: their skill in all plants there (`REGION_LEADERSHIP`), their skill tree for the same plants, and their choices.
- What they choose is in `regionStage.ts`. Every `LEADER_REVIEW_DAYS` they fill vacant jobs with `decide`, valued by `getYearlyWorth` with the normal rules, and plan what those people learn. They never let anyone go and never touch the main plant.
- They also order lines and sections of a site (`expand`), with at most `spending` of the company's cash at once, which the player sets. `getLineGain` counts the customers of the next years, so there is no sharp end to what is worth buying. Then what a leader likes can decide the close cases.
- Besides skill, leaders differ in their character (`getLeaderLeanings`, within `LEADER_CHARACTER`) and in what the player asks them for (`mind`, see "Minds and wishes"). Every hire and order is in the journal with the leader's own reason.
- The `region-leaders` scenario checks that large plants need a leader, that a better one is worth more there, and that the best one is too expensive for small plants.
- At home, the manager of the main plant does the same with the task `growHome`, but only once the player sets a `spending` there. So nobody has to click for each section, and the main plant stays the player's own until then. The `plant-growth` scenario checks that a good manager builds about as well as the player, and a weak one worse.
- To remove leaders, delete `regionStage.ts`, their part of `regionView.ts`, `fromLeader`, `LEADER_GRADES`, the tree and the scenario. Regions go on without them.
- The `leader-wishes` scenario checks that wishes change what a leader does, and that none is a mistake.
- Not built yet: leaders who build plants (a step in `reviewRegion`), who replace or promote people, customers and workers per region (`finishWork` and the hiring department), and more regions.

**Building.** A site needs a permit, then materials and time. The permit says how large it may get, and `buildSections` adds as much of it as the player wants, in sections of `SECTION_AREA`.

- Peter's rule: a full industrial plant takes a few hours, and it grows in small steps. So a section opens on its own as soon as it is finished, and lines go in at once. The wait is never for nothing.
- `site.area` is what stands there, and missing for all that the permit allows, as in saves from before. `site.sections` says when each ordered section is finished. Crews build one after the other, but every site has its own.
- The first order is enough for one line, however large it is, and is one piece of work (`getFirstSections`). Otherwise a maker of cars would wait much longer than others for a start.
- How much to order is the decision: each order also pays for cranes and crews (`SECTION_SETUP`), so many small ones cost more, while space that nobody needs costs upkeep. A large permit is cheaper for its size, but its land costs from the first day (`LAND_UPKEEP`).
- A second crew halves the time of an order for twice the price (`CREW_OPTIONS`, switch `extraCrews`). It is worth it while customers wait, and wasted while nobody does. Nothing about it is saved, because `site.sections` only holds when each part is finished. To remove it, delete `CREW_OPTIONS`, `getCrewOptions`, `CrewWay`, the feature, the topic and what the compiler then finds.
- `getSectionOffers` works out what an order costs and could bring. The UI shows only that.
- An upgrade of a site also covers its later sections, which cost more for it.
- `BUILDING_MATERIALS` in `src/data/construction.ts` lists what a site is built from. Their prices of the day change the price of sites and site upgrades, and a shortage makes the work longer (`SCARCITY_DELAY`). Nothing stops a building.
- Who makes a material, or owns a company that does, pays `OWN_MATERIALS_PRICE` and never waits. So the industry `building-materials` helps itself.
- `buildTimeMult` of a skill step makes sites and lines faster.
- The `material-branches` scenario checks that each material earns money.
- To remove it, delete `BUILDING_MATERIALS` and what reads it. Sections go on at their usual price.
- Not built yet: mines that need materials (`MineType.cost`), what the player builds as demand for the materials (`updateProductMarkets`), moving a full site up to a larger permit, and very large projects.

**Working conditions.** `conditions.ts` holds the mood of the workers, cleanliness and what site upgrades do.

- Mood runs from 0 to 1 and is normal at `NORMAL_MOOD`. `getMoodWork` is what it does to the work of each person, and `getQuitRate` says how many quit. They take their training along, and hiring has to replace them.
- A reason for a better or worse mood is one entry in `MOOD_SOURCES`. The UI lists them all. A higher wage, safety or a union would go there.
- Lines make dirt, by space and pace. Dirt costs output (`dirtLoss` of the industry), upkeep and mood. The department `cleaning` hires cleaners by itself, and the hiring manager does that duty.
- Mood and cleanliness move slowly. `settleConditions` shows a company once they have arrived, so an officer can compare options.
- `SITE_UPGRADES` serve the lines on their own site, and `getSiteSlots` counts the space they take. The `site-upgrades` scenario checks that each is worth it in some factories, but not in all.

**Logistics.** A partner ships the goods of a factory (`freight.ts`). Trucks are only a number, worked out from the `transport` part of the recipes.

- The officer books trucks by contract, from `FREIGHT_OFFERS`. The price is fixed on the day it is signed, and booked trucks are paid even if they stand still. What contracts do not cover ships at `SPOT_FREIGHT_PRICE` times the price of the day.
- The price is the one of the good `transport`, so it follows oil, wages and machines, and events reach it by themselves.
- Skill counts twice: `FREIGHT_NEED` sets how many trucks the goods take, and `decide` how well contracts are chosen. Unskilled officers book too many or too few.
- `OUTPUT_EFFECT_SOURCES` in `companyEffects.ts` is for effects that depend on how much is made in the end, such as this one. They cannot limit the output. A company without a factory ships at normal cost.
- Own trucks (`factory.fleet`) cover the need first. The player only sets `limit`, the share of the need that they may cover, and the officer buys them when they beat the best contract over `FLEET_HORIZON_YEARS`. Unskilled officers buy too early, because trucks look great (`FLEET_APPEAL`).
- They are cheaper per year than contracts, but cost `TRUCK_PRICE` first, drivers are paid even without work, and `TRUCK_YARD_ANNUAL` is too much for a small company. Trucks that are needed are replaced as a yearly cost, so the profit is honest. Those above the limit or the need wear out. Nobody sells one.
- `foundLogisticsFirm` turns all own trucks into a subsidiary that makes `transport` (`logisticsFirm.ts`). It is a normal subsidiary after that, so the CEO, the savings and customers from outside need no code of their own. What own trucks ship is not bought from it (`getOwnFreightAnnual`).
- `isOptional` on a department's plan keeps an officer from spending more than `OFFICER_CASH_SHARE` of the cash at once.
- The `logistics` scenario checks that a few trucks lose money, that many pay off, and that a firm is only better with a good CEO.
- To remove the firm, delete `logisticsFirm.ts`, its action, its part of `FreightView` and the box in the tab. Firms in a save go on as subsidiaries.
- Not built yet: trucks for an existing logistics firm, selling trucks, and kinds of trucks (a registry that `getFleetOptions` reads).

**Subsidiaries.** The player's company can take over companies that make one of its inputs, or the same product. They run on the same model as before.

- `takeOverCompany` is paid from the company's own account, never by the firm. `TAKEOVER_PREMIUM` keeps buying and selling again, or buying before going public, from being free money.
- For a company with a stock, `getTender` makes an offer to all shareholders, and `delist` pays them. Each share costs what buying all shares that are left would cost on average. The more of them the game's accounts hold, the more that is.
- Only the trading firm gets less: what selling its shares would bring. It knows of the plan, so with the full price it could buy first and take money out of the company. ETFs get the full price, a small gain for whoever holds them.
- `paidMultiple` limits what a sale brings, or buying stocks that are cheap for their sector would be free money.
- `getExposure` says how much money an account has in each company, also through ETFs. The Subsidiaries tab shows it for rivals and suppliers.
- `management` holds the CEO and the team. The CEO is the only person that the player picks and teaches (`hireCeo`, `sendAsCeo`, `learnCeoSkill`). The rest is only shown. Without `management` a company simply has its `leader`.
- The CEO reviews the team every `TEAM_REVIEW_DAYS` with `decide`, and plans what they learn. `getYearlyWorth` compares teams by the normal rules, so a new effect counts by itself.
- `MANAGEMENT_POSTS` has one `duty` per job, and `getDutySkill` in `management.ts` says how well it is done. A vacant job is done by the CEO on the side. `companyModifiers` of a skill step are combined only by `getManagementModifiers`.
- `groupIncome` on the owner is what subsidiaries earn, what buying from them saves, and what contracts for raw materials bring. It is a negative cost in `companyEffects.ts`, so the account, the reports and the stock price all include it, without any payment of its own. All of it is at normal prices. What today's prices add is in `swing`, which `getResults` counts like every other unusual price.
- `SUPPLY_SAVING` by the CEO's skill sets what a supplier saves its owner. A fixed supplier also limits the quality (`suppliers`), so the player can switch back to the open market with `setSupplier`.
- `setExtraMoney` gives a subsidiary a share of its sales on top (`extraMoney.ts`). It counts as a cost, so the owner pays it by the normal way. The CEO spends what was saved up on one of `EXTRA_USES`, picked with `decide`. `MONEY_WELL_SPENT` says how much of it does what it should. Know-how from courses fades, and a buyer does not pay for it. To add a use, append one entry.
- Subsidiaries have their own random numbers and never change the luck of the market.
- To remove them, delete `subsidiaries.ts`, `management.ts`, `extraMoney.ts`, the view, the tab, the actions, the stage and the three effect sources.
- The `extra-money` scenario checks that a good CEO makes something of extra money and a weak one wastes it.
- The `subsidiaries` scenario checks that a good CEO pays off, and that each branch of the CEO is best somewhere: the talent magnet in a large rich company, the cost cutter with thin margins, the group player in a supplier. `takeovers` checks what buying stocks brings for the money.
- Not built yet: subsidiaries that buy companies, buying only a part of one, shareholders who refuse, several suppliers for one input, and orders of the owner as demand for its supplier.

**Visits in the group.** What only the heads of a subsidiary can do (`costTrick`, `lendTeam` and `shareKnowHow` in `STAFF_TASKS`). Everything is in the two files and `visits` of the company that gets the help.

- Now and then (`VISIT_CHANCE`) a head goes to the owner or to another subsidiary for `VISIT_DAYS`, picked with `decide` by what it is worth there. The CEO never travels, so an empty job loses it.
- Only one visitor of each kind counts at a company. Otherwise many small subsidiaries would make a large one better without end.
- Whoever needs the effect asks `getVisitHelp`. Another kind is one entry in `VISIT_KINDS` in `src/data/groupVisits.ts`, a task, and what it is worth in `VALUES`.
- The luck of each visit follows from the ids and the day, so nothing about it is saved and nothing else changes.
- The `group-visits` scenario checks that better heads save more, and that visits stay a small part of the profit. What teams and know-how bring is too small to show in the money there.
- To remove them, delete the three files, their readers, the stage, `visits`, the tasks, the feature, the topic, the scenario and what the compiler then finds.
- Not built yet: the player asking for a visit (a leaning in `decide`), and visits between plants of the own factory.

**Raw materials and parts.** Goods that are `raw` come from the ground. `getNeed` counts them along the whole chain, so a maker of cars also needs ore. Everything here is in `materials.ts`.

- A `SupplyContract` fixes the price of one of the `SUPPLY_GOODS`, a raw material or a part, for `CONTRACT_DAYS`, for as much as the company needs on that day. It is a bet: the maker's own product gets dearer with its inputs anyway, so a contract pays off when the price rises and costs when it falls. The price holds a part of what is unusual today (`CONTRACT_PRICE_WEIGHT`) plus `CONTRACT_MARGIN`. Small suppliers are cheaper, but the contract ends if one goes bankrupt.
- `signCheapContracts` signs without the player, up to `contractLimit` percent of the normal price. An unusual price passes, so the time to sign is while a material is cheap. Comparing with the price of today lost money, because it signs what is dear. The usual limit is 96%, because 100% only broke even. `contractsSaved` is what all contracts have brought. It never signs for what an own mine makes or will soon, and hands over to the mine when a contract ends.
- A mine is a subsidiary with a CEO, from `MINES`. The player gets a permit (`claims`), then builds it. So who runs it, what it saves its owner and how it is sold needs no code of its own.
- It earns with the price of its material. `mine.left` falls with what it sells, and an empty mine closes. `getSaleValue` counts only the years that are left, and never more than it cost to build.
- `MINE_COST_RISE` makes each further one of a kind dearer, because the best places go first.
- The `mines` scenario checks that each kind pays off without being a money machine, that contracts signed without a look at the price cost a little, and that the rule brings a little.
- To remove it, delete `materials.ts`, its view, tab, registry, stage and actions, and the three fields on `CompanyState`. Mines in a save go on as normal subsidiaries.
- Not built yet: contracts for parts without a `market`, contracts for longer or for less than everything, a buyer who signs them (an officer with `decide`), finding deposits of different size (a roll in `createMine`), upgrades of a mine, events for crops and timber, and mines of rivals that run empty (give them `mine`).

**Goods.** The inputs of a good are its recipe. Once a day its price follows its costs (`passOn`, `delayDays`) and the pushes in `goodsMarket.ts`. A stock only counts `GOOD_PRICE_PERSISTENCE` of an unusual price, because most of it passes. Events push goods with `goodPrices`.

**Departments.** The owner sets a budget, an officer decides, a resource does the work. An officer picks from `getOptions` with `decide`. The skill also reaches `getOptions`, for what a good officer does better than others: `TRAINED_HIRES` and `COURSE_PRICE`. In a factory it comes from `getDutySkill`. A one-time cost of a choice goes in `oneTimeCost`.

**Quality.** A level from 1 without a practical top (`MAX_QUALITY` is a safety net). Once a day `updateQuality` works out what each line makes and who wants it.

- `getLineQuality` is the lowest of the owner's `aim`, the technology and the worst key input plus `QUALITY_STEP`. The result is `line.quality`. `aim` is missing for everyone now, so all make the best they can. A choice of the level goes there, as an option of an officer.
- `getNeeds` says who wants which level: companies what they can make use of, and everyone else evenly from the simplest to one level above the best. `shareOutSupply` lets better products fill in for sold-out ones.
- What comes out is `pressure` per level in `state.goods[id].quality`. Its average over all sales is 0, so quality moves customers and profit between companies and never lifts the whole market.
- A level sells more by `getQualityStrength`: how good it is next to the usual level (`QUALITY_STRENGTH`), and whether buyers wait for it (`WANTED_STRENGTH`). It also changes the price a little (`QUALITY_PRICE`). Keep that small: shortages last long, traders see them coming, and at 0.5 even beginners got rich.
- `reportBreakthroughs` makes the first listed company at a new level news.

**Research.** Every company with someone to lead it has the `research` department.

- `getUsualResearch` follows size and margin, and is already part of `netMargin`. Only the difference costs or saves money (`getExtraResearch`). The owner picks the `effort`: leaders by their boldness, the player with `setDepartmentEffort`.
- `getResearchCost` counts in years of usual research, so size hardly matters: large companies pay a little more (`RESEARCH_SIZE_COST`). Each level is harder than the last, and what others know already is cheaper (`RESEARCH_CATCH_UP`). Better officers pay less (`RESEARCH_SPEED`), and in a factory their skill tree counts too.
- New companies start at `getEntryLevel`, below or at the usual level.
- Measured over 60 years: usual level about 5 after 5 years, 12 after 20 and 23 after 60, with companies from 11 to 31. The input rule has not held anyone back on the open market so far. It matters with fixed `suppliers`.

**Brands.** Every company has a level from 1 to 100. Makers of an `endProduct` have a brand, and everyone else a reputation as a supplier. `BRAND_KINDS` says what each brings.

- Both win customers (`getBrandStrength` in `STRENGTH_SOURCES`). Only a brand changes prices (`premium` in `CompanyEffects`) and can be pushed by marketing.
- A reputation also sets how fast word of mouth brings a factory new customers (`getWordSpeed`, by `word` in `BRAND_KINDS`). So a supplier lives from quality and filled orders, while an end product can use marketing.
- The level moves slowly toward `getDeservedBrand`, which adds up `BRAND_SOURCES`: quality, marketing, filled orders and trust. A new cause is one entry, and the UI shows it by itself. Events hit the level at once with `brandMult`, and it comes back over time.
- The premium compares with `usual`, the average for the same product, so brands move profit between companies and never lift the whole market. A company without `brand` counts as usual.
- Usual marketing is part of `netMargin`, as with research. Leaders pick the `effort` with `decide`, and the player with `setMarketing`. More of it only helps products that are better than usual (`MARKETING_TRUTH`).
- The `brands` scenario compares marketing for a simple and for a good product.
- To remove it, delete the three files, the card, the stage, the action, the scenario, `brand` on `CompanyState`, `brandMult` and the two sources.
- Not built yet: a marketing officer (a department that sets `effort`), brands per product, brands of subsidiaries that sell under the owner's name, and a level of quality that is chosen on purpose.

**Listings.** Stocks join and leave during a game. `ASSETS` and `STOCKS` are only where a new game starts, so engine and UI ask `getMarket(state)`, and `getAssetLabel` for logs that may name a stock that is gone.

- `goPublic` lists an existing company. `delist` takes a stock off the market for a payout per share, and the company goes on. `closeCompany` ends it, and its shares are worth nothing.
- A system that holds or watches a stock needs one entry in `LEAVING_STEPS`. Nothing else knows about it.
- A fund loses what its shares lost, then buys what else fits its `rule`. One without a rule buys the next largest stock, from the same sector if it can. Its price does not jump from the swap.
- A rule such as "an industry" or "the 30 largest" says what a fund holds, each stock by the size of its company. `reviewFunds` looks every `FUND_REVIEW_DAYS` who fits by now, so new companies get in, also the player's, and nobody is preferred. The weights stay right by themselves until someone joins or leaves.
- The `funds` scenario checks that good traders beat every fund.
- Not built yet: funds whose buying moves a price (a force), news that the own company got into a fund, inverse funds of an industry, and a limit for the largest stock in a fund.
- `goPublic` moves no money. The caller does, as `listOwnCompany` shows. `floatShare` is the part of the shares that can be traded, and all of them if it is missing.
- `processFoundings` calls `goPublic` for a background company that is large and sound.
- The player's main company never closes by itself.
- A game starts with more than 170 stocks. The market tab shows some at a time, and an order of its list is one entry in `MARKET_SORTS`, with its number for the row in `SORT_FIGURES`. Lists of assets in a form use `AssetOptions`, which draws them only when the listings change.

**Many companies.** Plan for a thousand and more. Look at all of them once and remember the result, as `getBestOffers` does, and never loop over all companies for each company. Measured on 2026-12-23: 1,000 companies with officers and workers take 4.5 ms per market day and 0.5 MB in the save, 5,000 take 25 ms and 2 MB. Browsers allow about 5 MB.

**Pages.** `getCompanyPage` gathers what anyone can look up, and only reads. A figure is one entry in `FACTS`, and a block on the page is one entry in `SECTIONS` in `CompanyPage.tsx`. `getVisibleStocks` decides who has a page: background companies stay hidden there until they matter. Never show the fair value. An analyst's estimate would be a new fact.

Where the next parts go:

| Part | Place |
|---|---|
| Repairs | A department, and an effect source if it changes the results |
| New effect of a site upgrade | `effects` of `SiteUpgrade`, added up in `getUpgradeEffects` |
| More customers for a full company | Whatever raises `marketAnnual`, such as regions |
| Buying only parts of a company, or a board that fights back | `getTender` and `getTakeoverOffer` |
| Mergers, or a rival's know-how for the owner | An action that changes both companies, or a factor in `getResearchCost` |
| Limited workers per region | A limit in the options of the hiring department |
| Demand of companies for goods | A push source in `goodsMarket.ts` |
| Contracts for all parts | `SUPPLY_GOODS`, and `suppliers` of a product line for the quality |
| Another firm that the player's company builds itself | `createSubsidiary` in `newSubsidiary.ts` |

## Hidden gems and stakes

- An analyst of the firm who covers a sector or everything looks at `SCOUT_SAMPLE` background companies in about `SCOUT_INTERVAL_DAYS`, picks one with `decide` and brings it as a `Find`. The player invests or declines.
- The truth is `lookAhead`: it runs the company ahead with `growCompany`, while the rest of the world stands still. So whatever changes how companies grow counts by itself. It is hidden, and the UI shows only the analyst's guess.
- The trap is `getHype`: sales that shoot up look great, but the team often cannot keep up. Good analysts see through it.
- What an analyst says is one entry in `ARGUMENTS`. Skills that count are in `SCOUT_SKILLS`.
- A `Stake` only says which account owns how much of a company. `updateStakes` looks at the result, so founding, listing and closing need not know that stakes exist. The company gets no money from it.
- `getAskedPrice` uses only what everyone can see. If it followed from the truth, the price would give it away.
- `MAX_STAKE_OF_WORTH` keeps one lucky find from making the firm rich. The `hidden-gems` scenario checks that tips of a beginner lose money and those of an expert pay off.
- Scouting has its own random numbers, so it never changes the market.
- To remove finds, delete `scouting.ts`, its view, slice and stage. Stakes go on without them, and can also be sold by something else later.
- Not built yet: finds for the hedge fund (`canScout` and the actions take the firm), signing a gem as a supplier or buying all of it, a bonus or skill step for scouting (`getScoutSkill`), and a page for a company you own a part of (`getVisibleStocks`).

## Events and journal

- An event in `EVENTS` hits the market, a sector or a company, with a strength and a length. `sectors` limits where it is drawn. An effect with its own `on` hits someone else too, so one event can help a sector and hurt the rest.
- `followUps` lets a story unfold in steps on the same target, such as an affair, then a probe, then a verdict. The balance test counts the follow-ups too.
- People and companies in events are made up. Never use a real person.
- Peter's rule: large events and downturns build up, last and fade over many minutes, and never take half a price within half a minute. An event is strongest after 1 / `EVENT_PEAK` of its length. News about one company takes a `short` time, about an industry or the whole market a `medium` one, and the wider it reaches, the rarer it is.
- `priceMove` is spread over the length of the event. `revenueMult` and `marginMult` last, within `EVENT_COMPANY_RANGE`.
- Good and bad events must cancel out for every stock, or prices drift away. The content test checks it, so add events in pairs.
- `getPendingEventMove` is the hidden truth about what is still to come. Staff may only get an estimate of it.
- `news.ts` turns events and journal entries into news. It never shows the strength, only what an analyst thinks of it. To report another `JournalKind`, add it to `NEWS_KINDS`.
- `startEvent` starts one now, so other systems can make news too. Events drawn by chance wait in `events.upcoming` for `EVENT_LEAD_DAYS` first, and follow-ups are drawn when a story starts.
- `record` in `journal.ts` writes down notable moments. News, missions, achievements and diaries read `state.journal`. Add a `JournalKind` for a new kind of moment. It keeps the last `JOURNAL_LENGTH` entries about the player and as many about the world, so never count lifetime totals from it.

**Decisions during events.** Some large events ask the player one question per world: a falling or rising market in the firm, and more or fewer customers of the industry in the company.

- Peter's rule: a few choices with a real price, and never a chore. No answer changes nothing, so nobody is punished for being away.
- `EVENT_CHOICES` in `src/data/eventChoices.ts` holds questions and options. An option is a `ChoiceEffects`: what counts while the event lasts, and what happens at once. `SITUATION_READERS` in `eventChoiceStage.ts` says what an event means for the player, so new events join by themselves.
- A decision never changes the event or a price. It only changes the player's own people and company.
- `state.eventChoices` holds what is open. The company carries a copy (`eventAnswer`), because `getResults` knows no other state. It is no part of `getLastingProfit`, so nobody can go public with raised prices, and it does not count in AFK mode.
- `CHOICE_PAUSE_DAYS` keeps questions rare. What a decision about prices brought is worked out with and without it, each day.
- The scenarios `event-choices-firm` and `event-choices-company` compare every option with no answer, in two situations each. Differences in the money of the firm are too small to tell from chance. Tried and dropped: letting traders hold cash back or stop trading while the market falls. It cost even weak traders money. Dropped as well: slower lines while people study, because officers then let workers go, and faster learning in the factory, because higher wages came sooner than their use.
- To remove it, delete the three `eventChoice...` files in the engine, the registry, `EventDecision.tsx`, the slice, `eventAnswer`, the stage, the action, `inviteBest`, the feature, the topic, both scenarios and what the compiler then finds.
- Not built yet: questions about single companies, such as a recall (a reader for `company` targets), questions for the hedge fund, and a rule that answers by itself (map point 4.2.5).

## Briefing

- A closed game stands still, and a background tab goes on. So the briefing covers the time since the player closed the last one (`briefing.look`). It opens after `BRIEFING_MIN_DAYS`: in a new visit since that look, and in a background tab since the player left. In an open window it is ready after `BRIEFING_IDLE_SECONDS` without a click, a key or scrolling, so that nothing moves away under the first click.
- It only reads the game. Each part is a list: `FIGURES` for the numbers and `HIGHLIGHT_KINDS` for journal entries, in order of importance. A new system adds one entry. What needs the player is no part of it (see "Overview").
- Highlights come from the journal. News about the wide world (`WORLD_KINDS`) comes dozens of times a minute, so it has a limit of its own, and what happened to the player stays for hours. A new `JournalKind` about anybody in the world goes on that list.
- To remove it, delete the two files, `Briefing.tsx`, the slice, `hydrateBriefing`, `closeBriefing`, `offerBriefing` in `store.ts` and the `BRIEFING_...` constants.
- Peter decided that no time passes while the game is closed. AFK mode takes that place, and its end opens the briefing.

## A game that runs next to other work

Peter's rule: Peter is the standard, with the game open 6 to 8 hours a day on a second monitor and few active phases. So balance everything for somebody who looks in now and then.

- Without a click the game goes on as usual. A break may never ruin anybody: whatever can go wrong slowly needs people who handle it, a limit, or a sensible default. No answer of the player is always a safe answer.
- What is offered to the player waits about half an hour (`CLIENT_STAY_DAYS`), or something as good comes again soon, such as hidden gems. A find keeps its price, so a longer wait would be a free look into the future.
- `startClock` in `clock.ts` runs the loop with a worker, because browsers slow the timers of a hidden page down to one a minute. Measured in Chromium: a hidden page now stays within a second, and before it fell behind by up to three minutes, of which it only caught up `MAX_CATCH_UP_SECONDS`. A browser that puts a tab to sleep or closes it to save memory or energy still stops the game.
- The `unattended` scenario plays two hours without a click.

## AFK mode

- Peter's rule: the player still earns, but nothing that punishes can happen. Only the player starts and ends it, also after a reload.
- Peter's rule: it plays a secondary role. Peter has the game open 6 to 8 hours a day next to other work, and it should go on and be balanced for that. See "A game that runs next to other work".
- `state.tick` stands still, and with it everything that waits for a tick: prices, contracts, events and other companies. So a new system is safe by default, and only what should go on needs an entry in `AFK_STEPS`.
- `AFK_SOURCES` says what each account earns per day. Costs come off first, then `AFK_EARNING_SHARE` counts, and the result is never below 0. A new way to earn money is one entry.
- What traders earn is their own average (`trackPace`), without losses. It moves slowly (`AFK_PACE_DAYS`), or a lucky trade just before a night away would pay for all of it. Money that the player makes by hand does not count, for the same reason.
- Income does not grow with the money it brings, so a long absence never runs away.
- Permits and lines come closer, but arrive only once the player is back.
- The `afk` scenario checks that playing brings more. The firm falls further behind than the company, because its traders also grow with their money.
- To remove it, delete `afk.ts`, `AfkPanel.tsx`, the slice, `hydrateAfk`, the two actions, the scenario and the `AFK_...` constants. `learnAtWork` and `getAverageFees` serve only this.
- Not built yet: bonuses for AFK income (a key in `GameModifiers`), decisions that wait for the player, and automation rules that trade while away.

## News analysts

- What happens is decided by `events.upcoming`. An analyst's skill only sets who hears of it early (`EARLY_NEWS_CHANCE`), how well they judge its strength (`judge`), and who believes a false story (`decide`). The skills that count are in `NEWS_SKILLS`.
- A `NewsTip` is what one person believes about one story. `storyId: null` marks a rumour. The player must never see that, so `getEarlyNews` reads the same for both.
- Someone with one field hears more about it than someone who watches everything (`EARLY_NEWS_REACH`).
- Traders of the same account use tips. The true part is the `tips` signal, and the wrong part is a temptation, through `getRumour`. So a good trader sees through a bad analyst.
- `tips.records` counts how often a person was right, and the News tab shows it.
- Tips have their own random numbers. The `news-tips` scenario checks what they are worth.
- To remove it, delete `tips.ts`, its slice, stage, signal and `getRumour`.
- Not built yet: a skill step or bonus for news (`getNewsSkill`), an automation trigger on a tip, tips about company reports, and rumours that someone spreads on purpose (a tip without a story).

## Decisions

- A stage lists the options with their real value and calls `decide(rngState, options, skill)`. Doing nothing is worth 0. Skill decides how many options a person notices and how far off they judge them, by the curves in `src/data/skillCurves.ts`.
- `judge` is one guess, such as an analyst's price target.
- `temptation` on an option is what it wrongly seems to be worth on top, such as a stock that just ran up. Beginners fall for it, and the best see through it.
- `skill` on an option replaces the person's own, for example where an analyst helps.
- `Leanings` are what a person is drawn to, whatever it is worth. An option says in `leans` which way it goes, and `decide` takes the leanings of the person. Character and what the player asks for are both leanings, joined by `addLeanings`. So the player nudges people and never forces them.
- `picked.reason` says what spoke for a choice most, so that people can tell why they did it.
- Only leaders of regions have leanings so far. `getLeanings` in `minds.ts` is the only place that adds them up, so that no stage knows where a leaning comes from. A new direction is one word in `LeaningId` and its words in `LEANING_WORDS`.
- Everyone who decides uses this: traders, risk officers, office managers, analysts, officers of companies and CEOs. A new kind of leader does too.

## Thinking

- Peter's rule: skill means better thinking, not better luck. It has to be so for everyone in the game in the end, one job after the other. Traders are first.
- `think` in `thinking.ts` knows no job. Clues go in, and an `Opinion` with every step comes out: which clues came to mind (`CLUE_NOTICE`), whether they stopped at what a clue seems to mean at first (`glance`, `CLUE_DEPTH`), how far off they added it up, and how sure they are (`SELF_KNOWLEDGE`).
- `knows` is how much they understand, and `sure` how much they think they do. The gap is what makes a beginner bet everything on a headline. Whoever is honest with themselves trusts a great number less, and trades smaller.
- The luck follows from a `key` and not from `rngState`. So an opinion can be read at any time, also by the UI, never changes the game and is never saved.
- To let another job think: turn what there is to see into `Clue`s, call `think` with a key of the person, the matter and the time, and give the result to `decide` as `belief`. An option without a `belief` is guessed as before.
- For traders, `opinions.ts` does this. Each entry of `SIGNALS` says which skill it takes (`skill`), how rarely people think of it (`hardness`) and what it seems to mean at first (`glance`). A trap such as hype is one entry in `getTrapReader`.
- A closer look (`isStudied`) finds more and errs less, and that opinion lasts `OPINION_DAYS`. A first impression changes after `IMPRESSION_DAYS`. With one length for both, weak traders studied the same bad idea again and again, and a new firm stood still for minutes.
- `getSize` turns an opinion into the size of a trade. This and the number of assets that someone follows (`WATCHLIST_SIZE`) are most of what a great trader earns more than a good one.
- With hardly any of their budget free, a trade has to beat the best new idea and not only idle money (`getBar` in `desk.ts`). So traders swap, and good ones gain by it while weak ones only pay for it. Without it, a trader held on for minutes, because an opinion no longer changes by chance.
- `getThoughts` is what all traders think of one asset, for the Market tab, with the money they would put into it.
- The `skill` scenario and `tests/thinking.test.ts` compare a beginner with a master.
- Not built yet: other jobs than traders.

**Thinking ahead.** The signal `chains` is what prices of today do to a stock later: dear oil, then dearer transport, then less profit for whoever ships a lot.

- `forecastGoods` runs the prices of goods ahead by the same rule as `updateGoods`, without chance. So a new good, recipe or push counts by itself. `getChainMove` says what that does to a stock over the time that traders look ahead.
- At first glance it is nothing (`glance` 0), and few think of it (`hardness`). It adds a chance that a beginner hardly sees.
- `getChain` finds the goods behind it for the story of the trade, and `TradeThought.chain` keeps them.
- Measured: the forecast comes true (stocks move about as far as it says). In the same market, masters who think ahead earn about 0.9% ± 1.1 more a year than masters who do not, and weak traders gain nothing. Whole games with and without it are too different to tell. Compare people within one game for effects this small.
- It costs about 6 ms per market day with 180 stocks. The forecast is shared by all traders. Working it out for a part of the stocks each day would be the first way to make it faster.
- To remove it, delete `chains.ts`, `forecastGoods`, the signal, its entry in `MISTAKES`, `chain`, the topic and what the compiler then finds.
- Not built yet: chains that go through customers, such as a boom in computers that helps the makers of parts, and analysts who think ahead.

**Learning from mistakes.** `reviewTrade` looks at each trade of a trader once it is over. `findMistake` compares what they thought with what was noted as true: the largest part that made them expect too much. A good idea that went another way is no mistake.

- `MISTAKE_INSIGHT` is the chance to see it, by self-knowledge. After a win it is squared, because few people question what made them money. So average traders learn most: beginners make many mistakes but see few, and masters make few.
- `state.mistakes` only counts lessons by person and matter. `getTaughtSkill` and `getTrapLeft` say what they are worth, for that matter alone. It never runs out, and never closes the whole gap to the top.
- The luck follows from the trade, so nothing else changes by it.
- Measured with 24 traders of a skill, 30 lessons in everything against none: about 1% more a year (skill 5, 35 and 50 gain, 20 does not, each ± 1.5 to 2). One to four lessons an hour.
- Another job learns the same way: give it matters in `MISTAKES`, and call it where the result is known.
- To remove it, delete `mistakes.ts`, `src/data/mistakes.ts`, the slice, `mistake` on `DeskTrade`, the feature, the topic, the test and what the compiler then finds.
- Not built yet: mistakes in selling, such as a panic (needs a look at the price some time later), wrong lessons that make someone worse, and mentors who pass lessons on.

## Who helped whom

- Peter's rule: the player must see what just happened, why, and who caused it. Only real numbers count. Never make up an effect to have something to show.
- `decide` also works out what the person would have done with only their own skill and the same luck. `picked.help` says what the help did: `found`, `convinced` or `agreed`. It uses no extra random numbers, so it never changes the game.
- A `Contribution` is one person's part in something that somebody else did. The stage keeps it with what happened, such as `parts` of a trade, and `noteContribution` adds it to `state.influence`, one entry per pair and kind. So it never grows with time.
- An analyst's part in the money is the same share that `creditResult` gives them.
- Another way to help is an id in `ContributionKind`, an entry in `CONTRIBUTIONS` in `src/data/contributions.ts`, and a call where it happens. It can be deleted again: saves drop unknown kinds.
- The line on every tab shows what mattered most in the last `HAPPENING_DAYS`. Another part of the game joins with one entry in `HAPPENING_SOURCES`.
- To remove it, delete both engine files, the registry, `Contributions.tsx`, `JustHappened.tsx`, the slice and `parts`.
- Not built yet: people outside `state.staff` (`hydrateInfluence` and `getTeamwork` look names up there), the risk officer's stops, trades that an analyst talked someone out of (they leave no trade behind), and moments in the factory for the line on every tab.
- In a factory people work all the time instead of making single choices. So `getPersonWork` in `teamWorth.ts` compares the company with and without each person, by the normal rules, and the job card shows what changes. It counts only the traits that the player knows of, or it would give hidden sides away. A new effect is one entry in `WORK_EFFECTS`. Money alone would hide people such as the head of research, whose work pays off later.

## Minds and wishes

- `minds.ts` knows no job. A person has a character, which never changes, and a `Mind`: the wish of the player and trust in the player.
- A wish from `WISHES` is a leaning like any other, times trust. So it nudges, counts more with someone who trusts the player, and never forces.
- Trust moves slowly to what `TRUST_SOURCES` add up to: a free hand raises it, and so does a wish that suits the person. One against their nature lowers it. Each new wish costs a little, or the player would change it all the time. A new reason is one entry, and the UI shows it by itself.
- `explain` turns the reason of a decision into words, and says so when it was the idea of the player.
- To give wishes to someone else, such as a trader or a CEO: put `mind` on the person, pass `getLeanings(character, mind)` to `decide`, let the options say what they lean to, call `followTrust` once per market day, and use `askFor` in an action.
- To remove wishes, delete `minds.ts`, `src/data/wishes.ts`, `mind` on `KeyPerson`, the action, `MindView` and the scenario, and pass the character alone.
- Not built yet: goals in life, friends and rivals (more parts of `getLeanings`), rewards and talks (more `TRUST_SOURCES`), and overruling a decision for trust.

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

To add a new kind of bonus, add the key to `GameModifiers` and `BASE_MODIFIERS`, then use it in the stage it affects and list it in `BONUS_INFO` in `selectors.ts`. An additive key also goes in `OFFSET_KEYS`.

A bonus for a system that is not in the game yet is marked `dormant` in `BONUS_INFO`. No bonus is dormant now.

## Staff

- Skills run from 1 to 99. A role in `ROLES` lists its skills and which count on each scope.
- `getPersonModifiers` combines the perks of one person. Skill tree steps, items in use and born traits are all perks. Read a wage with `getSalary`, never from `salaryPerMinute`.
- A person who is not in the candidate list is valid as long as the archetype exists, so generated people can be saved.
- An analyst raises the skill of traders on the assets both cover. Each asset uses only its best analyst. They get that part of the result when the trade is closed.
- `mandate` holds the limits that the player sets for a person. New limits go there.
- A small team burns out slowly (`closeTeamModifiers`), from `ALONE_BURNOUT` for one person to the normal speed at `CLOSE_TEAM_SIZE`.
- People go for a break by themselves at `mandate.breakAt` and return alone (`onBreak`). So resting people is no chore, and when to do it is something to tune. The `breaks` scenario compares the times. At full burnout they rest by force, for longer. `resting` is the player's own switch. To remove breaks, delete both fields, `getBreakAt`, `setBreakAt`, the feature, the topic, the field on the card and the scenario.
- Salaries take accrued dividends before anything else does. Unpaid costs are a debt that lowers morale, and are settled first.
- The office's `staffSlots` caps hiring. A team can be larger than that only in a save from before offices. Nobody is fired, but hiring waits for room.

## Levels

Levels run to 99 for everyone who learns: the staff, key people in a factory and CEOs. They are the main long-term progress of a person, counted in hours of play: about 2 for level 10, 30 for level 30, 100 for level 50 and 500 for level 99.

- A level is experience, and a skill is how well someone works. No level may switch ordinary work on or off. What opens at a level (`LEVEL_REWARDS` in `src/data/experience.ts`) is something extra on top, and skill only makes it likelier.
- Everything a level does is worked out from the level (`experience.ts`), so all numbers can change without touching a save. The test wants a next reward at every level.
- Skills grow less with each level (`SKILL_GAIN_FADE`), and still stop at the potential. The wage rises by the same sum each time.
- Points: one per level to `EARLY_POINT_LEVELS`, then one every `LATE_POINT_INTERVAL`. They never pay for a whole tree of three branches, so a person stays a choice. A larger tree needs only new steps, and maybe a smaller interval.
- XP comes from time at work and from what happened (`FEAT_XP`): hard days and bad losses teach the most.
- A `studentId` is a lesson. The student learns faster, and the teacher works a little less. It ends by itself once the student has caught up.
- Special moments (`moments.ts`) have their own random numbers. A new one is an id in `MomentId`, an entry in `LEVEL_REWARDS` and a call of `rollMoment` where the work is done.
- The `levels` scenario checks that a higher level is worth more at the same skill. `BRANCH_LEVEL` in the balance tool is the level that can pay for a whole branch.
- To remove moments, delete `moments.ts`, its slice, the rewards and the calls. To remove teaching, delete `studentId` and what the compiler then finds.
- Not built yet: rewards for key people and CEOs (`getRewards` takes a staff role), new kinds of trades or a second field of work by level, hard moments in which experience counts more than skill, a teacher who passes on a skill step, and news about a level (`LEVEL_REWARDS` and the journal's `levelUp`).

## Staff types

- `STAFF_TYPES` in `src/data/staffTypes.ts` lists every kind of employee in all three places: the office, the factory and subsidiaries. It says what each is better and worse at, and which tasks are theirs. Look there before adding a type, because two that do the same are one too many.
- Peter's rule: every type needs at least one thing that only it can do, and each task feeds a system. Such a task is `isSpecial` and belongs to one type, which the content test checks.
- An empty job can be covered, but only the everyday part of it. `isCovered` marks special tasks that whoever covers the job still does today: shipping contracts and the next level. They should become truly special.
- The engine asks `canDo(person, 'trade')` or `findPostHolder(state, 'limitRisk', ...)`, never `role === 'trader'`. So a task can move to another type, or be switched off with `task:scout`, without a change where it is carried out.
- Skill changes the chance and the size of a task, and never switches it on or off.
- Every type has a special task now. A new type without one goes into `WITHOUT_SPECIAL` in the content test until it has.
- To add a task, add an id to `StaffTaskId` and an entry to `STAFF_TASKS`, give it to a type, and ask `canDo` where it is carried out.

**Courses.** Something to decide from the first minutes on: money and tiredness now, for a skill that the player picks. Everything is in `courses.ts`, `src/data/courses.ts`, and `study` and `courses` on `StaffMember`.

- Everyone takes each course once, and it teaches less the more somebody knows. So money never replaces levels, and a rich firm cannot make everyone perfect. Each one costs about ten times as much as the one before, which leaves something to pay for after months.
- The potential still limits every skill. The screen only says "up to", or it would give the limit away.
- Measured: a new firm that takes every course as soon as it can falls behind (`courses`). A team of four at level 20 earns the price of the first three back in about half an hour (`courses-team`).
- To remove them, delete the two files, `Courses.tsx`, both fields, the stage, the action, `getStudyTiring`, the feature, the journal kind, the topic, the scenario and what the compiler then finds.
- Not built yet: courses for people in the factory and CEOs, people who ask for one themselves (`WISHES`), and a course that teaches an ability.

## Posts in the office

- A role with `isPost` in `ROLES` works on everything at once. It has no assignment, and only the best person at work counts (`findPostHolder`). Another post is a role with `isPost`, people in `officers.ts`, a tree, and a line in `POST_REPORTS`.
- The risk officer of an account looks at `RISK_CHECKED_SHARE` of its orders before they go out (`checkOrder`), and refuses what they think is a loss after costs. It is what the job lives from: weak traders lose by trading far too often, and not by putting too much into one stock. With all orders checked, an officer would be a must. `RISK_JUDGMENT_SCALE` and `RISK_CAUTION` also go together with prices, as in "Market model".
- They also limit how much goes into one asset (`RISK_LIMIT`). Every `RISK_REVIEW_DAYS` they may also close one trade with `decide`, if it is bad enough to be worth the costs (`RISK_STOP_BAR`). More often would eat up the money in fees. Large and wild positions count as more dangerous (`RISK_CAUTION`). A bad officer panics after a fall. Nobody may buy the asset again for `RISK_STOP_DAYS`.
- `record` counts the stops that are over, and after how many the price was lower.
- The office manager picks the number of cleaners every `HOUSEKEEPING_REVIEW_DAYS`. Cleanliness changes burnout and morale through the modifier pipeline, as part of the office.
- `USUAL_CLEANLINESS` changes nothing. A team up to `SELF_CLEANING_TEAM` keeps it without cleaners, and a larger one gets dirtier.
- To remove one of them, delete its file, slice, role and people. For the risk officer, also the calls in `desk.ts`. For cleanliness, also the stage, the cost and the modifiers.
- The `risk-officer` and `office-manager` scenarios check this: the first helps weak traders and costs strong ones some of their return. `risk-seat` asks for the risk officer what `office-manager` asks for the other: whether they are worth a seat in a large office, but not in a small one.
- Not built yet: rules of the player for the risk officer (a `mandate`), and investors who like small losses (`MOOD_SOURCES`).

**Seating.** What only an office manager can do (`seatPeople`). Everything is in `seating.ts`, `seatingStage.ts` and `office.seats`.

- Neighbours bring each other more the longer they sit together (`SEAT_CLOSE_DAYS`): an analyst helps the trader beside them more, and whoever has fewer levels in the same job learns faster. Another effect is a function in `seating.ts`, a part of `getMatch` and a line in `getSeating`.
- Every `SEAT_REVIEW_DAYS` the manager looks at one person and picks a neighbour with `decide`. One person at a time, because with all pairs in the list one of them always looks great by mistake. What two have got used to counts against moving them.
- Without an office manager the pairs end, or one could be hired for a minute. One at rest changes nothing.
- The `seating` scenario checks that a better manager finds better pairs. The money it brings is too small to tell from chance.
- To remove it, delete both files, the slice, the stage, the task, the feature, the topic, the scenario, the section in the Office tab, and the two factors in `desk.ts` and `staff.ts`.
- Not built yet: the player asking for a pair (a leaning in `decide`), neighbours who like or dislike each other, and pairs of other jobs (`getMatch`).

## Focus

- Peter's rule: people choose themselves whether they work on one stock, an industry or the whole market, and better people choose better. The player only says what they would like (`suggestFocus`), which is the leaning `asked`.
- `chooseFocus` lets each person look at it again after about `FOCUS_DAYS`. `JUDGES` says for each role what an assignment is worth. A role without an entry has no focus.
- `getIdeas` says what comes to mind: the market, every industry, and single stocks that their desk holds already or that the player asked for. With all stocks in the list, one of them always looked great by mistake, and a larger market made everyone choose worse.
- For a trader an assignment is worth a part of today's best chances (`FOCUS_TODAY`), because they pass, new ones that a wide field brings (`FOCUS_FRESH_CHANCES`), their skill there, the risk of having few shares, and what it costs to move. For an analyst it is what traders learn from them where nobody helps yet, and the chance to find hidden gems.
- `state.focus` holds the wish, the reason and the date. The assignment itself is on the person, so everything goes on without this file.
- Focus has its own random numbers. On loan, the client decides.
- `assignStaff` holds someone on one thing for good. Only tests and the balance tool use it.
- The `focus` scenario compares the choice with staying on one thing. Over 12 years, good traders and specialists choose about as well as the whole market. Weak and average ones stay about 3% a year behind it, because they notice fewer fields, fall for hype and leave an industry before they know it well.
- To remove it, delete `focus.ts`, its slice, stage, action and scenario, `asked`, and the box on the card.
- Not built yet: character that pulls at the choice, and a desk leader who divides the market between people.

## Knowledge of industries

- Someone who works in an industry gets to know it. `state.knowledge` keeps only the days, by person and industry, and everything else follows from them. It has no end (`KNOWLEDGE_DAYS` is half of it), and nobody forgets, so moving on is never a loss.
- It is what a narrow focus is for: the whole market has more chances, and an industry brings contacts and judgment that nobody else has. Watching everything teaches nothing, and leaves little time to use what someone knows (`KNOWLEDGE_USE`).
- `getFieldBonus` is the only place that says what it brings. Skill alone changed nothing measurable, because one industry has few good chances. Contacts do: now and then someone sells a trader what they want to buy, below the price, and further below it the better the trader is (`getContactGain`). The trader does not know before, or they would trade only for that.
- An analyst with knowledge helps more there, by `getResearchStrength`.
- `chooseFocus` thinks `FOCUS_FORESIGHT_DAYS` ahead, or nobody would ever start to learn a field.
- `alone` on an option of `decide` is what they can do without an analyst, so that knowledge never counts as somebody else's help.
- The `knowledge` scenario checks that an expert keeps up with the whole market, but does not run away from it.
- To remove it, delete `knowledge.ts`, `src/data/knowledge.ts`, the slice, the stage, the AFK step, the scenario, the topic, `contact` on `DeskTrade` and what the compiler then finds.
- Not built yet: recruits who bring knowledge along, teaching it to a student, hidden gems and early news that count it (`getScoutSkill`, `getNewsSkill`), news about a new rank (`KNOWLEDGE_RANKS`), and clients who ask for an expert.

## Potential and recruits

- `potential.limit` is the most that any skill of a person can reach. It is fixed when the person is created, never by dice later. `null` means no limit, as for people from old saves. Everyone who learns has one, also in the garage, a factory and a subsidiary, where it follows from the id (`getBornPotential`).
- The limit is hidden. The UI and everyone in the game read `getPotentialGuess`, which always holds the truth and gets narrower with time. `growSkill` is the only place that applies the limit.
- Peter's rule: nobody sees at once who can become great. It takes hours (`POTENTIAL_FULL_DAYS`), counted in `insight.watched`, apart from the days in which hidden perks show. Whoever knows people makes it faster (`getPotentialTalkDays`), and names one rank (`judgePotential`), which can be wrong. That is always the same for two people, or asking again would find the truth.
- Peter's rule: none of the first people of either world can reach the top (`FIRST_PEOPLE_LIMIT`).
- Talent sets how fast somebody learns (`TALENT_SPEED`), so the player can notice a gem before anyone says it. `growSkills` gives what a full skill cannot use to the others, or nobody would ever become a master: side skills alone only gain about 37 points in 99 levels. Someone with the limit 99 ends at 99 and about 88, and someone with 66 at 66 in everything.
- The first time that everyone can see the top rank of somebody is news (`gemShown`).
- What skill is called is only words: `TRADER_STYLES` for traders, and `SKILL_RANKS` for all others.
- `POTENTIAL_RANKS` are only labels, from F to S. Append or move one at any time.
- A price must never follow from the potential, or it gives it away. It follows from the skills that everyone can see.
- `getJobSeekers` lists everyone who can be hired: those of `applicants.ts`, who wait forever, and `state.recruits`, who find another job after a while.
- Peter's rule: nobody important is the same in two games. `STAFF_CANDIDATES` only holds models. `applicants.ts` makes up someone like each of them from `state.seed` and a number: name, skills, potential and born traits. So nothing is saved, and whoever was hired keeps what they were. `APPLICANTS_PER_GRADE` is how many there are of each. More of them make a rich firm stronger, so check the balance.
- One of the first interns can always grow to `DECENT_LIMIT`, further than most, and the game does not say who.
- In tests and the balance tool, `hireLike` of `balance/grades.ts` hires whoever is like a model, and `hireModel` makes them exactly like it.
- Recruits have their own random numbers in `state.recruits.rngState`, so changing them never changes the market.
- Names, skills, prices and the length of a stay are in `src/data/recruits.ts`. Change them at any time.
- Not built yet: a talent for another role (another field next to `limit`), and big moments such as a crash that show more of somebody (a call of `watch`).

## Skill trees

- The skill level says how well someone works, and the tree decides how they work. `SKILL_TREES` in `src/data/skillTrees.ts` has one tree per role of the staff and per job in a factory, made of branches with steps that are learned in order.
- A step is a perk with a `cost`. `modifiers` change the person, `firmModifiers` count for the whole firm while they are at work, and `factoryModifiers` for the factory they work in.
- `skillTree.ts` works for any `Learner`, and `SkillTree.tsx` for any tree view. Each kind of person only needs its own actions, reset price and place to keep the state.
- The last step of a branch is a `mastery`. A plan learns it only after the ordinary steps of all its branches.
- A `fork` in the data is a choice: steps in a row with the same `choice`, of which a person learns one. All ways of a fork cost the same. `getStages` groups them, and `getPaths` lists every way through a branch. Never loop over `steps` to see what someone could learn.
- At a fork a plan goes the person's own way (`getOwnPath`), always the same for one person. Whoever plans for others asks for it too. The player can pick the other way by hand.
- Points stay as rare as before, although the trees grow. More choice comes from more to pick from, not from more power.
- Points are never saved. They follow from the level (`getPointsAt`), less the learned steps, so a deleted step gives its points back.
- No branch may be the best everywhere. Give each a situation in its `description`, and a downside to its strongest steps. The `skill-trees` scenario checks this for traders, and `factory-trees` for a factory. `office-trees` does it for the others in the office.
- A `skillPlan` lists branches, and `followPlan` spends points in that order. `state.skillPlans` holds the plan that new people of a role start with. A person that the player may not control, such as the staff of a subsidiary, only needs a plan that someone else picks.
- Peter's rule: the player spends the points by hand at first, and people learn alone only once the player wants it. `getFirstPlan` is what everyone starts with whom the player hires: the plan for their role, the usual one if `newLearnAlone` is on, or nothing. Whoever is hired by a leader or a CEO always has a plan.
- `getUsualPlan` is the first `USUAL_PLAN_BRANCHES` of a tree. So the first branch in `SKILL_TREES` is the one that suits most people.
- `canLearn` says who waits for the player, and `tabNotes.ts` counts them on the tab. The balance tool starts with `startGame`, where people learn alone.
- `resetSkillBranch` is expensive on purpose, and switches the plan off.

**Skill lines.** One more branch that everyone finds in themselves at work (`SKILL_LINES` in `src/data/skillLines.ts`). It is unknown when hiring, and shows between `LINE_LEVELS`.

- Which line, and when, follows from the id of a person and their job (`skillLines.ts`). So nothing is saved before. Once found, it is written into `line`, and new lines change nobody.
- `findOutLine` is the only place that uses the hidden part. The UI only says that there is something (`hasHiddenLine`).
- `getOwnBranches` is the tree of the job plus the line. Ask it for a person, and `getSkillTree` for a job.
- A line is an extra way to spend the same points, so nobody has to use it. Lines may do what no tree does, such as luck with special moments, or help beyond the own job.
- Whoever becomes a CEO finds another line, because a new job brings out another side.
- The `skill-lines` scenario checks that no line of a trader is a money machine. The other jobs have no such check yet.
- To remove them, delete the two files, `line`, `findOutLine` in the stages, the `lineFound` journal kind, the scenario and what the compiler then finds.
- Not built yet: personnel staff who get a guess of the line early, a price for known lines, news about lines of people in the factory, more than one line per person, and forks for the jobs in a factory other than the manager and the leaders.

## Born traits

The player calls them perks. In the code, a perk is anything that changes how a person works, and a trait is the kind that they are born with.

- Traits never change. They are in `traits` of a person, apart from `perks`, which holds what a person got later: skill steps and items in use. So no reset, new job or full drawer can touch them.
- `getPerks` in `person.ts` puts both together, and every pipeline asks it. Never read `traits` or `perks` for a bonus elsewhere.
- `TRAIT_RARITIES` says how often each rarity is drawn, what it does to the price of hiring, and how long such a person looks for a job. Building a team of people with rare traits is a goal for months, so keep `legendary` rare instead of making it weaker.
- `mythical` traits are blessings: about one in 1,200 of all perks, always hidden, and one of them for each kind of job. Another one is one entry with the theme `blessing`. Measured with 36 pairs in the same markets: the Touch of Midas adds about 1% a year to $60,000, which is within chance, and about $39,000 ± 12,000 (skill 40) or $22,000 ± 19,000 (skill 75) a year in a firm with more money than its traders can handle. In a company, the Crown of Croesus brings the owner 12 to 35% more (`ceo-traits`), and the Fire of Hephaestus makes it worth 1 to 22% more (`factory-traits`). For each job a blessing should beat the best legendary perk, but only a little.
- Two traits with the same `theme` never come together.
- `getKnownTraits` is what the player may see after some days with a person. The UI, news and leaders who hire use only that, and prices what everyone sees on the first day. See "Hidden sides".
- Recruits draw theirs with `drawTraits`. Everyone who is made up from an id, in a factory or as a CEO, gets them from it by `getBornTraits`, so old saves agree with new ones. Only the team that a CEO picks has none.
- `roles` of a trait says who can have it. A trait that does nothing in the present job, such as after `sendAsCeo`, stays and is shown as idle.
- Not every trait has a downside, because its price and rarity are the downside. The `born-traits` scenario checks how much each one is worth for traders, and `factory-traits` for the jobs in a factory. `ceo-traits` does it for the rarest perks of CEOs. The other roles in the office have no such check yet: put pairs of accounts with and without the perk into one world, because it is too weak to see between two games.
- People from before traits existed draw them from their id, so nobody is left without.
- To remove them, delete `src/data/traits.ts`, `traits.ts`, `Traits.tsx`, the three scenarios, the `traits` fields and the `starRecruit` journal kind.

**Hidden sides.** `insight.ts` keeps one number per person: how many days the player knows them. Everything hidden about people only asks for it, so a new secret needs no code there.

- Peter's rule: people say what you want to hear, and only at work you see that someone is bad at it, or a superstar.
- Working together raises the number by one per market day, up to `INSIGHT_FULL_DAYS`. `getShowDay` says when a trait shows. It follows from the person's id, so nothing about it is saved.
- `hideChance` of a rarity says how often a trait is hidden. `isSecret` ones always are, so they may be stronger. A trait that changes the wage never is, because the wage is seen by everyone.
- The price only follows what a person tells. So whoever finds out more than others gets great people cheaply, and that is what HR is for.
- `JUDGES` lists who finds out about people: the HR manager for the trading firm, and the best hiring manager for the factory. Each picks someone with `decide`. A talk is worth many days, by skill, and brings an opinion of what is still hidden, which can be wrong.
- The HR manager also invites one of `INVITE_PICKS` people who ask for a job (`findRecruit` in `recruits.ts`), by skill, potential and all perks. Talks alone were not worth a seat, because few recruits come by. Whoever comes without an HR manager comes by chance.
- How far somebody can grow has a number of its own that takes hours (`watched`). See "Potential and recruits".
- The UI must never show that something is hidden, only how well the player knows a person.
- `hiddenSides` switches all of it off, and then nobody has secrets. To remove it, delete `insight.ts`, its slice, stage and AFK step, the role with its people, tree and traits, `hideChance`, `isSecret`, and the days in `getKnownTraits`.
- Not built yet: the player asking HR to look at one person (a leaning in `talk`), a cheap trial period, HR that warns before someone leaves, and leaders of regions as candidates.
- The `hr-manager` scenario checks that the team gets better people, which pays off only in a long game. `improveTeam` is the player who swaps people for recruits.

## Personal items

- People earn items by what happens to them at work, never by chance and never for money. `PERSONAL_ITEMS` in `src/data/items.ts` names a feat and a goal, and `FEATS` in `items.ts` counts the feats once per market day.
- The staff and everyone who runs the player's factory can earn them. `roles` of an item are roles of the staff or jobs in the factory. `count` of a feat is for the office, `countInFactory` for the factory.
- An item in use is a perk, so it needs no code where it counts. `items` lists what a person owns, and `perks` also has those in use.
- `rarity` is one of `RARITIES` in `src/data/rarities.ts`, which everything with tiers shares. A tier has a name, a colour (`rarityColors.ts`) and `mostChange`, the most that an item may change any single number. So a rare item is a little stronger, but what makes it special is what it can do.
- `isUnique` means there is only one in the world. It becomes free again when its owner leaves.
- `ability` lets a person do something that no number can say. `ABILITIES` names it, and the stage that carries it out asks `hasAbility`. It never names the item, so traits and skill steps can have abilities too.
- Levels open places for items in use (`itemSlots` in `LEVEL_REWARDS`). A new item fills a free place by itself, and `toggleItem` or `toggleKeyItem` lets the player change that.
- Items belong to the person and leave with them. Nobody can pass them on, or hiring and firing would collect them.
- Every item has a downside. A rarer one may bring more, and the rarest only pay off for a master, because it takes years to earn them. The `personal-items` scenario checks those of traders, and `factory-items` those of the people in a factory. The others in the office have no such check yet.
- To remove them, delete `src/data/items.ts`, `items.ts`, `PersonalItems.tsx`, the stage, the two actions, the scenario, `ItemsView`, `itemSlots`, `BIG_WIN`, `BIG_LOSS`, `FULL_DELIVERY`, `CLEAN_PLANT`, and `items` and `feats` on `StaffMember` and `KeyPerson`.
- Not built yet: items for CEOs (call `giveItems` for them, as `awardInFactory` does), items that get better with use (a list of goals instead of one), a sprite per item, a `JournalKind` for news about a new item, and swapping by a plan.

## Stats of a person

Peter's rule: every person has a page with all stats, what each one really does, and where every part of it comes from. The button is on their card.

- `stats.ts` calculates nothing. An entry of `STATS` reads the function that the game itself uses. If there is none, take the formula out of the stage into a function and call it from both, such as `getTalkDays`. Never write a formula twice.
- Sources are found by reading each stat again and again: first for the bare person, then with one more of `getLayers` each time. So new skills, items and perks show up by themselves, and the lines always add up to the value. A new kind of cause, such as a mentor, is one more layer.
- Everything uses `asKnown`, the person without the perks that the player has not found out. Whatever else shows numbers of a person needs it too, or it gives secrets away.
- `tests/stats.test.ts` fails for a skill step, item or perk that changes no stat of its job. Then either it does nothing, or a stat is missing.
- `companyStats.ts` does the same for the player's factory, regions and subsidiaries. There a stat is about the company, so it starts without the person (`withPerson`), when somebody else does the job. A CEO always exists, so theirs starts with a bare one. Stats that somebody does not change are left out, and a new key of `FactoryModifiers` or `CompanyModifiers` shows up by itself.
- The skill tree reads the same page with one more step (`previewStep`), so before and after are always what the page would say.
- To remove the page, delete `stats.ts`, `companyStats.ts`, `StatsWindow.tsx`, `statFormat.ts`, `Preview` in `SkillTree.tsx`, its button, the topic, the test and what the compiler then finds.
- Not built yet: what a new item would change before it is put to use (`previewStep` with its id).

**Proof from real trades.** `proof.ts` shows on the same page what a perk really changed, such as hypes that Cool head kept a trader out of.

- `getDecidingPerks` are the skills, items and traits that change what someone falls for or leans to. After each decision the desk lets the trader decide again with the same luck but without one of them (`noteSearch`, `noteDecision`). It uses no extra random numbers, so it never changes the game.
- It counts only if the choice goes another way, and one story about an asset counts once in `PROOF_SAME_DAYS`. Something they would not even look at counts only if they would still do it after a closer look.
- `state.proof` holds the counts by person, perk and `ProofId`. `PROOFS` in `src/data/proof.ts` has the words. Another kind is one entry there and a line in `findAvoided` or `findCaused`.
- Hidden perks count too, but the page shows them only once the player knows them.
- To remove it, delete `proof.ts`, `src/data/proof.ts`, the slice, the topic, the test, `Proof` in `StatsWindow.tsx` and what the compiler then finds.
- Not built yet: other jobs than traders, perks that change skill, and what the avoided trade would have cost.

## Trading desk

- Peter's rule: the player never buys or sells. People do, and automation rules for now. The buttons in the market tab appear only in dev mode, and `buyAsset` and `sellAsset` stay, because people, rules and the balance tool use them.
- A new game starts without anybody. `FirstHire` offers people like the `INTERNS` until someone works for the firm. They cost nothing and wait forever, so no firm gets stuck. Recruits never have an archetype with `isFirstJob`.
- `findLeftovers` lets traders of the firm sell shares that nobody looks after, such as those from an older save. An active rule keeps what it trades.
- The `interns` scenario checks that a firm can grow from each of them.
- `runDesk` lets a trader pick the one thing that looks best, study it (`DeskLook` in `looks.ts`), and only then decide with fresh numbers whether they really do it. Traders buy with the account's cash.
- Peter's rule: about a trade a minute, held for minutes. A look takes `LOOK_DAYS`, by `LOOK_PATIENCE`, and less while much of the budget is idle, so that a new firm gets going. The card says what they think about.
- What cannot wait goes past the look: news marked `isSudden` in `SIGNALS` that moves more than `SUDDEN_MOVE`, investors who leave, the risk officer and rules of the house.
- `startLook` is the only place that knows how long someone takes. `lookMult` makes a type or a perk faster or more patient.
- `nature` of an archetype is a perk that everyone of this type has (`getPerks`), so a new type is only data: modifiers, an ability and leanings. A type needs something that no other can do and a clear weakness, otherwise make it a trait. The day trader is the only fast one, by `lookMult`, `onTheWire` (small news at once) and a leaning against holding.
- Whatever makes someone hold on or let go is a leaning on the options of `findSales`: `hold` for every trade, and `comeback` for one that has lost money, up to `COMEBACK_LOSS`. Perks bring them with `leanings`, `getNature` adds them up, and the story of a trade says when they decided it.
- The `trader-types` scenario checks that a day trader is another way and not a better one. `trader-nature` does it for the perks.
- These go together, because a trader who trades less has fewer chances: `MEAN_REVERSION_PER_YEAR` and `DESK_HORIZON_DAYS` (how long a chance lasts, which must be several looks), `EVENT_REACH_MOVE`, `POSITION_SHARE`, `ORDER_SLIP`, and `bookLimit`, which replaces speed with larger sums.
- Signals say what is true, `opinions.ts` what the trader makes of it, `ORDER_SOURCES` lists what a trader could do, `decide` picks, and `placeOrder` carries it out with `buyAsset` and `sellLot`.
- A trader only buys what is on their watchlist (`getWatchlist`, by `WATCHLIST_SIZE`). An industry fits, the whole market does not. Without it, every new stock would make strong traders richer. It changes bit by bit, and nothing about it is saved. More of it for a perk would be a key in `PersonModifiers`.
- Peter's rule: the player can see and understand why a trader made a trade, also a bad one. `getThought` notes a `TradeThought` at the moment of the decision: every signal, what was really likely, what the person believed and what they fell for. A position keeps it, and the sale takes it along as `opened`. `tradeStory.ts` only puts it into words, so nothing is made up afterwards.
- An open trade never tells what nobody can know: numbers of signals, false stories, what the trader overlooks and how far off they are. An `isSecret` signal is only told as what the trader believes, or nobody would understand a good one. All of it shows once the trade is over. Whatever nobody decided, such as a house rule, has no thought.
- Not built yet: trades that somebody stayed out of, and what a perk did for a choice (the same luck without the perk, next to `picked.help` in `decide`).
- Signals are forces seen from the other side. A force moves the price, and a signal says how far it still has to go. Traders ignore a force that has no signal.
- `state.desk.positions` only says who looks after which shares. The shares are normal holdings, so dividends and net worth need not know. When a trader leaves, they become the player's.
- A budget is any share of the free cash plus the trader's own positions. So traders share what is there, and none of them can use up the last dollar.
- Within it, a trader stops at the money they handle well (`getHandledMoney`): `bookLimit` of the job, `BOOK_BY_SKILL`, `BOOK_BY_LEVEL` and `bookLimitMult`. This keeps one good trader from making a new firm rich, and a weak one from ruining it. Levels count little on purpose, because the first ones come within minutes. See "Pace of the trading firm".
- With `mandate.stretch` they invest the whole budget, and `strain` lowers all their skills by how much it is too much. It is never free money. The `money-handled` scenario checks all of this, and `rich-firm` what a million needs: experience, because six new traders leave about nine tenths of it idle.
- A clumsy order costs extra, by `execution` (`ORDER_SLIP`, paid in `paySlip`). Luck cannot hide it, so it is what makes low levels felt. To remove it, delete both.
- `TRADER_STYLES` puts the skill curves into words for the trader card. Keep them true when a curve changes.
- The skill curves and `DESK_...` constants were tuned together. `tests/desk.test.ts` checks that more skill makes clearly more money.

## Office and equipment

- `upgradeOffice` moves up one tier at a time. `downgradeOffice` moves down one and returns `OFFICE_REFUND_SHARE` of the price of the office left. Too many people block the move, or a full team could work without rent. Gear without a slot goes to storage.
- `state.office` holds the tier, the owned items with their levels, and the installed ids. Slot usage is derived by `getSlotUsage` and never saved.
- `buyEquipment` buys an item, or the next level of an owned one. Each level in the data states its full effect, not the change from the level before.
- Gear in storage gives no bonus, costs no upkeep and takes no slot.
- `getUpkeepBreakdown` is the only place that adds up running costs. The HUD's overhead coverage uses it too.

## Hedge fund

- The money belongs to investors and lies in the account `FUND_ID`. `state.fund` only holds the terms: units, fees owed and reports. A save that has the account but no slice starts a new record.
- Investors own units. `getUnitPrice` is the fund's worth per unit, so its return does not change when money joins or leaves.
- The fund's traders are normal staff with `accountId: FUND_ID`, and the desk trades for them as for the firm. The player never buys or sells here. `moveStaff` lets people change sides, and their shares stay behind. The fund sells what nobody looks after.
- The fund pays its people's wages. They sit in the same office (`OFFICE_ACCOUNTS`).
- Once per `FUND_QUARTER_DAYS` the firm charges every entry of `FUND_FEES`, investors get a `FundReport`, and `getFlowShare` says how much money joins or leaves. It adds up `MOOD_SOURCES`, which read the reports alone. A new fee or a new reason to join is one entry.
- One person can handle only so much money. For investors and clients it grows with the level (`OTHERS_BOOK_BY_LEVEL`): a beginner handles no more than for the firm, and someone at level 50 six times as much. It was twenty times for everyone once, so an intern looked after half a million after 20 minutes. Without that, a person in the fund would bring the firm far less than at its own desk.
- Investors never bring more than the traders can handle (`getDeskCapacity`), so the team limits how large the fund gets. The first money follows the same rule (`getFundOffer`). It was as much as the firm is worth, and a large firm would have earned fees for money that nobody can invest.
- `getOwed` is what must be paid out. While it is more than the cash, traders of that account sell and pick what goes themselves, even at rest.
- A good person in the fund is missing in the firm. The `hedge-fund` scenario checks that a fund pays off for a firm that gives it some of its people, and that nobody gets paid for an empty one for long.
- Not built yet: several funds (make the slice a record by account id), fund types with their own fees and investors (a registry that `createFund` reads), and single large investors.

## The path of the trading firm

- `FIRM_STAGES` is the long path, and the player's own job changes with each stage. `followPath` moves the firm up once all goals of the next stage are true at the same time. It never falls back, so a bad time takes nothing away.
- A stage opens something new and never locks what was there before. The system that opens asks `hasStage`, so stages know no system.
- `GOALS` reads everything that a stage or milestone can ask for. A new system adds one entry.
- `FIRM_MILESTONES` count only the first time. Reputation is their sum and is never saved. It must stay hard to repeat, or the player would only do the same thing again and again.
- An older save starts at what it has reached, by `catchUp`, without news about it.
- To remove the path, delete `firmPath.ts`, `firmStages.ts`, the slice, the stage, the card, the two journal kinds, and `hasStage` where systems ask for it.
- Not built yet: branches in other regions, reputation that brings better recruits (`updateRecruits`), special desks, and goals that need a history, such as a downturn without a loss.

**Clients.** They come from the second stage on. A `ClientJob` lends one trader to a client, whose money lies in an account of its own (`getClientAccountId`), so the desk trades for it like for every account.

- The trader works alone and with all of the money. Their trades for the firm wait, and `getPositions` only gives those of the account they work with now. The firm goes on paying them (`getEmployer`), and they keep their seat.
- The player chooses whom to send, and nothing else until the end. Otherwise a budget of 0 would be a safe way to get paid. For the same reason every client wants some gain.
- `TERMS` says what clients can ask for, and `CLIENT_TYPES` what each kind wants and pays. How much money a client brings follows from what the firm's best trader handles for others (`size` of the kind), then from reputation. So nobody hands a fortune to a firm of beginners, and clients still matter to a large firm.
- Peter's rule: losing less than the index fund is no win. Every kind wants a real gain. Whoever loses less than a falling market is thanked (`isThankful`): it counts for reputation and nobody waits longer, but nobody pays.
- On a job a trader also invests only what they handle, and the rest stays cash. Whoever has the ability `overreaches` invests all of it, with the strain that this brings.
- A disappointed client costs time: the next one takes `CLIENT_DISAPPOINTED_DAYS` longer.
- They have their own random numbers, and stand still in AFK mode.
- While a job runs, the Clients page explains the result with `getJobProgress`. It only reads.
- The `clients` scenario checks that clients are worth it with good traders and not with weak ones.
- To remove them, delete the three files, `src/data/clients.ts`, the slice, the stage, the two actions and `finishJob`, their part of the tab, and the client functions in `accounts.ts`.
- Not built yet: clients who come back, clients for a whole desk, and a leader who picks clients without the player.

## Rescue loan

- A firm with nothing left gets one loan per game. Everything about it is in `src/engine/rescue.ts`, the `rescue` slice and the `RESCUE_...` constants.
- Gear and the office refund count as money, so the player uses those first.
- It is paid back only from what the firm is worth above `RESCUE_REPAY_FROM`, so paying it back never makes the firm broke again.

## Market regimes

- `REGIMES` in `src/data/regimes.ts` is a cycle: each regime names the next. It sets a drift and a volatility multiplier for all stocks, and how much all companies can sell.
- Drift times average length should cancel out over a full cycle.
- `state.macro.shiftTick` is the hidden truth. Rules and the UI must go through `getRegimeForecast`, which shows a shift only within `macroLeadTimeTicks`.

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

## Automation

- Rules are checked every `AUTOMATION_CHECK_INTERVAL_TICKS`, divided by `automationTickSpeedMult`. Cooldowns count normal ticks.
- `planRule` decides without acting. The engine and the status badges both use it, so they cannot disagree.
- A rule is a rule of the house. Its `target` is everything, an industry, one asset or the trades of one trader (`RuleTarget`). Another kind of target is one more scope there, in `isInTarget`, `isValidTarget` and `getTargetOptions`.
- `getLots` lists what a rule could sell: shares that nobody looks after, and each trade of a trader on its own. A rule sells all that meet the condition at once, but buys only one thing per check.
- A trade of a trader is closed by `closeByRule`, so it counts in their record and their log like any other. Free shares go through `buyAsset` and `sellAsset`. Each asset is traded by at most one rule per check.
- After a rule that sells in fear (`KEEPS_OUT`), nobody buys the asset again for `RISK_STOP_DAYS`, by `forbid` of the risk office. Otherwise a trader would buy it back the next day.
- A rule never tells a trader what to buy, because people decide that themselves. A trader who left is no error: the rule then has nothing to do.
- The `house-rules` scenario checks that the ready-made rules do not ruin anyone.
- Not built yet: rules for the hedge fund in the UI (the engine has `accountId`), and traders who dislike a strict house (a `TRUST_SOURCES` entry once they have a `Mind`).
- Thresholds and sizes are stored in the unit the player sees: whole percents, dollars, days or shares.
- A regime rule acts once per regime (`lastRegimeTick`). Once the next shift is in sight, the current regime no longer counts.
- `sweepableDividends` of an account collects dividends paid as cash, only while a sweep rule is on.

## Browser and desktop app

- There is one game. Vercel builds `main` for the browser, and `desktop/` puts the same `dist` into an Electron window. Never write a feature for only one of them.
- `window.alphaDeskApp` is all that the app offers the game, and `preload.cjs` is its only source. It holds `saves` for now. Everything else must work without it. More of it, such as Steam achievements, would be one entry there and one place in `src/` that reads it.
- Electron, because it is the only one that lets a minimized or covered window run at full speed on Windows (`backgroundThrottling: false`). Tauri has no such switch there. `desktop/check.js` tests this with the packaged app.
- The page therefore never counts as hidden in the app, so `visibilitychange` does not tell when the player looks away. The briefing goes by the last click instead.
- A save in the app is a file in `%APPDATA%/Alpha Desk/saves`. The one from before the last start is next to it, as `.previous`.
- The window behind `Save / Load` (`SaveWindow.tsx`) moves a game between the two, as a text file or as text to copy. They are separate copies after that.
- The version in the header and its time come from git (`buildInfo.js`): every merge to `main` raises the number by one, so never raise it by hand. That needs the whole history, which `VERCEL_DEEP_CLONE` on Vercel and `fetch-depth: 0` in the workflow bring. Without it only the time shows.
- To release an app, raise `version` in `desktop/package.json`. The workflow `desktop.yml` builds and checks it on Windows, and puts the installer on the releases page once it is on `main`.
- The app loads nothing from the internet (`CONTENT_POLICY`). A font or a service from outside would need an entry there.
- To remove the app, delete `desktop/`, the workflow and two scripts in `package.json`, and use `localStorage` in `save.ts` again.
- Not built yet: updates that install themselves (`electron-updater`, which needs a public place for the installers), a signature that stops the warning of Windows, and saves that follow the player by themselves.

**Speed.** Measured on 2026-12-23, per second of play in milliseconds: 29 with 226 companies in year 20, 43 with 1,000 and 66 with 2,000. Most of it is the one tick per day that all companies share. That tick took at most 37, 69 and 99 ms. Below about 50 nobody sees it.

- First split the work of the day over its 20 ticks, since a stage can take a part of the companies each time. Move the game to a worker when that is not enough: `GameStore` is the only place that would change, because actions are plain functions and `GameState` is plain JSON. Each snapshot is then copied to the page, so send less than everything.

## Changelog

Peter's rule: the player can read what changed in the version they play. The version at the top opens it.

- Every pull request that changes something for the player adds one file to `src/changelog/changes/`, with a name of its own such as `big-orders.md`. The first line is `# ` and what is new, and up to three lines with `- ` say more. A refactoring or a balance tool needs none.
- Write for a player who knows no code: what they can do or see now, in short sentences. Say `Fixed:` for a repair.
- Never write a version or a date. `buildInfo.js` asks git when the file came to `main`. Correcting a file later keeps its version, and renaming it does not.
- `history.ts` holds what came before that, and nothing is added to it.
- Not built yet: a sign that there is something new since the last visit (needs the last version seen, next to the save), and kinds of changes to filter by (a word in the file, read by `parseChange`).
- To remove it, delete `src/changelog/`, `ChangelogWindow.tsx`, `tests/changelog.test.ts`, and `dates` and `changes` in `buildInfo.js`.

## Map of the game

Peter's rule: one page shows everything in the game and every wish for it, and it is always up to date. Peter talks about points by number, such as 2.3.1. It is `/map.html` next to the game, so every merge puts the newest one online.

- `map/points/` has one file per big part. A point is one entry with its number, and its place follows from the number alone. Append new ones at the end of their group.
- A number never changes and is never used twice. When a point is gone for good, delete it and add its number to `RETIRED` in `map/map.ts`.
- `is` says how far it is: `game`, `building`, `planned` (agreed or asked for) or `idea`. Every pull request sets it for what it starts or finishes, and adds what it leaves for later.
- `wish` marks what Peter asked for. Add every new wish on the day it comes, also if nobody builds it yet. Never mark a proposal by Claude as a wish.
- Words come from the wiki with `topic`, and lists from the registries with `topic`, `group` or `entries`, so they stay true by themselves.
- `review` says where the player only watches or clicks without a reason, with a suggestion. Delete it once that is fixed.
- `map/next.ts` is the list of what gets built next, in Peter's order. Delete what is finished, and change it whenever the order changes.
- `tests/map.test.ts` fails when a feature, tab, topic or group of switches has no point.
- `src/` never imports from `map/`. Whoever can open the game can also open the map, so think of that before the link is shared.
- Not built yet: the dev board (5.4.4), which would show the switches and balance results by the same numbers.
- To remove it, delete `map/`, `map.html`, its test, `input` in `vite.config.ts` and `map` in `tsconfig.json`.

## Hints and wiki

Peter's rule: everything gets a hint on hover and a page in the wiki that also tells the idea behind its calculation. Both read the same `Topic` in `src/help/`, so a new feature adds its topic in the same pull request.

- A topic needs a `title` and a `short` text of at most 160 characters, which is the hint. `more` is what else to know, `sums` the idea behind the numbers, `list` everything of a registry, and `now` values of the running game.
- Texts take their numbers from `config.ts` and the skill curves (`atSkills`), and never repeat them by hand. Names and descriptions come from the registries with `list`. So nothing goes out of date.
- `tab` names where it is shown. A topic without its tab in the game is hidden, and so is one whose switch in `needs` is off, such as `feature:clients`. `onlyOn` does the same for the entries of a `list`. The tests want a topic for every feature and every role.
- To show a hint, use `<Term id="...">` around a label, or `help="..."` on `Fact`, `Meter` and `Section`. On a button use `hint('...')` or `topicHint('...')`. Never use `title`, because it does not work on touch screens and by keyboard.
- `HintLayer.tsx` shows them all. By touch a tap opens the hint, or a long press where a tap already does something.
- To remove a topic, delete it. The type check names every `<Term>` that still asks for it.
- The engine never imports from `src/help/`.
- Not built yet: hints that open by themselves for new players (a list of topics, and what the player has seen), and topics that are hidden until the player gets that far (a check of the state next to `tab`).

## Balance tool

`npm run balance -- [scenario ...] [--games n] [--years n]` plays whole games with the real `runTick` and prints a Markdown report. `--list` shows the scenarios. Run it before and after a balance change, and put both tables in the pull request.

- A `Scenario` asks one question. It compares `variants`, lists its `measures`, and its `checks` say what good balance looks like. `SCENARIOS` in `balance/scenarios/index.ts` is the only list, so a scenario is one file and one line.
- A variant is a starting state, plus an optional `player` that acts once per day and a `world` that bends the rules. A player is a list of habits from `players.ts`, which use normal actions.
- A new number to watch is a `Measure` in `measures.ts`. A new system usually needs one habit and one scenario.
- `strategies` and `strategies-rich` compare whole ways to play. `tests/together.test.ts` plays with every system at once. Give both the habit of a new system.
- All variants play the same seeds. `UNCLEAR` means that chance could explain the result, so use more `--games`.
- Build variants from the registries, such as `STAFF_CANDIDATES`, so that new content is measured without a change here. People come from `getJobSeekers`, which includes recruits.
- The limits in the checks are opinions about good balance, not rules. A `PROBLEM` never fails `npm test`.
- `src/` never imports from `balance/`. Only `run.js` knows Node. To compare two saved reports by machine, add an output format next to `formatReport`.

## How to add things

**Tab.** Append to `TABS` in `src/data/tabs.ts` with its `worlds`, and add its screen to `SCREENS` in `src/components/screens.tsx`. To remove one, delete both, and what the compiler then finds. A subtab is an entry in `pages` of its tab and a function in its `<TabPages>`.

**Feature.** Append it to `FEATURES`, then ask for it as described in "Switches". A new registry gets a word in `SwitchKind` and a group in `SWITCH_GROUPS`.

**Stock.** Append one line to `LISTED_STOCKS` in `src/data/stocks.ts`. It needs a sector from `SECTORS` and a `product` from `GOODS`. The logo comes from the sector until `public/sprites/assets/<id>.png` exists. Keep small, wild and calm ones in every sector, and raise `COMPANY_ROOM` and `LISTING_ROOM` with many new ones. Older saves get it on load, with buyers of its own (`bringBuyers`).

**Fund.** Append a line with its `rule` to `FUND_LISTINGS` in `src/data/funds.ts`. For a new kind of rule, extend `FundRule` and `chooseMembers`. A new sector gets its fund by itself. Only a fund that always holds the same stocks goes in `ETFS` in `src/data/assets.ts`, with its sprite and `constituents` with weights that sum to 1 and refer to stocks only, not other ETFs. There, `inverse: true` makes it rise when they fall. `dividendYieldAnnual` is before the expense ratio. Nobody buys a fund whose switch `fund:<id>` is off. Existing saves pick the asset up on load. Never rename or delete a shipped id, because players would lose that holding.

**Facts about what a company makes.** `getMainGood`, `getSector` and `getGoodName` in `goods.ts` are the only answers. Never sort the lines or look the industry up yourself.

**Good.** Append to `GOODS` in `src/data/goods.ts` with its recipe, and `endProduct` if people buy it, then use it in other recipes or as `product` of a stock. To remove one, take it out of all three.

**Industry, site or factory manager.** Append to `INDUSTRIES`, `SITE_TIERS` or `MANAGER_GRADES` in `src/data/`. A new industry needs its start in `SMALL_BEGINNINGS`. The good of an industry must exist. If it is no `endProduct`, the industry is a supplier start by itself, with a reputation instead of a brand. Never rename or delete a shipped industry or site. Managers can go.

**Place, tool, customer or kind of helper in the garage.** Append to `STARTUP_PLACES`, `STARTUP_TOOLS`, `STARTUP_CUSTOMERS` or `HELPER_TYPES` in `src/data/startup.ts`. Never rename a shipped place. The others can be deleted at any time.

**Branch of an industry.** Append to its list in `src/data/industries.ts`, such as `COMPUTERS`. It also needs its start in `SMALL_BEGINNINGS`. The good needs a `market` in `GOODS`, and events with `goodBuyers` in pairs. To give another industry branches, set `branches` with its present product first. Never rename or delete a shipped one.

**Region or leader.** Append to `REGIONS` or `LEADER_GRADES` in `src/data/regions.ts`. Never rename or delete a shipped region. Leaders can go at any time.

**Wish.** Append to `WISHES` in `src/data/wishes.ts`. One can be deleted at any time.

**Mine, farm or other source of a raw material.** Append to `MINES` in `src/data/mines.ts`. The good must be `raw`. One can be deleted at any time.

**CEO or job in a subsidiary.** Append to `CEO_GRADES` or `MANAGEMENT_POSTS` in `src/data/management.ts`. A job needs a tree in `SKILL_TREES`, and a new duty is read with `getDutySkill`. Both can be deleted at any time. For a new kind of skill effect, add a key to `CompanyModifiers`, `BASE_COMPANY_MODIFIERS` and `COMPANY_BONUS_LABELS`.

**Key person or job in a factory.** Append grades to `KEY_GRADES` or a job to `KEY_POSTS` in `src/data/keyPeople.ts`, with a `scope` and a duty that no other job has, and give the job a tree in `SKILL_TREES`. For a new kind of duty, extend `FactoryDuty` and read it with `getDutySkill`. A job can be deleted at any time.

**Course.** Append to `COURSES` in `src/data/courses.ts`. One can be deleted at any time.

**Rank of knowledge.** Append to `KNOWLEDGE_RANKS` in `src/data/knowledge.ts`. One can be deleted at any time, except the first.

**Stage, milestone or client.** Append to `FIRM_STAGES` or `FIRM_MILESTONES` in `src/data/firmStages.ts`, or to `CLIENT_TYPES` in `src/data/clients.ts`. Never rename a shipped stage. The others can be deleted at any time. For something new to reach, add an id to `GoalId` and an entry to `GOALS`. For a new wish of clients, add a key to `ClientTerms` and an entry to `TERMS`.

**Name of a new company.** Append to `NAME_STARTS` or `NAME_ENDS` in `src/data/companyNames.ts`.

**Site upgrade.** Append to `SITE_UPGRADES` in `src/data/siteUpgrades.ts`, with a downside. One can be deleted at any time.

**Department.** Add its id to `DepartmentId` and an entry to `DEPARTMENTS` in `src/engine/departments.ts`. To remove one, delete both.

**Shipping contract.** Append to `FREIGHT_OFFERS` in `src/data/freight.ts`. One can be deleted at any time.

**Worker tier.** Append to `WORKER_TIERS` in `src/data/workers.ts`. A save turns workers of a deleted tier into newly hired ones.

**Staff.** Append models of people, with their `potential`, to `INTERNS`, `TRADER_CANDIDATES`, `ANALYST_CANDIDATES` or `OFFICER_CANDIDATES` and job types to the archetype arrays beside them. Skill bonuses are in `SKILL_BUFFS` and scope weights beside it, in `src/data/staff.ts`. An intern also needs `INTERN_STORIES`. Never rename or delete a shipped id. For a new role, add its id to `StaffRole`, its skills to `StaffSkill`, an entry to `ROLES`, and labels and buffs in `src/data/staff.ts`. Every role and job also needs an entry in `STAFF_TYPES`. Then write what it does in a stage, which asks `canDo` for its task.

**Something traders react to.** Append to `SIGNALS` in `src/engine/signals.ts`, with its lesson in `MISTAKES`. For something new they can do, such as selling short, add an `OrderSource` to `ORDER_SOURCES` in `src/engine/desk.ts` and carry it out in `placeOrder`. Both can be deleted again without touching anything else.

**Skill step or branch.** Append to a tree in `src/data/skillTrees.ts`. Both can be deleted at any time. For a new kind of effect, add a key to `PersonModifiers`, `BASE_PERSON_MODIFIERS` and `PERSON_BONUS_LABELS`, then use it where it counts. For a factory, that is `FactoryModifiers`, `BASE_FACTORY_MODIFIERS` and `FACTORY_BONUS_LABELS`. A new role or job gets its tree in `SKILL_TREES`, and a job also its situations in the `factory-trees` scenario.

**Skill line.** Append to `SKILL_LINES` in `src/data/skillLines.ts`, with the jobs that can have it. One can be deleted at any time, and whoever had it finds another one.

**Something that opens at a level.** Append to `LEVEL_REWARDS` in `src/data/experience.ts`. For a new kind of reward, add a field to `LevelReward` and read it in `experience.ts`. An entry can be deleted at any time.

**Personal item.** Append to `PERSONAL_ITEMS` in `src/data/items.ts`, with a `rarity` and a downside. For something new to count, add an id to `FeatId` and an entry to `FEATS`. An item can be deleted at any time.

**Special ability.** Add its word to `AbilityId` and an entry to `ABILITIES`, put it on an item, trait or skill step, and ask `hasAbility` in the one place that carries it out. **Tier of rarity.** Add its word to `Rarity`, an entry to `RARITIES` and a colour.

**Type of trader.** Append to `TRADER_ARCHETYPES` in `src/data/traders.ts` with its `nature`, and to the `trader-types` scenario. Never rename or delete a shipped id.

**Born trait.** Append to `TRAITS` in `src/data/traits.ts`. A trait can be deleted at any time.

**Event.** Append to `EVENTS` in `src/data/events.ts`. An event can be deleted at any time. News about it stays readable.

**Decision during an event.** Append an option or a question to `EVENT_CHOICES` in `src/data/eventChoices.ts`, with a price and a case in which it is wrong. For a new kind of effect, add a field to `ChoiceEffects`, its words in `eventChoiceView.ts`, and read it where it counts. Both can be deleted at any time.

**Office or equipment.** Append to `OFFICE_TIERS` (cheapest first) or `EQUIPMENT` with its `modifiers` and a price from `goalPrice`, and add its sprite. Never rename or delete a shipped id. Do not give an item only dormant bonuses, because buying it would do nothing.

**Automation rule.** Append a ready-made rule to `RULE_TEMPLATES` in `src/data/automation.ts`. For a new trigger, extend `RuleTriggerType`, describe it in `TRIGGERS` and measure it in `readTrigger`. For a new way to size orders, extend `RuleSizingMode`, `SIZING_MODES` and `sizeBuy` or `sizeSell`. Never rename a shipped trigger or sizing mode.

**Explanation.** Append a topic to the file of its group in `src/help/`. See "Hints and wiki". A new skill also needs its line in `SKILL_NOTES`, and a new role a topic with its id.

**Sprite.** Append to `SPRITES` in `src/data/sprites.ts`, put the file in `public/sprites/`, and render `<Sprite id="..." state="active" size={48} />`. A missing file shows a badge. Sizes are in `public/sprites/README.md`.

**State slice.** Add it to `GameState` and give it a default in `createInitialState` or keep it optional. Old saves then need no version bump. Validate it in `hydrate` in `save.ts`.

**Field on something that is saved.** Add it to the type and to its function in `save.ts`. `complete<T>` makes a forgotten field a type error, also an optional one, so use it for every type with optional fields or defaults.

**Old saves for the tests.** `tests/saves/` holds saves of real games from earlier versions, and `saves.test.ts` loads each of them. Never change one. After a new system, add a save of a game that uses it. A new registry whose ids are in a save goes in `REGISTRIES` there, which checks that its entries can be deleted.

**Changed save shape.** When existing data is renamed or restructured, raise `SAVE_VERSION` by 1 and add the step to `MIGRATIONS`, keyed by the old version. Never edit a migration that has shipped. An unreadable save is copied to `alpha-desk:save-backup` before a new game starts.

## Git

- Work on a short-lived branch: `feat/...`, `fix/...` or `chore/...`. Keep `main` playable.
- Use Conventional Commits, such as `feat: add trader hiring`. One logical change per commit, and explain why in the body when it is not obvious.
- Run all checks before committing, and review `git diff --staged`.
- Add a file to the changelog if the player will notice the change.
- Bring `map/points/` up to date: what is new, what is finished and what is gone.
- Right before a merge, merge the latest `origin/main` into the branch, then run `npm run build` and `npm test` on that with a clean `git status`, and wait for the `build` check on GitHub. Check the balance of whatever changes numbers. If `main` moves meanwhile, start again: two branches that each pass alone can break the build together.
- After a merge, check that the production deployment of `alpha-desk` on Vercel is ready. If it failed, fix that before anything else, because players only get the newest version from there.
- Keep balance changes apart from engine changes.
- Never commit `node_modules`, `dist`, `.env` or secrets. Commit `package-lock.json`.
- Never force-push `main`.
