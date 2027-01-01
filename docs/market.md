# The stock market

Prices, funds, events and news.

## Market model

- Peter's rule: prices are dynamic, but never random. A fall needs a calculated cause, and a good year alone is no reason for a bad one. `tests/growth.test.ts` checks both.
- A price moves in steps, each worked out from the one before: business (`growth.ts`), results (`company.ts`), reports and expectation (`investors.ts`), then the price (`market.ts`).
- A stock is pulled toward `getExpectedValue`: the last report, plus growth that investors expect to go on. `getFairValue` is what the company really earns today. It is hidden: the UI shows reports, and staff may only see estimates.
- Costs of lost trust pass, so investors count only `TROUBLE_STAYS` of them (`troubleAnnual` in the report). Before, a company with a thin margin that had grown too fast fell by 85% and came back within minutes, and such trades made about half of what traders earned. Measured in 4 markets of 42 minutes: stocks that rose more than 2.5 times within 12 minutes went from 54 to 3, and those 3 really grew. Trader returns fell by about a quarter.
- A company that earns little or loses money keeps `TURNAROUND_VALUE` of a usual price, times the reserves in its last report (`getReserves`). Before this, one loss sent a price straight to the floor, and the first profit brought it back many times higher. Now a price sinks step by step towards a bankruptcy. Whoever sees the next report coming also sees the reserves melt. The floor of prices keeps a rest that looks cheap, so the signal `bankruptcy` says that it goes too. Checked together with mergers (`skill`, 210 games before and after): traders of every level earn as much as before, within the error. Not built yet: a loan that brings time, or rivals who buy a company in trouble.
- Every company reports each `REPORT_INTERVAL_DAYS`, on different days. A surprise is news, and `HEADLINES` picks its cause.
- Only `PRICE_NOISE` of a stock's `volatility` is pure chance. Do not raise it to make the market livelier. Add a cause.
- Peter's rule: prices move slowly in real time, and only sudden news about a company may move them sharply. The worst half minute of a usual stock in half an hour is about 4%. The clock stayed as it was, because it also sets wages, learning, contracts and permits, and slowing it would only add waiting. `EVENT_REACH_MOVE` says how strong news is by whom it hits. `tests/growth.test.ts` watches the pace.
- Prices, `DESK_JUDGMENT_SCALE`, `RISK_JUDGMENT_SCALE`, `BIG_WIN` and `BIG_LOSS` go together: if moves get larger or smaller, so should the mistakes of traders and what counts as a big win.
- `asset.moves` remembers what moved a price lately, by `MoveCause`. A new force source is included by itself and only needs a name in `MOVE_LABELS` in `moves.ts`. `orders` is what trades did, written by `movePrice`, and people do not react to it.
- Its swings are the sum of a market move (times `beta`), a sector move and its own. `volatility` is the total, so the own part is what is left. `PRICE_NOISE` scales all of it.
- Anything else that pushes a stock is a `ForceSource` in `forces.ts`. Regimes and events are sources.
- Shares are limited. `supply.ts` compares what all accounts hold with the shares that can be traded, and `getExpectedValue` includes the premium. An order moves the price at once by the same curve (`getOrderImpact`), so buying and selling again never makes money.
- Peter's rule: no cheating. People trade the stock of the player's company only because it is worth it, so nothing that trades, advises or sets a price may ask who owns a company. The same goes for later paths: each must be a complete game alone, and what ties them together is the market. `tests/noCheating.test.ts` plays the same world with the player and with a stranger as owner, and both must go the same way.
- To change a business for good, change `state.companies`. The price follows by itself.

## Industries, tags and sizes

- 16 industries in `src/data/sectors.ts` with 299 stocks. The six newest have their stocks in `src/data/stockLists/newIndustries.ts`. This is the first step of the plan (35 to 65 in each). The next one is another file in that folder and nothing else. Check the speed after it (`docs/engine.md`, "Speed").
- `STOCKS.length` is the target of the market. Bankruptcies and mergers take stocks away, newcomers and spin-offs bring them back.
- **Tags** (`src/data/tags.ts`) say what companies of different industries have in common. One or two follow from the product and the dividend, or `tags` in a listing says something else. They only serve to compare and to find relatives. Nobody is ever put to work on one, so `AssignmentScope` stays as it is.
- **Size** (`getCapTier`: micro, mid, mega) follows from the rank by worth today: 60%, 28% and 12% of all stocks. Nothing is saved.
- **Home cities** (`src/data/homeRegions.ts`, `engine/homes.ts`) follow from the id, or from `hqRegion`. Analysts hear news of companies from their own city 1.25 times as likely early, and 0.95 times of others.
- News, mergers and founders were made for 179 stocks in 10 industries (`USUAL_WORLD`). `getWorldScale` brings as much more news as there are more stocks, so each stock hears as much as before. News of a fixed industry stays as it was.

