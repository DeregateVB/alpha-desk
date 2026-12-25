# The long path of the trading firm

Stages, clients and the hedge fund.

## The path of the trading firm

- `FIRM_STAGES` is the long path, and the player's own job changes with each stage. `followPath` moves the firm up once all goals of the next stage are true at the same time. It never falls back, so a bad time takes nothing away.
- A stage opens something new and never locks what was there before. The system that opens asks `hasStage`, so stages know no system.
- `GOALS` reads everything that a stage or milestone can ask for. A new system adds one entry.
- `FIRM_MILESTONES` count only the first time. Reputation is their sum and is never saved. It must stay hard to repeat, or the player would only do the same thing again and again.
- An older save starts at what it has reached, by `catchUp`, without news about it.
- To remove the path, delete `firmPath.ts`, `firmStages.ts`, the slice, the stage, the card, the two journal kinds, and `hasStage` where systems ask for it.
- Not built yet: branches in other regions, reputation that brings better recruits (`updateRecruits`), special desks, and goals that need a history, such as a downturn without a loss.

## Clients

They come from the second stage on. A `ClientJob` lends one trader to a client, whose money lies in an account of its own (`getClientAccountId`), so the desk trades for it like for every account.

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
