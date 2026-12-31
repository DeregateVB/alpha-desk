# Companies

The one model of every company, listed or not.

## Companies

Every company runs on the same model: the player's own, a subsidiary, a supplier or a rival, listed or not. Never write code for one kind of company.

- `state.companies` is keyed by company id, which is also the asset id if it has a stock. A company without a stock is described by the save alone.
- `getResults` is the only source of revenue, costs and profit. `revenueAnnual` and `netMargin` are the plain business, at normal prices.
- What a company does not have runs normally. `workers: null` means there are always just enough, and a missing department changes nothing. So the many companies in the background cost almost nothing, and any of them can be given more detail at any time.
- Whatever makes a company better or worse is a `CompanyEffectSource` in `companyEffects.ts`. The lowest `capacity` sets the output, and `getBottleneck` names it.
- `ownerId` is the only thing a takeover changes. Use `changeOwner` and `getControl`, and never compare owners by hand.
- `runFactories` pays the result of each day into the account that has the same id as the company. A company without an account keeps its result to itself.

## Growth

Once a day `growCompanies` compares what a company could sell with its revenue, which follows.

- `demandAnnual` is what it could sell if it was as good as its rivals. Events change it for good, and so will new sites and markets. The regime scales it for everyone.
- `STRENGTH_SOURCES` say what wins customers from the other companies of the same industry: the leader's skill and boldness, and trust. Quality, prices and the brand are one entry each. `stockStrength` counts the held shares of a listed company, and never its price. Otherwise stock and orders would push each other up without end.
- Customers do not vanish. While the makers of the same goods sell less than when the game began (`USUAL_SALES`), all who are left win some of what is missing (`LOST_CUSTOMERS_SPEED`). Before this, the giants of the start died out one by one, and a third of the economy went with them. Goods with a `market` do it by their shortages, and factories win customers in their own way. An economy that grows over months would raise `USUAL_SALES`. The `long-game` scenario watches it.
- A team can handle only so much change per year (`HANDLED_GROWTH`, by skill). Anything above adds `strain`, and `trust` follows it with a delay. Lost trust costs money and customers. So fast growth looks great at first, then takes itself back.
- `leader` is only a skill and a boldness. In a subsidiary and in a listed company with `bosses` it is a copy of the CEO. In all others it is replaced now and then by chance, and much sooner when there is trouble. With `null` a company is average and never overdoes it. In a factory the manager's skill counts instead (`getHandledGrowth`).
- The leader of a company that belongs to the player is never replaced by itself.
- Small companies handle more change (`SMALL_AGILITY`, not for factories, which have `ON_SITE_HANDLING`), and hardly count as rivals of large ones (`AGILE_BELOW`).

## New companies

`processFoundings` founds small companies in the background and lets the best go public.

- Founders pick goods with good prices and few makers. They draw a hidden idea (`demandAnnual`), which is how far the company can get, and `fixedCostsAnnual`, which it can only carry if it grows. So weak ones fail by themselves, through `processBankruptcies`.
- The world has room for `COMPANY_ROOM` companies. The fuller it is, the rarer new ones get.
- Peter's rule: companies die and rise, but the number of stocks stays the same. Every industry has room for as many as in `STOCKS` (`getStockGaps`), so whoever leaves gets replaced some minutes later (`LISTING_RATE`), by the largest sound company of the background. If none is large enough, investors take a smaller one the more stocks are missing (`LISTING_GAP_PATIENCE`), while more founders with larger ideas go there (`FOUNDING_GAP_PULL`, `IDEAS_IN_GAP`). When stocks are missing overall, any industry may take up to `LISTING_SPARE` more than usual. So the total can end up a few above the list. A stock more in the list makes its own room.
- Going public pays for new markets. So small stocks win more of the lost customers than giants (`LOST_CUSTOMERS_SIZE`). Without it the middle stock shrank to a sixth within 90 hours, because newcomers never caught up.
- Names of former newcomers are only kept for old logs (`FORMER_STOCKS_KEPT`).
- Measured in three worlds without a player, over 250 market years, which are 18 hours of play: 179 to 180 stocks, about a third of them newcomers, and the middle one sells $4.4B to $5.6B a year. The emptiest industry had 9 of its 17 places filled, and all others two thirds or more. About one company fails every 15 to 20 minutes, and one takes its place.
- Every new company has an `origin`: a story from `src/data/origins.ts` that is true, picked on the day it is founded, and that changes how it starts. `needs` says what has to be so in the world, and `FIND_OTHER` in `origins.ts` finds the other company for it: one that closed lately in the same industry, or a giant that splits off real sales (`splitOff`). So never write a story that nothing in the game backs up. Next steps would be more needs, such as a hidden gem that was never listed, or a founder who worked for the player. To remove it, delete both files and `origin` in `CompanyState`.
- A new game starts with `STARTING_COMPANIES` of all sizes. An older save fills up over the first years.
- Events hit only listed companies so far. The money from going public is not modelled for them yet.

