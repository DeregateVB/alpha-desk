# Calls and puts

Bets on where a price is going. Peter's plan calls them options. Feature switch `options`.

## How it works

- A trader whose nature has the ability `tradesOptions` may buy them, today only the options trader. `mayTradeOptions` in `src/engine/desk/optionOrders.ts` is the one place that decides it.
- `src/engine/options.ts` knows what one is worth and who has which. `desk/optionOrders.ts` says when a trader wants one, buys it and closes it. `desk/carryOut.ts` picks between shares and options for any plan of the desk. The slice is `state.options`, loaded by `save/options.ts`.
- They are two more entries in `ORDER_SOURCES`. So opinions, `decide`, the time to study, second thoughts after a no, the risk officer and the story of a trade are the same as for shares. There is no new timer: one stage, `settleOptions`, ends what has run out.
- An open one is a `DeskTrade` and a look with `option` set. `getDirection` turns "buys a put" into "expects a fall", for everything that asks which way somebody bets.

## Money

- **Deposit.** The whole premium leaves `accounts.firm` on the purchase. It is the deposit and the most that can be lost, so nobody ever owes anything, and there are no margin calls.
- **Other side.** The seller stands outside the firm, like the people who sell shares. They put the most that a contract can pay aside (`getCollateral`: `OPTION_MOST_PAID` of the strike), so they always pay. `options.seller` counts premiums and payouts, and a test follows every dollar.
- **Accounts.** Only the money of the firm. The company, clients, teams and the fund have none of it, and `closeContract` pays into the account that is written on the contract.
- **Limits** (`OPTION_LIMITS`): premiums of all open ones are at most a tenth of the worth of the firm, 15% of what the trader may invest and 3% of the worth of the firm in one company. They count what was paid, so a loss makes no room for more. The room of the risk officer for a company, the reserve and the budget hold as well.
- They count in the worth of the firm, in what a trader has invested and in the reserve, at the price that the seller would pay now. They are not in the depot, which only knows shares.

## The price

- The usual formula for a call or put (Black and Scholes) without interest, minus the part above the most that is paid.
- **Swing** (`getSwing`): from the price of the last 6 minutes. The small steps of a price say too little here, because reports and news come on top. Measured on all stocks of a firm at 15 hours, six times 180 days: small steps of 3 / 5 / 8% a year went with real swings of 8 / 11 / 13%. So it is `least` and `weight` times the steps, as two sides of a right angle. A report always lies within the term, so it must be in the price, or buying before reports would be free money.
- **What the seller sees** (`OPTION_SELLER_SIGHT`): 40% of what will really move the price, from the same signals as everybody. Measured on four markets, six times 180 days: stocks do 83% of what the signals say, and on average they do not grow at all. A seller who knows nothing loses to anybody who has heard that cheap stocks tend to rise: then the options trader made 28% a year at skill 70 against 9% for others, and 6% at skill 20. `getMoveLeft` lets the expected move count only once, or somebody could give a call back for a rise that is over.
- **Suspicion** (`OPTION_SUSPICION`): a bet against the seller is cheap, so every mistake of the buyer looks like a bargain, and even a trader of skill 90 lost a quarter of what they paid. Now the buyer gives up a part of such a view, by skill.
- **Margin** (`OPTION_MARGIN`): what the seller wants to earn, both when selling and when taking one back. So chance alone loses.
- Measured on 2026-12-31, one trader with $40,000 over 500 days, 12 games each: skill 20 gets back $0.87 for each dollar, skill 70 $1.26. Over 4 market years the options trader makes 1.0% (give or take 0.6%) a year at skill 20 and 5.8% (2.1%) at skill 70, next to 0.7% and 9.2% for a trader of shares, with a worst fall about three times as deep at skill 70. The result is very sensitive to the sight of the seller: 0.15 gave back $2.76 at skill 70, and 0.5 only $0.75 (both without suspicion).

## Special cases

- The trader leaves, goes to a client or changes the desk: it runs to its end by itself, and the firm gets the money.
- The stock leaves the market: settled at once at what its shares are paid out with (`settleContracts` in `LEAVING_STEPS`).
- The feature is switched off: no new ones, and those that run go on.
- AFK mode: the clock of the market stands still, so nothing runs out.
- A rival firm has `options: null`, so its options traders only buy shares.
- An unreadable contract in a save gives its premium back.
- They make no feats, no memories, no lessons from mistakes and no proof for perks, because each one wins or loses most of its price and would drown everything else.

## To remove it

Delete the three files, `carryOut.ts` (call `placeOrder` again), `save/options.ts`, `src/types/options.ts`, the slice, the stage, the ability and `option` wherever the compiler finds it.

## Not built yet

- Selling calls or puts, which would need a real margin account. `getCollateral` is where that starts.
- Protection for shares that the firm has, and options for clients, teams and the fund.
- A seller who buys shares to cover themselves, so that many calls lift a price.
- A risk officer who closes one. Today they only refuse a purchase.
- A setting for the player: how much of the firm may be in them.
