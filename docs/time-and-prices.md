# Time and prices

For everything that takes time or costs something.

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
- After `giant` the stages may jump: `colossal` is a hundred times more. The next one goes behind it.
- Not built yet: a look at what players really earn per stage.

## Pace of the trading firm

Peter's rule: Peter is the standard, with the game open 6 to 8 hours a day beside other things for months. So count in open hours. `CHAPTERS` in `balance/journey.ts` says where both worlds should be after 1, 45, 125 and 500 of them.

- A market year is over in 4.2 minutes, so an open day has more than a hundred of them. Whatever earns a share of the money, however small, explodes. Only a limit that does not grow with the money can hold the firm, and that is what its people handle (`getHandledMoney`). It is the same idea as in the company, where people limit the lines.
- What a trader brings per minute is what they handle, times what they earn a year, divided by 4.2. Skill counts in both, and levels only in the first (`BOOK_BY_LEVEL`). To make the firm slower or faster, change `bookLimit` for the first hours and this curve for the rest, never the returns.
- Offices and the trust of investors (`FUND_MIN_FIRM_WORTH`) are priced for the hour in which they should come.
- Before, each level added 35% of what someone handles at level 1. Measured in the real game, $8,000 and two beginners without a click made $250,000 to $375,000 in 100 minutes (4 games). It was no bug and came from no single change: traders earned about as much a year on their shares before they learned to think.
- Now, with someone who looks in every half hour, has two traders and takes clients: the first office after 2 to 2.5 hours (4 real games on 2026-12-25). Whoever hires an analyst as the second person needs more than 3.5 hours, because one beginner cannot pay for that. `npm run balance -- --journey firm --hours 500` works out the rest without a market, from measured returns (`RETURNS`): about $5M after 45 hours with the trading floor just bought, and a fund at 80 to 100. That is rough, and it leaves out clients.
- Everyone reaches level 99 there after about 200 hours, because gear and offices speed up learning, and then nothing grows any more. Not built yet: something that follows after that.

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