## Mergers

`runMergers` lets listed companies buy each other. The state is one list of open deals, `state.mergers`.

- A deal needs a reason that is true (`MERGERS`, `IS_TRUE`). The buyer is healthy and much larger, but may not rule its industry (`MERGER_LARGEST_SHARE`), so giants cannot swallow everyone.
- Everybody hears of it at once. Until it closes, `mergerForces` pulls the price to the offer. So nobody needs a signal for it, and only who held the stock before gains.
- `absorbStock` settles the shares with the same steps as a bankruptcy. Shares of the buyer keep their cost, and the trade goes on (`swapPositions`). The buyer had bought them back before, so nobody's part gets smaller and `sharesOutstanding` stays as it is.
- `joinCompanies` puts the business together. It costs `strain`, so a large deal can go wrong. The lost stock leaves a gap, which a newcomer fills.
- Measured over 120 market years, 8 hours of play, in two worlds without a player: a deal about every 25 to 30 minutes, about half of them paid in shares, and still 179 to 181 stocks. The largest company did not grow beyond what it does without mergers. Few companies lose money at a time, so `rescue` has a large `weight`.
- Companies with a factory or an owner stay out, because sites, contracts and people would have to move too. That would be the next step, together with offers for the player's own company, and analysts who expect a deal.

**Rumours.** A deal starts as talk (`isRumour` on the merger, `dealRumours` in `FEATURES`). The price goes about a third of the way to the offer. After a minute it turns out true in 7 of 10 cases, by a roll that is only made then, so nobody in the game can know. `MERGER_RATE` counts the talks.

## Spin-offs

`spinOffs.ts`: a listed company gives a part of itself its own stock. It needs a missing stock in the industry of that part, so spin-offs never push the market above `STOCKS.length`. The part is a product with 10 to 45% of the sales, or a fifth of a giant with a single product. Companies with a factory or an owner, or in a deal, never do it.

- Holders get new shares for each old one, and the old price falls by what the new stock is worth. Nobody wins or loses on that day, and the cost of the shares is shared in the same way. `splitFirm` does it for everything that a firm keeps: accounts, positions, what traders sold or left, calls and puts, and orders of rules. A new system that keeps a price or a number of shares needs a line there. Rivals go through the same function.
- Funds that hold the parent hold both from then on. The next review sorts them.
- The older story `spin-off` (`origins.ts`) is about small companies without a stock, and stays.
- Money of a company never reaches `accounts.firm`: only shares change hands.
- Measured on 2026-12-31 in four worlds without a player, about 1.5 hours of play each: always 296 to 301 stocks for a target of 299, 5 to 10 mergers, and after `SPIN_OFF_RATE` was raised 5 spin-offs next to 12 to 16 newcomers per world.

## Turning points

`chronicle` on a company keeps its last four turning points: listing, new boss, breakthrough, merger, spin-off. `record` in `journal.ts` writes it, from the kinds in `CHRONICLE_KINDS`, so no system has to think of it. It is on the page of the company. It is not called `history`, because `AssetState.history` is the price.

## Bosses of listed companies

`runBosses` gives every listed company that is on its own a CEO and one person per entry in `BOSS_POSTS`. They are in `bosses` of the company, and `state.bosses` holds only people without a job. Background companies keep the one number in `leader`.

