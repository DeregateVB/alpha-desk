# Development state

Last update: 2026-12-31, Batch G on top of pull request 193.

## Current active batch

Batch G of `docs/BATCH_PLAN.md`, done with the pull request that brings this file. Batch F is completed (pull request 193, SAVE_VERSION 9, 1,982 tests).

- 299 stocks in 16 industries instead of 179 in 10: `src/data/stockLists/newIndustries.ts`. This is the first stage. The plan names 35 to 65 per industry, and `listStock` rows are all that is needed for more; measure speed and supply (`trade.ts`) with each stage.
- Tags, home cities and sizes (`tags.ts`, `homes.ts`, `getCapTier`) are read by people, and `AssignmentScope` has no new entry.
- Traders compare with rivals (`peers.ts`), look at neighbours before the whole market, and doubt a stock that much of their desk's money is in already.
- `spinOffs.ts`, deal rumours in `mergers.ts` (`getDealState`), buybacks that take shares away, outlooks in reports (`guidance.ts`), and a `chronicle` of four turning points per company.
- Hot, warm and cold prices: `findHot`, `getCloseLooks`, `COLD_TICKS`. A hidden tab plays on and draws nothing.
- Every part has a switch: neighbours, watchTurns, peers, crowding, dealRumours, spinOffs, catalysts, homeCities, coldPrices.
- Bug found and fixed: calls and puts of the player's firm on a stock that left the market were never settled.

## Open after Batch G

- More stocks per industry, see above. Tickers of 2 to 4 letters and names are checked by the tests.
- What each new switch is worth to a trader is not measured one by one.
- Crowding counts only the money of one's own account, and has no tie to `slippageMult` and `bookLimitMult`.
- Short interest and credit cycles belong to Batch H.

## Open after Batch F

- Recruit ceilings by the name of the firm, mentors, Star Magnet (`starMult`), see `docs/people.md`.
- Client traders hear what the analysts of the office hear early. What analysts find out about bosses still stays with the account.
- The trader card says why they buy nothing. The office shows how long the cash pays running costs.
- `readCurve` is faster, with the same results. Perk bonuses were cached already (`person.ts`), so nothing was added there, and no background work was found worth cutting.
- Audit: lines above their cap, counted per number added over all steps, are 11, by at most 0.04, and a test keeps it. `trader-types` (8 games): calls and puts give back $0.82 per dollar at skill 20 and $1.25 at 70. Quant traders hold 4.4 trades at once against 3.2 of a macro trader, where the check wants 2 more; within chance, left as it is.
- Not measured: veteran item and title scaling in long runs, and what the recruit ceiling does over hundreds of hours.

## Open after Batch E

- The balance of the new content is not measured piece by piece. Items and titles make a veteran clearly stronger.
- Born perks of factory people and CEOs that were never saved are drawn anew from the longer lists, and have no uncommon or epic ones.
- Some skill lines go a little above the cap of their rarity, as the catalog asked.

## Completed

- Working files for batches (pull request 187).
- Batch A (pull request 188), an audit without changes: [batch-a-findings.md](batch-a-findings.md).
- Batch B (pull request 189).
- Batch C (pull request 190).
- Batch D (pull request 191).
- Batch E (pull request 192).
- Batch F (pull request 193).

## Open

- Calls and puts: selling them, protecting shares with them, and options for clients, teams and the fund. `getCollateral` is where a real margin account would start.
- The price of options is very sensitive to `OPTION_SELLER_SIGHT`. Measure again after any change of what moves prices.
- There is no short seller, and no new pictures for the new types.
- Past level 99 there are small rewards at 110, 125, 150, 200, 250 and 300 (`src/data/experience.ts`). Titles and choices would go into the same list.
- Firms with an options trader over hundreds of hours are not measured. Neither are the new analysts on the market.
- Report cards do not show dividends yet, only the card of the trader does.
- Keys that were proposed and not built: `docs/EFFECT_REGISTRY.md`, "Not wired".
- There are no pictures for the new offices and gear. A badge stands for each, as for the old ones.
- There is still one place for an extra team. Two chiefs who change places can only be seen in a test until there is a second one, and before that traders have to take turns (`docs/engine.md`, "Speed").
- Not measured: what a known firm gains from better recruits over many hours.
- A rival firm only climbs the road and never picks an office beside it. Its options traders only buy shares.
- From Batch B: early news and what analysts find out about bosses stay with the account of the firm, doubts count for purchases only, and an order that the risk officer refused leaves no doubt.
- The rest of the list in the findings of Batch A.

## Save migration status

- `SAVE_VERSION` stays 9 (`src/engine/state.ts`). No migration was needed.
- From Batch G, optional as well: see "From Batch G" in `docs/SCHEMA_SNAPSHOT.md`.
- New and optional in a save: the slice `options`, `income` and `isAway` on a position, `option` and `income` on a trade in the log, `option` on what somebody studies, `record.dividends`. A save without them behaves as before.
- New ids of archetypes and candidates. Levels above 99 load as they are, up to `MAX_STAFF_LEVEL`. A person of level 99 keeps their points of experience.

## Last checks

On 2026-12-31, with the code of this pull request:

- `trader-types`, each type alone at skill 20 and 70: junior 0.9% and 8.9% a year, day -0.9% and 7.0%, macro 0.8% and 6.2%, quant 1.4% and 7.2%, dividend 1.6% and 4.9%, specialist on the whole market 1.4% and 9.9%. After the price of options was tuned, only the options trader was played again: 1.0% and 5.8%, next to 0.7% and 9.2% for a junior in the same games. One remark was there: a quant trader has fewer trades open than the check wants.
- Calls and puts: skill 20 gets back $0.87 for each dollar, skill 70 $1.26.
- Several thoughts at once and a look outside: numbers in `docs/desk.md`.
- `--journey firm`, one fast game: the best trader is at level 37 after 45 hours, 52 after 100, 69 after 200, 83 after 300 and 105 after 500.
- `--together sideThoughts,spillover,options` at 15 and 50 hours, 48 short games each: calls and puts bring a firm of 50 hours $105,309 (give or take $52,717) of $12.2M. The rest is within chance or tiny.
- `npm run balance -- --health`: one remark, the known one about a careless player.
- `npm run balance -- --robot`: nothing broke but the known small differences after loading. A bought call that lost an empty list was one of them and is fixed.
- `npm run ready`: the result is in the pull request.

## Next steps

1. Peter makes the next batch active in `docs/BATCH_PLAN.md`.