## Hot and cold stocks

`updateMarket` gives a new price in every step only to what `findHot` names: whatever an account holds, somebody studies or has a contract on, in every firm, and companies in the news or in a deal. All others are cold and take one step of five times the length every `COLD_TICKS` (a quarter of a second). The swings of a longer step are larger by the root of its length, so the price goes the same way over time. Between two cold steps nothing about them is touched, and the objects stay the same.

- The luck of prices is a fork of `rngState`, so what somebody holds never changes the luck of the rest.
- A stock that turns hot or cold loses or gets a few steps, less than a quarter of a second of movement.
- Warm is the list of a trader for one day, see "Long lists" in `docs/desk.md`.
- To remove it: `coldPrices` in `FEATURES`, or take `findHot` out.

## What gives a price a reason to move

`getCatalyst(state, id)` names the strongest public reason: a deal, a rumour, a buyback or the last report. A new one is a word in `CatalystKind` and a line there.

- **Surprise.** Each report keeps `surpriseBps`, how far it was from what investors thought, and `catalystKind`.
- **Outlook.** `guidance` is what a company expects, a part of the real gap between what it could sell (`demandAnnual`) and what it sells. Investors add it to the growth they hope for. `guidanceDelta` is what is new about it. After a cut the stock swings more for half a minute, and whoever holds it tires a little faster (`getGuidanceStress`).
- **Buybacks.** The event has `buyback` in its effect. `buyBack` writes the part into `listings.boughtBack`, and `getMarket` takes the shares out of `sharesOutstanding`, so the float gets smaller. `getValueOfProfit` shares the profit among fewer. There is an end at 15%, and with each round of reports 3% of it comes back as new shares.
- **Deals.** See "Mergers" in `docs/companies.md`. `getDealState` is `none`, `rumor` or `pending`.

All of this comes from numbers that the world already has. Skilled people notice an outlook before the report through the signal `reports`, as they do with everything in it.

## Market regimes

- `REGIMES` in `src/data/regimes.ts` is a cycle: each regime names the next. It sets a drift and a volatility multiplier for all stocks, and how much all companies can sell.
- Drift times average length should cancel out over a full cycle.
- `state.macro.shiftTick` is the hidden truth. Rules and the UI must go through `getRegimeForecast`, which shows a shift only within `macroLeadTimeTicks`.

## Listings

Stocks join and leave during a game. `ASSETS` and `STOCKS` are only where a new game starts, so engine and UI ask `getMarket(state)`, and `getAssetLabel` for logs that may name a stock that is gone.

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

## Decisions during events

Some large events ask the player one question per world: a falling or rising market in the firm, and more or fewer customers of the industry in the company.

- Peter's rule: a few choices with a real price, and never a chore. No answer changes nothing, so nobody is punished for being away.
- `EVENT_CHOICES` in `src/data/eventChoices.ts` holds questions and options. An option is a `ChoiceEffects`: what counts while the event lasts, and what happens at once. `SITUATION_READERS` in `eventChoiceStage.ts` says what an event means for the player, so new events join by themselves.
- A decision never changes the event or a price. It only changes the player's own people and company.
- `state.eventChoices` holds what is open. The company carries a copy (`eventAnswer`), because `getResults` knows no other state. It is no part of `getLastingProfit`, so nobody can go public with raised prices, and it does not count in AFK mode.
- `CHOICE_PAUSE_DAYS` keeps questions rare. What a decision about prices brought is worked out with and without it, each day.
- The scenarios `event-choices-firm` and `event-choices-company` compare every option with no answer, in two situations each. Differences in the money of the firm are too small to tell from chance. Tried and dropped: letting traders hold cash back or stop trading while the market falls. It cost even weak traders money. Dropped as well: slower lines while people study, because officers then let workers go, and faster learning in the factory, because higher wages came sooner than their use.
- To remove it, delete the three `eventChoice...` files in the engine, the registry, `EventDecision.tsx`, the slice, `eventAnswer`, the stage, the action, `inviteBest`, the feature, the topic, both scenarios and what the compiler then finds.
- Not built yet: questions about single companies, such as a recall (a reader for `company` targets), questions for the hedge fund, and a rule that answers by itself (map point 4.2.5).

