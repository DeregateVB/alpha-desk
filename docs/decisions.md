# Decisions

How skill turns into a choice, for every job.

## Decisions

- A stage lists the options with their real value and calls `decide(rngState, options, skill)`. Doing nothing is worth 0. Skill decides how many options a person notices and how far off they judge them, by the curves in `src/data/skillCurves.ts`.
- `judge` is one guess, such as an analyst's price target.
- `temptation` on an option is what it wrongly seems to be worth on top, such as a stock that just ran up. Beginners fall for it, and the best see through it.
- `skill` on an option replaces the person's own, for example where an analyst helps.
- `Leanings` are what a person is drawn to, whatever it is worth. An option says in `leans` which way it goes, and `decide` takes the leanings of the person. Character and what the player asks for are both leanings, joined by `addLeanings`. So the player nudges people and never forces them.
- `picked.reason` says what spoke for a choice most, so that people can tell why they did it.
- Only leaders of regions have leanings so far. `getLeanings` in `minds.ts` is the only place that adds them up, so that no stage knows where a leaning comes from. A new direction is one word in `LeaningId` and its words in `LEANING_WORDS`.
- Everyone who decides uses this: traders, risk officers, office managers, analysts, officers of companies and CEOs. A new kind of leader does too.

## Thinking

- Peter's rule: skill means better thinking, not better luck. It has to be so for everyone in the game in the end, one job after the other. Traders are first.
- `think` in `thinking.ts` knows no job. Clues go in, and an `Opinion` with every step comes out: which clues came to mind (`CLUE_NOTICE`), whether they stopped at what a clue seems to mean at first (`glance`, `CLUE_DEPTH`), how far off they added it up, and how sure they are (`SELF_KNOWLEDGE`).
- `knows` is how much they understand, and `sure` how much they think they do. The gap is what makes a beginner bet everything on a headline. Whoever is honest with themselves trusts a great number less, and trades smaller.
- The luck follows from a `key` and not from `rngState`. So an opinion can be read at any time, also by the UI, never changes the game and is never saved.
- To let another job think: turn what there is to see into `Clue`s, call `think` with a key of the person, the matter and the time, and give the result to `decide` as `belief`. An option without a `belief` is guessed as before.
- For traders, `opinions.ts` does this. Each entry of `SIGNALS` says which skill it takes (`skill`), how rarely people think of it (`hardness`) and what it seems to mean at first (`glance`). A trap such as hype is one entry in `getTrapReader`.
- A closer look (`isStudied`) finds more and errs less, and that opinion lasts `OPINION_DAYS`. A first impression changes after `IMPRESSION_DAYS`. With one length for both, weak traders studied the same bad idea again and again, and a new firm stood still for minutes.
- `getSize` turns an opinion into the size of a trade. This and the number of assets that someone follows (`WATCHLIST_SIZE`) are most of what a great trader earns more than a good one.
- With hardly any of their budget free, a trade has to beat the best new idea and not only idle money (`getBar` in `desk.ts`). So traders swap, and good ones gain by it while weak ones only pay for it. Without it, a trader held on for minutes, because an opinion no longer changes by chance.
- `getThoughts` is what all traders think of one asset, for the Market tab, with the money they would put into it.
- The `skill` scenario and `tests/thinking.test.ts` compare a beginner with a master.
- Not built yet: other jobs than traders.

**Thinking ahead.** The signal `chains` is what prices of today do to a stock later: dear oil, then dearer transport, then less profit for whoever ships a lot.

- `forecastGoods` runs the prices of goods ahead by the same rule as `updateGoods`, without chance. So a new good, recipe or push counts by itself. `getChainMove` says what that does to a stock over the time that traders look ahead.
- At first glance it is nothing (`glance` 0), and few think of it (`hardness`). It adds a chance that a beginner hardly sees.
- `getChain` finds the goods behind it for the story of the trade, and `TradeThought.chain` keeps them.
- Measured: the forecast comes true (stocks move about as far as it says). In the same market, masters who think ahead earn about 0.9% ± 1.1 more a year than masters who do not, and weak traders gain nothing. Whole games with and without it are too different to tell. Compare people within one game for effects this small.
- It costs about 6 ms per market day with 180 stocks. The forecast is shared by all traders. Working it out for a part of the stocks each day would be the first way to make it faster.
- To remove it, delete `chains.ts`, `forecastGoods`, the signal, its entry in `MISTAKES`, `chain`, the topic and what the compiler then finds.
- Not built yet: chains that go through customers, such as a boom in computers that helps the makers of parts, and analysts who think ahead.

**Learning from mistakes.** `reviewTrade` looks at each trade of a trader once it is over. `findMistake` compares what they thought with what was noted as true: the largest part that made them expect too much. A good idea that went another way is no mistake.

- `MISTAKE_INSIGHT` is the chance to see it, by self-knowledge. After a win it is squared, because few people question what made them money. So average traders learn most: beginners make many mistakes but see few, and masters make few.
- `state.mistakes` only counts lessons by person and matter. `getTaughtSkill` and `getTrapLeft` say what they are worth, for that matter alone. It never runs out, and never closes the whole gap to the top.
- The luck follows from the trade, so nothing else changes by it.
- Measured with 24 traders of a skill, 30 lessons in everything against none: about 1% more a year (skill 5, 35 and 50 gain, 20 does not, each ± 1.5 to 2). One to four lessons an hour.
- Another job learns the same way: give it matters in `MISTAKES`, and call it where the result is known.
- To remove it, delete `mistakes.ts`, `src/data/mistakes.ts`, the slice, `mistake` on `DeskTrade`, the feature, the topic, the test and what the compiler then finds.
- Not built yet: mistakes in selling, such as a panic (needs a look at the price some time later), wrong lessons that make someone worse, and mentors who pass lessons on.
