# The player's factory

Read [companies.md](companies.md) first for the model below it.

## Factories

`factory` on a company holds its sites with their teams, lines, loan and pace. Without it a company always has enough of them, so a subsidiary or a rival can get one at any time.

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

## Products and branches

An industry can have `branches`: products that the company adds or drops at any time, such as five kinds of computers. All others have one product, and the same code runs for them.

- Each site makes one product (`productId`). `getSiteBranch` gives its line, price and margin, so never read `getIndustry(factory).line` for a site. `setSiteProduct` changes it: free without lines, otherwise for `RETOOL_COST`, and the lines stand still while they are rebuilt.
- The first finished line of a product adds it to the company. A product that no site makes is given up, with its customers. Lines cannot help out with another product (`getLineCapacity`).
- `revenueAnnual`, `demandAnnual` and `netMargin` stay totals of the company. `products.ts` is the only place that splits and changes them by product, and the margin follows the mix.
- What a company knows is a head start for its next product (`BRANCH_HEAD_START`), but never a condition.
- A good with a `market` has buyers and rivals of its own. `wins` says how much each entry of `STRENGTH_SOURCES` counts there. That is what makes gaming computers different from servers.
- `updateProductMarkets` compares buyers with all sales. A shortage brings every maker orders and a better price, so makers grow and founders join until it is crowded. So the best product changes, and always for a reason. Events move the buyers with `goodBuyers`, and must cancel out.
- The `branches` and `part-branches` scenarios check that each product earns money and that looking for buyers pays off.
- Building materials are an industry with branches too. Parts such as memory and screens are goods with a `market` that are no `endProduct`. `PARTS_PULL` of a shortage of computers reaches their makers. Scarce parts cost more, but a line never waits for them. The industry `computer-parts` makes them.
- Not built yet: several products on one site (a list instead of `productId`), a brand per product, a plant that makes parts for the other plants of the same company (today a subsidiary does that), stock that loses value, and rivals that add products (`addSales` works for every company).

## Plant teams

Every site is a plant with its own `team`: a manager and the `KEY_POSTS` with the scope `plant`. Jobs with the scope `company`, such as logistics, exist once, in `factory.keyPeople`.

- `plants.ts` is the only place that knows who does a duty. `DUTY_SOURCES` lists who could, and the first one who is there does it: the person with the job, the plant's manager on the side, then someone from outside. That is the leader of the region or the people of the main plant, whoever does it better, and less well the more plants they look after. So a plant never stops because nobody was hired.
- The main plant is the largest one with a manager, at home if there is one (`getMainSite`).
- `getDutySkill`, `getFactoryModifiers`, `getLeadership` and `getHandledGrowth` give an average over the plants, where each line counts the same. Use `getDutyHolder` and `getPlantModifiers` for a single plant, and `averageOverPlants` for anything new.
- A plant without lines teaches nobody. `moveKeyPerson` swaps two people between plants, and they keep all they have learned.
- Peter's rule: nobody important is the same in two games. The data only has grades (`MANAGER_GRADES`, `KEY_GRADES`, `LEADER_GRADES`, `CEO_GRADES`): a skill and a wage. `candidates.ts` makes up someone for each from `state.seed` and a number: name, exact skill, born traits and character. So nothing is saved, and every game has someone of each grade. Whoever works for the player keeps what they were, also in older saves.
- In tests and the balance tool nobody can be named. `balance/grades.ts` hires by grade.
- `getKeyCandidates` offers one person per grade. Once someone works for the player, it makes up another one of the same grade, so nobody runs out. `getVisitor` adds one person per job who moves on after `VISITOR_STAY_DAYS`, also from a number. `getApplicants` is everyone who can be hired.
- The `plant-teams` scenario checks that large plants need their own team, and that small ones do better with a shared manager.
- Not built yet: a main plant that the player picks (`getMainSite`), workers, mood, dirt and pace per plant (they are on the factory now, so an officer decides for all plants with the average skill), and promoting someone to another job.

## Lines that a plant runs well

Peter decided that the people set how large the company gets over months, and not money or customers. Everything is in `handledLines.ts`.

