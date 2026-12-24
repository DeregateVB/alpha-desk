# Subsidiaries and raw materials

Takeovers, CEOs, contracts and mines.

## Subsidiaries

The player's company can take over companies that make one of its inputs, or the same product. They run on the same model as before.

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

## Visits in the group

What only the heads of a subsidiary can do (`costTrick`, `lendTeam` and `shareKnowHow` in `STAFF_TASKS`). Everything is in the two files and `visits` of the company that gets the help.

- Now and then (`VISIT_CHANCE`) a head goes to the owner or to another subsidiary for `VISIT_DAYS`, picked with `decide` by what it is worth there. The CEO never travels, so an empty job loses it.
- Only one visitor of each kind counts at a company. Otherwise many small subsidiaries would make a large one better without end.
- Whoever needs the effect asks `getVisitHelp`. Another kind is one entry in `VISIT_KINDS` in `src/data/groupVisits.ts`, a task, and what it is worth in `VALUES`.
- The luck of each visit follows from the ids and the day, so nothing about it is saved and nothing else changes.
- The `group-visits` scenario checks that better heads save more, and that visits stay a small part of the profit. What teams and know-how bring is too small to show in the money there.
- To remove them, delete the three files, their readers, the stage, `visits`, the tasks, the feature, the topic, the scenario and what the compiler then finds.
- Not built yet: the player asking for a visit (a leaning in `decide`), and visits between plants of the own factory.

## Raw materials and parts

Goods that are `raw` come from the ground. `getNeed` counts them along the whole chain, so a maker of cars also needs ore. Everything here is in `materials.ts`.

- A `SupplyContract` fixes the price of one of the `SUPPLY_GOODS`, a raw material or a part, for `CONTRACT_DAYS`, for as much as the company needs on that day. It is a bet: the maker's own product gets dearer with its inputs anyway, so a contract pays off when the price rises and costs when it falls. The price holds a part of what is unusual today (`CONTRACT_PRICE_WEIGHT`) plus `CONTRACT_MARGIN`. Small suppliers are cheaper, but the contract ends if one goes bankrupt.
- `signCheapContracts` signs without the player, up to `contractLimit` percent of the normal price. An unusual price passes, so the time to sign is while a material is cheap. Comparing with the price of today lost money, because it signs what is dear. The usual limit is 96%, because 100% only broke even. `contractsSaved` is what all contracts have brought. It never signs for what an own mine makes or will soon, and hands over to the mine when a contract ends.
- A mine is a subsidiary with a CEO, from `MINES`. The player gets a permit (`claims`), then builds it. So who runs it, what it saves its owner and how it is sold needs no code of its own.
- It earns with the price of its material. `mine.left` falls with what it sells, and an empty mine closes. `getSaleValue` counts only the years that are left, and never more than it cost to build.
- `MINE_COST_RISE` makes each further one of a kind dearer, because the best places go first.
- The `mines` scenario checks that each kind pays off without being a money machine, that contracts signed without a look at the price cost a little, and that the rule brings a little.
- To remove it, delete `materials.ts`, its view, tab, registry, stage and actions, and the three fields on `CompanyState`. Mines in a save go on as normal subsidiaries.
- Not built yet: contracts for parts without a `market`, contracts for longer or for less than everything, a buyer who signs them (an officer with `decide`), finding deposits of different size (a roll in `createMine`), upgrades of a mine, events for crops and timber, and mines of rivals that run empty (give them `mine`).