- People change results, and never a price. The CEO and the head of sales win customers (`getCustomerSkill`), operations sets `HANDLED_GROWTH` and late deliveries (`TRADE_TROUBLES`), research sets the price of new levels, and finance saves or wastes a part of the usual profit. Investors read it in the next report.
- `getDutySkill` in `management.ts` answers for subsidiaries and for listed companies, so a rule that asks it works for both. A new effect asks `getBossSkill` for a duty.
- What finance saves is compared with the average, weighted by profit. So one company's gain is another's loss, and good people never lift the whole market.
- `chooseForJob` in `hiring.ts` fills any job and knows nothing about companies: points of skill, a hurdle, big names that tempt weak judges, and loyalty. The chiefs of the player's own extra teams should use it too. Only finding applicants and carrying out the choice belong to the caller.
- A board does not see the skill of its CEO, only trouble that is public (`getTrouble`): losses, strain, falling sales. That lowers the hurdle for somebody else, so sometimes a good CEO has to go for bad luck. A CEO picks the team with their own skill and nature.
- Applicants are unknown people, people without a job, the own team, and people who work elsewhere and would move (`wouldMove`: pay by size of the company, against loyalty). Whoever is hired away leaves a gap. A CEO who came from another company also asks people there. When a company closes or is bought, its people look for a job (`releaseBosses`).
- Leading is another job: `asCeo` mixes the skill of a chief with a talent for leading that nobody knew of.
- Without a way out the best people collected in the market, and the average CEO reached 87 after 3 hours, so nothing happened any more. `OUTSIDE_OFFERS_SKILL` lets the best go most often, and `BOSS_SKILL_MEAN` is low because companies pick the better ones. Now everybody stays at 57 to 61 on average, and there is less news about CEOs than before. In six worlds after one hour the largest company was as large as without bosses ($110B to $430B, against $110B to $310B), and strain was half as high. A single trader earns as much as without bosses, within the error (`skill`, 28 games of 8 minutes: 0.1 to 1.2 points per year more at every level, about 1.5 points of error). A rich firm was not tested.
- Measured by giving 20 companies a team that stays, next to the same world without that (one world): after 30 minutes the middle one was worth about 60% more with 85 everywhere, and about 60% less with 20 everywhere. Most of it shows after one or two reports.
- The page shows names, what happened and why, and the change of sales since the CEO began. It never shows skill. Only an analyst can say something about it, see the next part.
- Not built yet: bosses who learn, wages (they are part of the normal costs), more jobs, and a CEO of a subsidiary who goes back to being one of these.
- To remove it, delete `bosses.ts`, `bossStage.ts`, `save/bosses.ts`, both `data` and `types` files, the slice, `bosses` on `CompanyState`, the stage, the feature, the topic, the tab of the page and what the compiler then finds. Keep `hiring.ts` if somebody else uses it.

## What analysts find out about bosses

An analyst looks into one company after the other in the time that they keep for digging (`getDigging`), guesses the skill of everyone who runs it and says how sure they are. That is a `Verdict`. The slice is `inquiries`, with what they work on and what they know.

- Peter's rule: only analysts can do it, because traders have no time. The task is `inquire`, and the skill is the one for hidden gems (`getScoutSkill`), so its perks and items count here too.
- What a verdict means follows from the normal rules of growth: `foresee` runs the company ahead with these people, and with usual ones (`getPeopleMoves`). Only customers that they have not won or lost yet count. So somebody who has been good for long is worth nothing, because the sales and the price show it. In the test world the skill of the bosses alone said nothing about the next price moves (r 0.07).
- `moves` holds two numbers per later report: what the analyst says and what is true. The signal `people` reads both. `told` is what traders act on, and `read` is only noted, so that they can learn from a wrong verdict. Another signal that can be wrong in the same way uses `told` too.
- How sure they are is the weight of the guess. A beginner believes in it more than it deserves (`VERDICT_BOAST`), and bold people do as well.
- New people come first, and companies that the traders follow (`getLeads`). Colleagues do not look into the same people twice.
- It counts only for the account of the analyst. If the firm has pictures from above of a company, what they show already is left out (`getPicturedReports`).
- A verdict makes it easier to see that a customer will leave (`eased` of the signal `contracts`), and a good one makes traders follow the stock more likely (`getTipped`).
- Working out one verdict takes about 2 ms. So each is done again only every `VERDICT_FRESH_DAYS`, and at most `VERDICTS_PER_DAY` on one day.
- Measured in four worlds of 25 minutes, with 287 verdicts: what is true by these rules goes along with how the stock does against the others in the next 180 days (r 0.46). The price moved 1.36 ± 0.16 times as far, which is `VERDICT_TRUTH`. What the analyst says goes along with the truth by r 0.56 at skill 15, 0.64 at 35, 0.90 at 60 and 0.92 at 90. A guess about a CEO is usually 21, 15, 8 and 6 points off. Stocks that an analyst of skill 60 warned of did 17% worse than the others (21 cases).
- Most verdicts say that the price is right, so only about one purchase in ten counts one in. What that is worth in money is not known: in nine pairs of games of 15 minutes, with four traders and two analysts who dig, it was 1.7 ± 2.1 points more, so it may be luck. With two analysts a market day takes a tenth to a quarter longer.
- To remove it, delete the three files, `save/inquiries.ts`, the types, the slice, the stage, the signal, its lesson, the feature, the task, the topic, `verdict` on the page, the box in `CompaniesTab` and what the compiler then finds. Keep `foresight.ts` for the pictures.
- Not built yet: a record of how often an analyst was right, verdicts about bosses of hidden gems, and a wish of the player for one company.