- Any purchase in the economy pays for itself within an hour or two, so no price can carry a hundred hours. Levels of people can. `LINES_BY_LEVEL` and `LINES_BY_SKILL` say what a manager runs well. With more lines everyone there gets less done (`getOverloadWork`), so the total hardly grows and the wages do.
- `PLANTS_BY_LEVEL` says how many plants the manager of the main plant, or the leader of a region, guides well. Otherwise many small plants would get around it. Older plants come first, so a new one never makes them worse, and small ones take less time (`GUIDED_LINES`).
- `usedTo` on a site keeps plants from older saves as good as they were.
- Leaders and managers who order lines count the overload (`getOverloadCost`), and `growFactory` in the balance tool stays within it.
- `npm run balance -- --journey` plays only the company for many hours with someone who looks in now and then, and `CHAPTERS` in `balance/journey.ts` says where a player should be. Measured with a look every half hour, one game each: 14 to 20 lines after 8 hours, 44 to 58 after 30 and 52 to 73 after 45, and it goes on. Before, the whole market was full after 20 to 30 hours. Going 1.5 times over the limit brings a little more, and 2.5 times loses nearly all of the profit.
- To remove it, delete the file, the curves, the constants, `usedTo`, `guidance`, the feature, the topic, the stat, the test and what the compiler then finds.
- With 6 lines at level 1 instead of 3, the first evening keeps moving. Clothing stood still for 70 minutes before.
- Not built yet: the same for subsidiaries of one owner (a rich company can buy as many as it likes), a larger permit for a full plant (cars waited 18 hours for one in a test), going public later (`LISTING_PROFIT_OF_LOAN`), and a use for the money that piles up.

## Big orders

What only a plant's own manager and floor manager can do (`bigOrder` and `extraShift` in `STAFF_TASKS`). Everything is in `bigOrders.ts` and `factory.bigOrders`.

- A manager finds customers by chance (`BIG_ORDER_CHANCE`) and picks one of a few offers with `decide`. A weak one is tempted by orders that the plant cannot make. Whoever only covers the job gets none.
- Only lines without other work make them. Their size follows what the plant usually sells, never its lines, or lines that nobody needs would earn money without end.
- The result comes once, into the account. It is no part of `getResults`, so neither reports nor the stock price know of it.
- The floor manager looks at the order every `SHIFT_REVIEW_DAYS` and may run an extra shift. It costs wages, mood (`MOOD_SOURCES`) and cleanliness.
- `done` keeps the last results with the part of the floor manager. The section "Big orders" and the line on every tab show them.
- The `big-orders` scenario checks what they bring: little for a weak manager, about a tenth of the profit for a good one.
- To remove them, delete `bigOrders.ts`, `BigOrders.tsx`, its view, the stage, the slice, the two tasks, the feature, the topic, the scenario, the contribution, and what the compiler then finds.
- Not built yet: leaders who count orders when they hire (`getYearlyWorth`), a customer who stays after a good order (`addSales`), items and news about orders, and orders for subsidiaries.

## Talents

What only a training officer can do (`findTalent`). Everything is in `talents.ts` and `factory.talents`.

- The chance follows the skill of the officer and the number of workers, and takes a training budget (`getTalentChance`). The officer picks one of a few people with `decide`, by skill and born traits.
- A talent is a `FactoryManager` for one job who waits in `getApplicants`. So hiring and learning need no code of their own. The player knows them fully, and they ask for `TALENT_WAGE` of the usual wage.
- Only `TALENT_ROOM` wait at once. That is a decision, and never a loss of someone who works for the player.
- The `talents` scenario checks that they are rare and worth it.
- To remove them, delete `talents.ts`, its stage, the slice, the task, the journal kind, the topic, the scenario and the habit `hireTalents`.
- Not built yet: talents for the leaders of regions or as CEOs (`getJobs`), leaders who hire them (`getKeyCandidates`), and talents who bring a skill line that nobody else has.

## Regions and leaders

A plant stands in a region from `REGIONS` (`site.regionId`, at home if it is missing). The player picks a leader for each region except home, and the leader does the rest there.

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

## Building

A site needs a permit, then materials and time. The permit says how large it may get, and `buildSections` adds as much of it as the player wants, in sections of `SECTION_AREA`.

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

## Working conditions

`conditions.ts` holds the mood of the workers, cleanliness and what site upgrades do.

- Mood runs from 0 to 1 and is normal at `NORMAL_MOOD`. `getMoodWork` is what it does to the work of each person, and `getQuitRate` says how many quit. They take their training along, and hiring has to replace them.
- A reason for a better or worse mood is one entry in `MOOD_SOURCES`. The UI lists them all. A higher wage, safety or a union would go there.
- Lines make dirt, by space and pace. Dirt costs output (`dirtLoss` of the industry), upkeep and mood. The department `cleaning` hires cleaners by itself, and the hiring manager does that duty.
- Mood and cleanliness move slowly. `settleConditions` shows a company once they have arrived, so an officer can compare options.
- `SITE_UPGRADES` serve the lines on their own site, and `getSiteSlots` counts the space they take. The `site-upgrades` scenario checks that each is worth it in some factories, but not in all.

## Logistics

A partner ships the goods of a factory (`freight.ts`). Trucks are only a number, worked out from the `transport` part of the recipes.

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
