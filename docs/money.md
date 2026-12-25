# Money

Accounts, savings and loans.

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
- A goal is a kind with a few arguments, such as a site and a number of lines. Its price is never saved. `GOAL_KINDS` says what it is and costs today, and null once it is done, so it leaves the list by itself. `GOAL_ACTIONS` in `actions/savings.ts` buys it with the normal action.
- `<SaveFor>` next to a button that buys puts it on the list. `runSavings` buys what the player ticked, in the order of the list.
- To add something to save for, append an entry to both registries and a `<SaveFor>`. For another world, spread its goals into `GOAL_KINDS` and add it to `SAVINGS_WORLDS` in `savingsView.ts`.
- `companySpenders.ts` and `firmSpenders.ts` list who may spend money of each world. Anyone new who does goes there too.
- To remove it, delete the `savings...`, `goalKinds`, `...Goals` and `...Spenders` files, `SavingsList.tsx`, `SaveFor.tsx`, the slice, the stage, the feature, the topic, the journal kind, and what the compiler then finds.
- Not built yet: hidden gems as a goal (they wait only a short while), saving only a part of the profit so that a long list does not hold staff back, and loans as a goal.

## Rescue loan

- A firm with nothing left gets one loan per game. Everything about it is in `src/engine/rescue.ts`, the `rescue` slice and the `RESCUE_...` constants.
- Gear and the office refund count as money, so the player uses those first.
- It is paid back only from what the firm is worth above `RESCUE_REPAY_FROM`, so paying it back never makes the firm broke again.