## Contracts between companies

`runTrade` signs, follows and ends contracts between listed companies. The state is one list, `state.trade`. Transport is a good like any other, so a supplier, a customer and a carrier need no code of their own.

- A contract writes down who buys from whom. Signing the first one creates no sales, and changing the supplier only moves them. So contracts never lift the whole market.
- `TRADE_TROUBLES` says why a company cannot deliver: strain, losses, a weak CEO, a weak head of operations, or its own suppliers. A new cause, such as a strike, is one entry with its words. All of it is true of the company before the contract fails, so somebody who looks closely can see it coming.
- `delivered` follows with a delay (`TRADE_BUFFER_DAYS`). So trouble goes along the chain one step after the other, and each step passes on only a part (`TRADE_DEPENDENCE`).
- Late goods cost both sides money that passes (`lateAnnual`), and investors count only a part of it, as with lost trust. When too much is missing (`owed`), the customer leaves. The supplier then loses those sales for good and at once, also in its last report, so that investors do not take it for the start of a long decline.
- Who gets the contract is a choice of the customer's boss, with `decide`. Whoever has trouble offers a discount, which tempts weak bosses.
- The fixed price is a swing like that of raw materials: what one side gains, the other loses, and investors count little of it because it ends.
- Usual delays (`TRADE_USUAL_LATE`) are part of the normal costs, as with research. So good partners save money, and contracts cost all companies together almost nothing. Without it every stock lost a little when contracts began, and traders earned about one point per year less. Now their returns are as without contracts, within the error (`skill`, 112 games each, about 1.8 points).
- `delivered` and `owed` are hidden. The company page shows partners, size, price and length, and the news gives the two largest reasons once a contract breaks.
- `getComingLosses` says which contracts break soon if nothing gets better, from what is true of the supplier today. Only the signal `contracts` reads it, so a trader has to notice it, by `riskControl` and with the help of analysts. An analyst who knows the company makes it easier to notice (`eased`). Naming the partner as a guess (`getDelivery` through `judge`) is not built.
- Only listed companies without a factory sign. Everyone else trades on the open market, which costs nothing. The next step for the player's own company is a `TradeContract` with it on one side, instead of `SupplyContract`.
- Measured in a world that was 3 hours old, for one hour: about 430 contracts, and about 80 of them break. The number of stocks and the spread of values stay as they are without contracts. All companies together sell about 1% less, because a broken contract takes a while to be replaced. A broken contract that is news takes about 7% off the value of the supplier on that day, and one in twenty takes 20% or more. About one stock in a hundred is in that danger at a time. With `TRADE_DEPENDENCE` at 0.5 for transport and key inputs, every broken contract broke the next ones, and the market shrank.
- To remove it, delete `trade.ts`, `tradeContracts.ts`, the slice, `trade` on `CompanyState`, the stage, the source, the feature, the topic, both journal kinds, the tab of the page and what the compiler then finds.
- A company carries its sum (`trade`), which only changes when it matters (`SMALLEST_CHANGE`). Contracts take about a tenth more time per market day.
- Not built yet: contracts of background companies, penalties agreed by hand, and several suppliers for one good.

## Goods

The inputs of a good are its recipe. Once a day its price follows its costs (`passOn`, `delayDays`) and the pushes in `goodsMarket.ts`. A stock only counts `GOOD_PRICE_PERSISTENCE` of an unusual price, because most of it passes. Events push goods with `goodPrices`.

## Departments

