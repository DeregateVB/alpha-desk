# Batch A: what the audit found

2026-12-30, on `main` at `e8049a9`. Read only: no rule, number or price of the game changed. Run it again with `npm run balance -- --audit`.

Played on: four saves of Peter from December 27 and 28 (9, 12, 16 and 18 hours old, 10 minutes each) and the ten stations (5 to 200 hours, 5 minutes each). One run per firm, so shares are a picture and not a measured balance. The money of the stations after 5 hours is rough (`docs/tools.md`).

## 1. Idle cash

Nothing is broken. Three layers keep money idle, and which one matters depends on the size of the firm.

| Firm | Regime | Cash | Reserve | More than the traders handle | Theirs, but not used |
|---|---|---|---|---|---|
| Save 1, 9 h | downturn | $77,000 | 11% | 0% | 89% |
| Save 2, 12 h | expansion | $206,000 | 19% | 0% | 81% |
| Save 3, 16 h | downturn | $2,965,000 | 10% | 85% | 4% |
| Save 4, 18 h | downturn | $4,679,000 | 10% | 77% | 13% |
| Stations, 50 to 200 h | both | $5 million and up | 0% | 93 to 100% | 0 to 7% |

- **Handled money.** `getHandledMoney` grows with skill, level, items, room and program, and the cash grows faster. In save 4 three traders handle $778,000 of $4.7 million. More people, levels or `stretch` are the ways out today.
- **The reserve is not it.** `getInvestable` takes the 10% of cash and of what traders hold. Stakes and hidden gems are not in it.
- **Opinion.** When traders have room, 70 to 92% of what they look at promises less than `DESK_HURDLE`, 8.6% over the time they look ahead.
- **A downturn stops the macro trader.** `marketDown` in their nature gives `bold` -0.6, and with the rest of the person -0.75. That takes 12% of the order off every purchase (`LEANING_STRENGTH` x `DESK_JUDGMENT_SCALE`), more than the whole hurdle. Only `funds` makes up for it. In save 1 they searched 108 times in one industry and wanted something in many of them, always against their character (`leaning`), and never bought.
- **Narrow fields.** An industry gives 10 to 17 assets to follow, the whole market 90 to 130. In save 4, 34% of the searches of the quant trader in one industry came to nothing. In save 3 the same person worked on the whole market for a client, and none did. They chose the industry themselves (`calling` and `dream`), and in save 1 Peter's wish kept the macro trader in one.

## 2. Size of the day trader's orders

- A usual purchase (the median) is 9 to 20% of what they might invest, at every age of a firm but in one station. That follows from `POSITION_SHARE`, and from `SIZE_RANGE`, which halves an order they are not sure of.
- They handle little by design: `bookLimit` 24,000 against 46,000 of a quant trader. In save 4 that is $148,000 against $475,000, so in a firm with millions they look as if they stopped.
- Tiny orders are leftovers. `MIN_DESK_ORDER` is $100 for everybody, so the last bit of a full budget still becomes an order. In save 2, 14 of 58 purchases were below $1,000. In that one station half of them were below $225, for somebody who handles $20,000.
- In the saves only money ever made a wish smaller, never the supply of shares. They have no risk officer.

## 3. Inverse fund (ADXI)

- It bets against 3 of about 180 stocks (`nova`, `helio`, `mercy`, or who followed them), with 9 to 56% each. It is a bet on three companies and no hedge of the market. ADX3 holds the same three, the funds with a `rule` hold up to the whole market. `replaceConstituent` works: when one left, another took its place.
- Only somebody who works on the whole market can follow it, or on the sector `Inverse ETF`. Specialists never see it, also in a downturn.
- Traders judge it by what they think of the three stocks, not of the market. In saves 3 and 4, both in a downturn, 92% of the searches that saw it said no. It was held on 0 to 7% of the days in the saves, and on 82 to 100% in three old stations in good times.

## 4. People who look for a job

- Recruits: 4 places (5 with the address book), nearly always full. Each stays 180 to 360 market days, which is 3 to 6 minutes, and one new person comes about every 50 to 100 seconds. The pool is saved.
- There are only 2 to 4 different jobs among them at a time. Nothing evens that out without an HR manager.
- Applicants: 35 models, 24 to 35 of them wait. Each stays for 50 minutes, and they follow from the seed and the time, so nothing is saved and loading brings the same people.
- Nobody can be asked to wait. Whoever looks away for 6 minutes has lost all of the recruits.

## 5. Pace of decisions

One rule sets it for everybody: `LOOK_DAYS` x skill x `lookMult` x program x hurry, and `LOOK_AGAIN_DAYS` when nothing looked good. Clients have no rule of their own, and none was added.

| Trader | A look | Decisions per minute | Trades per minute |
|---|---|---|---|
| Day trader | 1 to 6 s | 10 to 34 | 3 to 31 |
| Quant trader | 7 to 20 s | 4 to 10 | 0.3 to 7 |
| Junior trader | 22 to 36 s | 1 to 4 | 0.6 to 3 |
| Macro trader | 30 to 72 s | 0 to 3 | 0 to 3 |

- **The program of the systems engineer stays at home.** `getProgramEffects` counts only for the account of the firm. In save 4 it brings a look of the quant trader down to 7 s, and in save 3 the same person takes 16 s for a client. Analysts also only help in their own account. So people are slowest exactly where a deadline runs.
- **The same idea again and again.** A first impression lasts 12 days (`IMPRESSION_DAYS`), an opinion after a look 60 (`OPINION_DAYS`). Nothing remembers a "no", so a fast specialist studies it again. In saves 1, 3 and 4, 60 to 66% of the final looks of the day trader were at something they had turned down less than a minute before. With the whole market it is 0 to 13%.
- An empty search takes 18 s for everybody. No skill, perk, item or program changes that.

## For later batches

**Batch B took up 1, 2, 6 and 7** (see `development-state.md`). The numbers above are from before it.

Ideas only, each through a layer that exists. Peter decides.

1. Carry the program, or a part of it, to a client: `getProgramEffects`.
2. Let a "no" after a look count as doubt: `secondThoughts.ts`.
3. Smallest order as a share of what somebody handles instead of $100: `desk/options.ts`.
4. How strongly `bold` pulls in a downturn: `parts` of the macro trader in `src/data/traders.ts`.
5. A `rule` for the inverse fund like the other funds: `src/data/assets.ts`. This needs a look at old saves, because a fund keeps its members in `listings.funds`.
6. `LOOK_AGAIN_DAYS` with skill or `lookMult`: `looks.ts`.
7. Somebody who asks a recruit to wait: `recruits.ts`, through the HR manager.
8. Gaps in the effects: "Not wired" in `docs/EFFECT_REGISTRY.md`.

Not found out: how much money any of these would bring, and why Peter's firm grew the way it did before the saves.