## News analysts

- What happens is decided by `events.upcoming`. An analyst's skill only sets who hears of it early (`EARLY_NEWS_CHANCE`), how well they judge its strength (`judge`), and who believes a false story (`decide`). The skills that count are in `NEWS_SKILLS`.
- A `NewsTip` is what one person believes about one story. `storyId: null` marks a rumour. The player must never see that, so `getEarlyNews` reads the same for both.
- Someone with one field hears more about it than someone who watches everything (`EARLY_NEWS_REACH`).
- Traders of the same account use tips. The true part is the `tips` signal, and the wrong part is a temptation, through `getRumour`. So a good trader sees through a bad analyst.
- `tips.records` counts how often a person was right, and the News tab shows it.
- Tips have their own random numbers. The `news-tips` scenario checks what they are worth.
- To remove it, delete `tips.ts`, its slice, stage, signal and `getRumour`.
- Not built yet: a skill step or bonus for news (`getNewsSkill`), an automation trigger on a tip, tips about company reports, and rumours that someone spreads on purpose (a tip without a story).

## Hidden gems and stakes

- An analyst of the firm who covers a sector or everything looks at `SCOUT_SAMPLE` background companies in about `SCOUT_INTERVAL_DAYS`, picks one with `decide` and brings it as a `Find`. Traders decide about it, never the player (Peter's rule. Hiring hidden gems among people stays the player's choice).
- `gemStage.ts`: every `GEM_TALK_DAYS` the analyst tells one more trader, picked by chance and sooner if they like small companies. That trader makes one `decide` with `lookAhead` as the truth, the analyst's skill as help and `GEM_LEANS` as taste, and buys or lands in `refused`. One after the other and not all at once, because with thirty traders the most mistaken one would always buy.
- Such money is stuck, so `getGemMoney` limits it by trader, by firm and by find, and leaves the reserve alone. The buyer is the `keeper` of the stake. They review it every `GEM_REVIEW_DAYS`, sell at once if the firm cannot pay, and get its shares as a normal trade when it goes public. A stake without a keeper (older saves, somebody left) goes to another trader, and the player can sell it only if the firm has no trader.
- The truth is `lookAhead`: it runs the company ahead with `growCompany`, while the rest of the world stands still. So whatever changes how companies grow counts by itself. It is hidden, and the UI shows only the analyst's guess.
- The trap is `getHype`: sales that shoot up look great, but the team often cannot keep up. Good analysts see through it.
- What an analyst says is one entry in `ARGUMENTS`. Skills that count are in `SCOUT_SKILLS`.
- A `Stake` only says which account owns how much of a company. `updateStakes` looks at the result, so founding, listing and closing need not know that stakes exist. The company gets no money from it.
- `getAskedPrice` uses only what everyone can see. If it followed from the truth, the price would give it away.
- `MAX_STAKE_OF_WORTH` keeps one lucky find from making the firm rich. The `hidden-gems` scenario checks that tips of a beginner lose money and those of an expert pay off.
- Scouting has its own random numbers, so it never changes the market.
- To remove finds, delete `scouting.ts`, `gemStage.ts`, the view, slice and stages. Stakes go on without them, and the dealmaker also buys and sells them (`docs/firm-path.md`).
- Not built yet: finds for extra teams, results of stakes in a trader's report card, finds for the hedge fund (`canScout` and the actions take the firm), signing a gem as a supplier or buying all of it, a bonus or skill step for scouting (`getScoutSkill`), and a page for a company you own a part of (`getVisibleStocks`).

## Raw materials

`COMMODITIES` in `src/data/commodities.ts` lists oil, metals (the good `ore`) and farm goods (`crops`). Append an entry to add one: its fund, shocks, screen and notes follow from it.