The owner sets a budget, an officer decides, a resource does the work. An officer picks from `getOptions` with `decide`. The skill also reaches `getOptions`, for what a good officer does better than others: `TRAINED_HIRES` and `COURSE_PRICE`. In a factory it comes from `getDutySkill`. A one-time cost of a choice goes in `oneTimeCost`.

## Quality

A level from 1 without a practical top (`MAX_QUALITY` is a safety net). Once a day `updateQuality` works out what each line makes and who wants it.

- `getLineQuality` is the lowest of the owner's `aim`, the technology and the worst key input plus `QUALITY_STEP`. The result is `line.quality`. `aim` is missing for everyone now, so all make the best they can. A choice of the level goes there, as an option of an officer.
- `getNeeds` says who wants which level: companies what they can make use of, and everyone else evenly from the simplest to one level above the best. `shareOutSupply` lets better products fill in for sold-out ones.
- What comes out is `pressure` per level in `state.goods[id].quality`. Its average over all sales is 0, so quality moves customers and profit between companies and never lifts the whole market.
- A level sells more by `getQualityStrength`: how good it is next to the usual level (`QUALITY_STRENGTH`), and whether buyers wait for it (`WANTED_STRENGTH`). It also changes the price a little (`QUALITY_PRICE`). Keep that small: shortages last long, traders see them coming, and at 0.5 even beginners got rich.
- `reportBreakthroughs` makes the first listed company at a new level news.

## Research

Every company with someone to lead it has the `research` department.

- `getUsualResearch` follows size and margin, and is already part of `netMargin`. Only the difference costs or saves money (`getExtraResearch`). The owner picks the `effort`: leaders by their boldness, the player with `setDepartmentEffort`.
- `getResearchCost` counts in years of usual research, so size hardly matters: large companies pay a little more (`RESEARCH_SIZE_COST`). Each level is harder than the last, and what others know already is cheaper (`RESEARCH_CATCH_UP`). Better officers pay less (`RESEARCH_SPEED`), and in a factory their skill tree counts too.
- New companies start at `getEntryLevel`, below or at the usual level.
- Measured over 60 years: usual level about 5 after 5 years, 12 after 20 and 23 after 60, with companies from 11 to 31. The input rule has not held anyone back on the open market so far. It matters with fixed `suppliers`.

## Brands

Every company has a level from 1 to 100. Makers of an `endProduct` have a brand, and everyone else a reputation as a supplier. `BRAND_KINDS` says what each brings.

- Both win customers (`getBrandStrength` in `STRENGTH_SOURCES`). Only a brand changes prices (`premium` in `CompanyEffects`) and can be pushed by marketing.
- A reputation also sets how fast word of mouth brings a factory new customers (`getWordSpeed`, by `word` in `BRAND_KINDS`). So a supplier lives from quality and filled orders, while an end product can use marketing.
- The level moves slowly toward `getDeservedBrand`, which adds up `BRAND_SOURCES`: quality, marketing, filled orders and trust. A new cause is one entry, and the UI shows it by itself. Events hit the level at once with `brandMult`, and it comes back over time.
- The premium compares with `usual`, the average for the same product, so brands move profit between companies and never lift the whole market. A company without `brand` counts as usual.
- Usual marketing is part of `netMargin`, as with research. Leaders pick the `effort` with `decide`, and the player with `setMarketing`. More of it only helps products that are better than usual (`MARKETING_TRUTH`).
- The `brands` scenario compares marketing for a simple and for a good product.
- To remove it, delete the three files, the card, the stage, the action, the scenario, `brand` on `CompanyState`, `brandMult` and the two sources.
- Not built yet: a marketing officer (a department that sets `effort`), brands per product, brands of subsidiaries that sell under the owner's name, and a level of quality that is chosen on purpose.

## Many companies

Plan for a thousand and more. Look at all of them once and remember the result, as `getBestOffers` does, and never loop over all companies for each company. Measured on 2026-12-23: 1,000 companies with officers and workers take 4.5 ms per market day and 0.5 MB in the save, 5,000 take 25 ms and 2 MB. Browsers allow about 5 MB.

## Pages

`getCompanyPage` gathers what anyone can look up, and only reads. A figure is one entry in `FACTS`, and a block on the page is one entry in `SECTIONS` in `CompanyPage.tsx`. `getVisibleStocks` decides who has a page: background companies stay hidden there until they matter. Never show the fair value. An analyst's estimate would be a new fact.

## Where the next parts of a company go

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
