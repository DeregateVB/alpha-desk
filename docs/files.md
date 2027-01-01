# Files

What each file is for. Search it instead of reading it: `grep -i "scout" docs/files.md`.

| Path | Purpose |
|---|---|
| `src/types/` | Types only, one file per part of the game. `game.ts` passes all of them on, so import from there |
| `src/data/` | Registries and tuning constants |
| `src/data/jobs.ts` | Groups of jobs, such as everybody in the office, for perks, items and skill lines |
| `src/data/pace.ts` | How long things take in the whole game. See "Pace" |
| `src/data/money.ts` | What goals cost in the whole game. See "Prices of goals" |
| `src/engine/tick.ts` | Runs the stages in order |
| `src/engine/market.ts`, `dividends.ts`, `staff.ts`, `upkeep.ts` | Working stages |
| `src/engine/realTime.ts` | Turns market time into the real time that the player sees |
| `src/engine/desk/` | What a trader knows (`trader.ts`), could do (`options.ts`), how shares are bought and sold (`orders.ts`), how any plan is carried out (`carryOut.ts`), several thoughts at once (`sideLooks.ts`), calls and puts (`optionOrders.ts`: when a trader wants one, buying, giving back and running out), and short codes for why they did something or nothing (`passes.ts`), which only tools read |
| `src/engine/options.ts` | What calls and puts are worth, who has which, and how much of the limits is in use |
| `src/engine/desk.ts` | Trades that traders make on their own, called by `processStaff` |
| `src/engine/secondThoughts.ts` | How much a trader hesitates to sell what they just bought, to buy back what they just sold, or to study again what they just left, and when they settle for less |
| `src/engine/looks.ts` | How long a trader studies something before they decide |
| `src/engine/tradeStory.ts` | Why a trade was made, told from what was noted at that moment |
| `src/engine/moves.ts` | What moved a price lately, funds included |
| `src/engine/handledMoney.ts` | How much money a trader handles well, for the firm and for others |
| `src/engine/watchlist.ts` | Which assets a trader follows closely enough to buy, and which outside their field once it has nothing for them |
| `src/engine/peers.ts` | How a stock looks next to its rivals, and doubts about crowded ones |
| `src/engine/tags.ts` | Tags of companies and fields, and how far from home a purchase is (`src/data/tags.ts`) |
| `src/engine/homes.ts` | Home cities of companies and people (`src/data/homeRegions.ts`) |
| `src/data/listStock.ts` | Turns a line of a stock list into a stock |
| `src/data/stockLists/newIndustries.ts` | The 120 stocks of the six newest industries |
| `src/engine/finder.ts` | "Find": the list of all places, and the search for people, stocks and words |
| `src/engine/focus.ts` | What traders and analysts work on, which they choose themselves |
| `src/engine/advice.ts`, `adviceStage.ts`, `adviceView.ts` | What analysts do with their time: whom they help and how much they dig, how they decide it, and derived values |
| `src/engine/experts.ts` | Traders who settle in the industry they know best: their nature, their favourite industry, and what being an expert brings |
| `src/engine/fieldClimate.ts` | How well an industry is doing next to the others |
| `src/engine/knowledge.ts` | How well people know the industries they work in, and what that brings |
| `src/engine/signals.ts` | What there is to know about an asset before trading it |
| `src/engine/positions.ts` | Which shares a trader looks after, and which are the player's |
| `src/engine/depot.ts` | The depot: all shares of an account with who holds them, and the curves of how they did |
| `src/engine/riskOffice.ts` | The risk officer: which trades to close, and what may not be bought again for a while |
| `src/engine/watching.ts`, `watchingStage.ts`, `watchingView.ts` | Whom the risk officer watches, how they decide it, and derived values |
| `src/engine/hrTime.ts`, `hrTimeStage.ts`, `hrTimeView.ts` | What an HR manager does with their time: new people or the own team |
| `src/engine/officeTime.ts`, `officeTimeStage.ts`, `officeTimeView.ts` | Whom the office manager looks after, what they do for breaks and the rent |
| `src/engine/gearShopping.ts` | Buys gear by itself, within a budget. What the player can wish for is in `src/data/gearShopping.ts` |
| `src/engine/housekeeping.ts` | How clean the office is, and how many cleaners the office manager hires |
| `src/engine/seating.ts`, `seatingStage.ts` | Who sits together and what it brings, and how the office manager decides it |
| `src/engine/staffTasks.ts` | Which type of employee does what |
| `src/engine/staffMember.ts` | Facts about one person, shared by stages, actions and UI |
| `src/engine/rooms.ts`, `roomStage.ts` | Rooms of large buildings: what is beside what, what a place does, and how people pick a desk. The rooms are in `src/data/rooms.ts` |
| `src/engine/eyes.ts`, `eyeStage.ts` | Pictures from above: what a source sees of a company, and what it brought. Sources and levels are in `src/data/eyes.ts` |
| `src/components/numberStyle.ts` | How large numbers are written, which the player picks in the menu |
| `src/engine/office.ts` | Facts about the office and gear: seats, slots, levels, resale, and where the firm could move |
| `src/data/gear/` | Gear by theme. `levels.ts` turns steps into levels with prices |
| `src/data/gearSprites.ts` | Pictures of the gear there, and of the offices beside the road |
| `src/engine/accounts.ts` | Separate pots of money |
| `src/engine/reserve.ts` | Cash that traders and rules leave alone |
| `src/engine/savings.ts`, `savingsStage.ts`, `savingsView.ts` | What the player saves for, buying it, and derived values |
| `src/engine/goalKinds.ts`, `companyGoals.ts`, `firmGoals.ts` | What each world can save for |
| `src/engine/companySpenders.ts`, `firmSpenders.ts` | Who may spend the money of each world without asking |
| `src/engine/worth.ts` | What an account has, stakes included |
| `src/engine/scouting.ts`, `scoutingView.ts` | Hidden gems: how analysts find unknown companies, and derived values |
| `src/engine/gemStage.ts` | Which trader hears about a hidden gem, buys a part, and sells it again |
| `src/engine/stakes.ts` | Parts of companies without a stock |
| `src/engine/fund.ts`, `fundStage.ts` | The player's hedge fund: units, fees and what investors think, and what happens each day |
| `src/engine/fundView.ts` | Derived values for the hedge fund |
| `src/engine/firmPath.ts` | The stages of the trading firm, its goals, milestones and reputation |
| `src/engine/clientTime.ts`, `clientTimeStage.ts`, `clientTimeView.ts` | The client manager: how clients find the firm, what they pay and ask for, whom to send, and who may be sent |
| `src/engine/engineering.ts`, `programs.ts`, `ruleCare.ts`, `engineerStage.ts`, `engineerView.ts` | The systems engineer: machines and programs, what a program does for a trader, whether an order of a rule goes out, what happens each day, and derived values |
| `src/engine/deals.ts`, `sellers.ts`, `dealStage.ts`, `dealOrders.ts`, `dealView.ts` | The dealmaker: their time and money, who sells below the price and why, what happens each day, buying and selling, and derived values |
| `src/engine/clients.ts`, `clientStage.ts`, `clientsView.ts` | Clients who give one trader money for a while: who comes, what they want and pay, what happens each day, and derived values |
| `src/engine/regulars.ts`, `regularStage.ts`, `regularsView.ts` | Clients who come back: what they remember, whether they return, and who goes by themselves |
| `src/engine/clientForecast.ts` | What a trader should make of a client's money, and how likely the client is happy |
| `src/components/ClientsPage.tsx`, `KnownClientCard.tsx`, `PromisePicker.tsx` | The page with clients |
| `src/engine/jobProgress.ts` | How a trader does with the money of a client, and why. A new reason is one entry in `NOTES` |
| `src/engine/rescue.ts` | The one-time loan for a broke firm |
| `src/engine/company.ts` | The one model of every company: results and fair value |
| `src/engine/growth.ts` | Why companies grow and shrink: demand, rivals, leaders and strain |
| `src/engine/bosses.ts`, `bossStage.ts` | The people who run listed companies: what they change and what the page shows, and who gets, loses and leaves a job (`src/data/bosses.ts`) |
| `src/engine/inquiries.ts`, `inquiryStage.ts`, `inquiryView.ts` | What analysts find out about the people who run listed companies: what a verdict means for the stock, who looks into what, and the words for it |
| `src/engine/foresight.ts` | What a company does to its stock after the next report, by running it ahead. For pictures and for analysts |
| `src/engine/teams.ts`, `teamStage.ts`, `teamsView.ts` | Extra trading teams: facts about them, what happens there and what the chief does alone, and derived values |
| `src/engine/lifeGoals.ts`, `lifeGoalKinds.ts`, `lifeGoalStage.ts`, `lifeGoalView.ts` | What traders and chiefs want from life: how a goal pulls at decisions, who wants what and how it is counted, how it goes each day, and derived values |
| `src/engine/rivalFirm.ts` | How the code of the game runs a second trading firm: which slices belong to a firm, and which to the world |
| `src/engine/rivals.ts`, `rivalStage.ts`, `rivalOffer.ts`, `rivalsView.ts` | Rival firms: facts about them and about people between two jobs, what a founder does, whether somebody comes over to the player, and derived values |
| `src/data/rivals.ts` | Names of rival firms and the words of their story |
| `src/engine/chiefChoices.ts` | What whoever leads traders can do about their people: applicants, missing jobs, courses. For chiefs and founders |
| `src/data/lifeGoals.ts` | Every goal in life, with its words, leanings and patience |
| `src/engine/teamRanking.ts` | Which team does best: rounds, places, news and derived values |
| `src/engine/veterans.ts` | Traders and analysts who become chiefs: how well they would lead, and changing the job to and fro |
| `src/data/regulars.ts` | What clients are like, what the firm can promise them, and words for their trust |
| `src/data/teams.ts` | Places for extra teams, the jobs in one, and the words of their story |
| `src/engine/hiring.ts` | How anybody in charge fills a job. For any kind of boss |
| `src/engine/promotions.ts` | Which ways an intern can grow into, and what is still missing. The list is `src/data/promotions.ts` |
| `src/engine/mergers.ts` | Listed companies that buy each other: reasons (`src/data/mergers.ts`), offers, and how two become one |
| `src/engine/spinOffs.ts` | A listed company gives a part of itself its own stock, and what that does to everybody who holds it |
| `src/engine/catalysts.ts` | The strongest public reason for a stock to move right now |
| `src/engine/trade.ts` | Contracts between companies: signing, late deliveries, broken contracts and who gets the orders |
| `src/engine/tradeContracts.ts` | Facts about those contracts: needs, offers, why a supplier fails (`TRADE_TROUBLES`), and what they do to results |
| `src/engine/founding.ts` | Companies that the game founds, and when they go public |
| `src/engine/origins.ts` | The backstories of new companies (`src/data/origins.ts`), and what each one changes |
| `src/engine/investors.ts` | Reports, public figures and what investors expect |
| `src/engine/guidance.ts` | The outlook of a company in its report, as something that pushes the price |
| `src/engine/catalystIntel.ts` | What the analysts of an account read early about deals and outlooks |
| `src/engine/shorting.ts` | The borrowed shares of a put, and squeezes |
| `src/engine/horizons.ts` | How far the game reaches: eras, only the first is open (`src/data/horizons.ts`) |
| `src/engine/rivalStance.ts` | How a founder next door reads the times, and how far up a rich one goes (`src/data/rivalStances.ts`) |
| `balance/checkpoint.ts` | Long balance runs in pieces that go on where they stopped |
| `src/data/stockLists/peerDepth.ts` | More peers for the thin industries |
| `src/engine/mandates.ts` | Charters of the desk and the place in line for new stocks |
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
| `src/engine/supply.ts` | How many shares are left to buy, how crowded a stock is, and what scarcity does to the price |
| `src/engine/mastery.ts` | Skills and levels past 99: what they count for, ranks, unlocks and the gate by reputation |
| `src/engine/credit.ts` | The credit cycle, crowding and what borrowing a stock would cost |
| `src/engine/quality.ts`, `ownership.ts` | Facts about quality levels, and who owns a company |
| `src/engine/qualityMarket.ts` | What every line makes, and which levels buyers want |
| `src/engine/research.ts` | What a level of technology costs, and how much companies spend on it |
| `src/engine/brand.ts`, `brandStage.ts`, `brandView.ts` | Brands and reputations: what they bring, what makes them rise and fall, and derived values |
| `src/engine/products.ts` | A company with several products: sales, customers and margin of each |
| `src/engine/productMarkets.ts`, `productsView.ts` | Goods with buyers and rivals of their own, and derived values for the player's products |
| `src/engine/goods.ts`, `goodsMarket.ts` | Goods, their recipes and prices |
| `src/engine/commodities.ts` | Raw materials that can be traded: what pushes them, what a trader can expect, and who feels it |
| `src/data/commodities.ts`, `src/components/Commodities.tsx` | The raw materials, their funds and shocks, and the line in the market tab |
| `src/engine/ruleSteward.ts`, `ruleStewardStage.ts` | Staff who run house rules: facts about them, and what they pick, judge and drop |
| `src/engine/ruleFit.ts`, `coverage.ts` | What a rule would do with what an account holds now, and what dividends pay of the costs |
| `src/engine/teamRules.ts` | Which house rules the chiefs of extra teams pass on, and why |
| `src/engine/deliveries.ts`, `deliveryWorth.ts` | Delivery contracts of raw materials: agreeing, settling, worth. Numbers in the file of the same name in `src/data/`. Also `src/types/`, `src/engine/save/` and `src/engine/actions/deliveries.ts` |
| `src/data/batchP.ts` | Traits, items and skill lines for raw materials and house rules |
| `src/data/rulePlays.ts`, `src/components/RuleSteward.tsx` | What they know how to do, by tier, and the panel in the rules tab |
| `src/engine/forces.ts` | Combines everything that pushes a stock |
| `src/engine/events.ts`, `journal.ts` | Things that happen, and the record of notable moments |
| `src/engine/eventChoices.ts`, `eventChoiceStage.ts`, `eventChoiceView.ts` | Decisions of the player during events: what they do, who gets asked and what an answer costs, and derived values |
| `src/engine/news.ts` | What the player sees of events |
| `src/engine/overview.ts`, `needs.ts` | The overview of each world: its cards, and what waits for a decision of the player |
| `src/engine/briefing.ts`, `briefingView.ts` | The report for a player who comes back: when it opens and what it compares with, and what it says |
| `src/engine/afk.ts` | AFK mode: what goes on while the player is away, and what it brings |
| `src/engine/devMode.ts` | Dev mode, and the speeds that the player can pick |
| `src/components/DevConsole.tsx`, `dev.ts` in `actions/` | The dev console: ready-made firms and gifts in a test game, only with `?dev` |
| `src/engine/tabNotes.ts` | The number next to the name of a tab or subtab: what waits there for the player |
| `src/engine/worlds.ts` | Which worlds and tabs there are, and which tab belongs where |
| `src/engine/switches.ts`, `switchList.ts` | Turns features and single entries off, and the names of all that can be |
| `src/engine/tips.ts` | Analysts who follow the news: early tips, opinions and rumours |
| `src/engine/companyPage.ts` | What the player can look up about a company |
| `src/engine/influence.ts`, `happenings.ts` | Who had a part in what somebody else did, and the line about what just happened |
| `src/engine/teamWorth.ts` | What the people of a factory are worth to it, for leaders who hire and for the player |
| `src/engine/rng.ts` | Seeded random numbers |
| `src/engine/decision.ts` | How skill turns options into a choice |
| `src/engine/thinking.ts`, `opinions.ts` | How a person thinks something through, for any job, and what a trader makes of an asset |
| `src/engine/memories.ts` | The big wins and losses that traders remember, how they fade, and how they pull at decisions |
| `src/engine/mistakes.ts` | What traders got wrong in a trade, whether they see it, and what that teaches them |
| `src/engine/chains.ts` | What follows for a stock from prices of goods that are still on their way |
| `src/engine/curve.ts` | Reads a skill curve |
| `src/engine/remember.ts` | Keeps answers that many people ask for, so that the work is done once |
| `src/engine/minds.ts` | People with minds of their own: what the player asks them for, and how far they trust the player |
| `src/engine/person.ts` | Bonuses of one person |
| `src/engine/stats.ts` | What a person can really do, and where each part of a number comes from |
| `src/engine/proof.ts` | What the skills, items and perks of a trader changed in real decisions |
| `src/engine/backing.ts`, `backingStage.ts`, `backingView.ts` | The desk leader: what their attention does, who gets it, and how the card shows it |
| `src/engine/helping.ts` | Whom a helper picks, for every job that helps others |
| `src/engine/situations.ts` | Who is in which moment that a part of their perks waits for |
| `src/data/situations.ts` | The words for these moments |
| `src/engine/tastes.ts` | What a stock is like, for people who like small, middle or big companies, or what rises or falls |
| `src/data/jobSettings.ts` | The slider that the player sets for a job |
| `src/engine/staffReports.ts`, `staffReportView.ts` | What each person of the firm brought and cost, and whether they are worth it |
| `src/engine/companyStats.ts` | The same for the people of the player's company |
| `src/engine/traits.ts` | What people are born with: how it is drawn, what it costs and what the player may see |
| `src/engine/insight.ts` | How well the player knows each person, and who finds out more |
| `src/engine/potential.ts` | How far a person can grow, and what others may guess of it |
| `src/engine/applicants.ts` | Who looks for a job in the office from the start, made up anew in each game |
| `src/engine/hiringPool.ts` | What the name of the firm and the HR manager change about recruits: supply, open days, ads, pins, looking for one job |
| `src/engine/recruits.ts` | Who can be hired now, and the recruits who come and go |
| `src/engine/trial.ts`, `trialStage.ts` | People who work here on trial: who it is, until when, and whom the firm invites by itself |
| `src/engine/candidateFilter.ts` | Which people who look for a job the player wants to see, and in which order |
| `src/engine/abilities.ts` | What a perk lets a person do that others cannot |
| `src/engine/items.ts` | Personal items: what is counted for each person, and which items they have and use |
| `src/engine/honours.ts` | Title perks and skill books: what somebody has newly earned, once per market day |
| `src/data/batchE/` | The lists of Batch E: born perks, items, skill lines, books and titles |
| `src/data/honours.ts` | The registry of titles and books. The lists are in `src/data/batchE/` |
| `src/engine/experience.ts`, `moments.ts` | What a level needs and brings, teaching, and rare special moments at work |
| `src/engine/courses.ts` | Courses that the firm pays for, and what they teach |
| `src/engine/skillTree.ts` | Skill points, learning, resets and plans |
| `src/engine/skillLines.ts` | The branch that a person only finds in themselves at work |
| `src/engine/macro.ts` | Market regimes and the forecast of the next shift |
| `src/engine/automation.ts` | The rule engine: cadence, triggers, sizing, orders, log |
| `src/engine/ruleResults.ts` | Whether each house rule helps, for each set of settings |
| `src/engine/automationRule.ts` | Checks and facts of one rule, shared by actions, saves and UI |
| `src/engine/modifiers.ts` | Combines all bonuses |
| `src/engine/stacking.ts` | How bonuses of one kind stack, for every pipeline |
| `src/engine/actions/` | What the player can do, one file per part. `teamHiring.ts` is about whom an extra team gets, and `shared.ts` holds what several need |
| `src/engine/actions.ts`, `trading.ts` | Passes all actions on, so import from there, and trade pricing |
| `src/engine/state.ts`, `save.ts` | New game, and loading and storing one |
| `src/engine/save/` | How each part of a save is read and checked, one file per part. `migrations.ts` holds the steps from older versions |
| `src/engine/saveStorage.ts` | Where saves are kept: in the browser, or as files of the desktop app |
| `src/engine/saveText.ts` | A save as packed text to copy or download. `PACKED` names the format, so that another one can follow |
| `src/engine/store.ts` | Live state, game loop, autosave, snapshots |
| `src/engine/clock.ts`, `clock.worker.ts` | Keeps the loop going in a hidden page |
| `src/engine/views/` | Derived values for the UI, one file per part |
| `src/engine/selectors.ts` | Passes all of them on, so import from there |
| `tests/` | Vitest. `content.test.ts` checks every registry |
| `balance/` | Balance tool for developers. Never part of the game |
| `map/` | Everything in the game and every wish, with fixed numbers. Never part of the game. See "Map of the game" |
| `desktop/` | The Windows app around the web build. Never part of the game |
| `src/changelog/` | What changed for the player, one file per change. See "Changelog" |
| `src/help/` | What the hints and the wiki say. One file per group, and `index.ts` is the list |
| `src/components/` | UI. `Sprite.tsx` is the only way to show a game image |
| `balance/together.ts` | Tests many switches in the same games, for `--together` |
| `balance/findScenario.ts` | Finds a scenario by id, those in `balance/scratch/` and the opt-in ones included |
| `balance/scenarios/roi.ts` | Opt-in long checks: what master officers, master chiefs and promotions are worth |
| `docs/BATCH_PLAN.md` | Peter's plan of batches, pasted in by Peter |
| `docs/EFFECT_REGISTRY.md` | Every bonus key, who reads it, its caps, and what is not wired |
| `docs/SCHEMA_SNAPSHOT.md` | Fields of the main types and how a save is loaded |
| `ai-context/` | Where the work stands, for the next session. Never part of the game |
| `scripts/ready.js`, `scripts/land.js` | `npm run ready` checks a branch before the merge, `npm run land` puts it online. `shared.js` has what both need |
| `tests/slowTests.test.ts` | Checks what slow tests can see, because `ready.js` leaves them out if none of it changed |
| `balance/stations.ts`, `stations/` | Trading firms after 5 to 200 hours, as the start of a test |
| `balance/rules.ts` | What must be true at every moment of every game |
| `balance/robot.ts` | Presses every button at random and looks after the rules, for `--robot` |
| `balance/testPlayers.ts` | The careless, the relaxed and the min-maxing player |
| `balance/health.ts` | What `--health` looks for |
| `balance/audit.ts` | Why money rests, order sizes, the inverse fund, people who look for a job and the pace, for `--audit` |
| `balance/fingerprint.ts` | The fixed games behind `npm run fingerprint` |
| `tests/scenarios.ts`, `sequencer.ts` | Runs each balance scenario once, and which test files start first |
| `src/engine/houseMoney.ts` | How much rules may invest without a trader |
**`src/components/Box.tsx`** A titled block of a page, and the "Why?" that hides explanations.
`src/data/batchE/lineCaps.test.ts` keeps the known lines that go a little above the cap of their rarity, so that no new one creeps in.