- The price is the price of the good itself, so there is no second price to keep in step. `getCommodityPushes` is one more source in `PUSH_SOURCES`: the mood of the market, dear or cheap money, and shocks with a title. Together they stop at `MOST_COMMODITY_PUSH`, so no spike stalls a small factory. Over a whole cycle the pushes of the mood cancel out.
- Costs need no transfer. Dear oil goes through the recipes into the costs of each company, and a company pays from its own account when its stage runs. No commodity code touches an account, and `tests/batchO.test.ts` checks that the cash of the firm is the same with and without a spike.
- Each fund is an `EtfDefinition` with a `goodId` and no stocks. It is bought like any other, under the same limits. Traders judge it by the signal `chains` (`getCommodityMove`), which needs skill. `COMMODITY_EDGE` halves what they see of the way back to normal, or it would be free money.
- Dear oil weighs on the mood of all stocks outside Energy (`commodityForces`), by at most `MOST_OIL_MOOD` a market year. What moved a price lists it as "The price of oil".
- `getInputNotes` warns the player's company, `getCommodityViews` tells whom a price helps and hurts.
- To remove it: delete the two files, the component, the slice, `goodId` on funds, the trigger `spike`, the play `oil-shield` and what the compiler then finds.
- People for it: the leaning `goods` (funds of raw materials, and half as much the companies that dig or grow them), traits, items and a skill line in `data/batchP.ts`, and the eye `sees: { chains }`. Not built yet: a trader type of its own.

## Delivery contracts

`deliveries.ts`, worth in `deliveryWorth.ts`, numbers in `data/deliveries.ts`, state `deliveries`, switch `deliveries`. For the trading firm only. The player's company has supply contracts with fixed prices of its own, and the two share nothing.

- Every `DELIVERY_EVERY_DAYS` the trader of the main team with the best eye for raw materials may agree on the price of one good in `DELIVERY_DAYS`, buying or selling. They choose with `decide`, and doing nothing is always possible (`DELIVERY_HURDLE`).
- The partner puts a part of the move ahead into the price (`DELIVERY_PARTNER_SIGHT`) and keeps `DELIVERY_MARGIN`. So nobody earns from knowing what everybody knows, and a weak trader loses a little.
- The deposit leaves `accounts.firm` and comes back with the result. Gain and loss both stop at the deposit, the goods are `DELIVERY_LEVERAGE` times as much. Settled in money, no goods change hands.
- Limits: `share` of the firm's money, or of what the main team can handle if that is less (`getBase`), in all deposits (the player picks, 5% at first), an equal part per good, half of the free cash, and at least `DELIVERY_LEAST`, so a young firm has none.
- What runs counts in the worth of the firm. It goes to the trader by `noteResult`, so it is on the report card. Rivals have `null` and see nothing of it.
- Measured with only the prices of goods running, 16 seeds of 16 market years for each skill, gain per dollar of deposit, ± is 95%: skill 15 -1% ±3% (536 contracts, 49% won), 45 +2% ±3% (511, 50%), 70 +6% ±4% (459, 61%), 99 +13% ±4% (362, 69%), 200 +15% ±4% (294, 71%). With a margin of 1% even a beginner gained 4%, which was free money.
- To remove it: delete the files above, the slice, the stage, the action, the part in `Commodities.tsx`, the feat `deliveries` and the feature.
- Not built yet: contracts for extra teams and the hedge fund, partners with a character, delivery to the player's own plants.

## Credit and crowding

`engine/credit.ts`, numbers in `data/mastery.ts`, switch `creditRegime`. The credit regime (`easing`, `neutral`, `tight`, `credit_stress`) follows from how far the market cycle is, so nothing is saved. It adds a small doubt for dividend traders (payers) and options traders (bets on a rise, and their share purchases). `getCrowdingIndex` and `getBorrowBps` show on a company page. Masters count a stock as crowded sooner. The cycle alone moves no price. Not built: a short seller.

## Borrowed shares and squeezes

`engine/shorting.ts`, numbers in `data/shorting.ts`, switch `shortBorrow`. A bet on a fall is a put. The seller covers it with borrowed shares, so the account that holds it pays `getBorrowBps` on the value of the shares once a day (`chargeBorrow`). What its cash cannot cover is owed and comes off the payout. The trade shows it as `borrowCost`. Weaker traders take smaller puts on crowded stocks (`getHedgeRoom`). A squeeze is a crowded stock whose price is above its recent average: it swings more (the force `squeeze`), able traders shy from new puts and give theirs back. It takes a very large firm, or rivals, to crowd a stock that much. To remove it: delete the two files, the stage, the force and the calls in `desk/optionOrders.ts`.

## What analysts read early

`engine/catalystIntel.ts`, numbers in `data/catalystIntel.ts`, switch `catalystIntel`. Only analysts of the same account. Two signals: `deals` (talk of a sale, or a sale under way, weighed by how sure the analyst is) and `outlook` (the part of the next report that comes from a changed outlook, taken off `reports` so that it counts once). A surer analyst makes traders think of both more often. Surer with more skill and mastery, and more for the analyst's own sector. Not built: a lead beyond the next report.
