# Development state

Last update: 2027-01-01, Batch P.

## Current active batch

None. Batch P is done with the pull request that brings this file. SAVE_VERSION stays 11.

## Batch P

Built: house rules of staff by stakes and fit, sets of rules, rules in extra teams (`docs/desk.md`, "Staff who run rules" and after it), delivery contracts and people for raw materials (`docs/market.md`, `src/data/batchP.ts`), dividends in the report card (`docs/perks.md`, "Report cards").

Measured, ± is 95%:

- `roi-rules`, firm after 50 hours, 24 games (12 each) of 2 market years, only with rules on. Orders judged at the moment they go out, by what the signals really say: a master (skill 200, level 260) 89% ±2% good ones, a beginner (skill 15) 54% ±15%. Together they were worth +0.40% ±0.11% of the firm for the master and -0.11% ±0.18% for the beginner, and a master's rules placed 72 ±23 orders against 38 ±22. **So masters clearly choose better.** In the gain of the whole firm it does not show: $1.59M ±$1.17M with the master, $1.68M ±$1.23M with the beginner. The difference of about half a percent of the firm is far below what chance does in 12 games. The same orders 60 days later, by prices: -0.08% ±0.06% against -0.13% ±0.11%, also too close to call, and below 0 for both, because what a rule sells usually rises on a little and the card does not count what the free money does next.
- Why Batch O saw nothing: trades last only minutes, so rules with 15% or 20% almost never met one.
- Delivery contracts, only the prices of goods running, 80 games (16 per skill) of 16 market years: gain per dollar of deposit -1% ±3% at skill 15, +2% ±3% at 45, +6% ±4% at 70, +13% ±4% at 99, +15% ±4% for a master. 2,162 contracts.
- `--health`, 15 games: the same one oddity as on main (`firm-015h-1`, careless: traders own nothing for 67% of the time).

## Open after Batch P

- **Real devices are still not checked: no phone, Surface or monitor.** The changed screens were looked at in a browser at 1180 wide, the market tab also at 390, without sideways overflow.
- The two `trader-types` checks that fail since Batch O (day trader without news, quant with few trades at once) were left alone, as Peter asked.
- Whether staff rules make a firm richer is still not proven, only that masters choose better orders. Chiefs who pass rules on were tested for what they do, not for what it brings.
- The ranking of teams counts trades without dividends. What had built up on a trade sold before the payout counts for nobody.
- Two rules with the same trigger have the same name on their cards, such as half gains and all gains.
- Not built: chiefs with rules of their own, rules that buy for a team, a trader type for raw materials, contracts for extra teams.

## Batch O

Built: raw materials (`docs/market.md`, "Raw materials"), staff who run rules (`docs/desk.md`, "Staff who run rules"), and the two promotions (`docs/people.md`, "Promotions").

Measured, ± is 95%:

- Promotions, `roi-gates`, $30,000, 3 market years, 40 games per variant on seeds that no setting was picked on: Day Trader $2,829 ±$519 against $1,935 ±$324 as an intern (+$893), Quant $5,391 ±$647 against $4,530 ±$638 (+$861). Industry Specialist, not changed, 24 games: +$2,053. Officers and chiefs were not measured again: their numbers are those of Batch N (8 and 12 games).
- `--together ruleStewards,commodities --at 100`, 128 games of 2 market years: staff rules -$6.1M, raw materials -$1.2M, each ±$15.1M of $112.9M, so nothing beyond chance. Both on top of each other show +$52.7M ±$30.2M. Do not believe it: neither shows anything alone. 2 market years are also too short for staff to judge many rules.
- `trader-types`, 160 games of 4 market years, yearly return at skill 70: Day Trader 10.6%, Quant 10.4%, Industry Specialist 10.0%, junior 7.5%. Two older checks fail since the promotions pay: a day trader also beats a junior without news (9.9% against 6.9%), and a quant holds 2.8 trades at once against 4.1 of a macro trader (the check wants 2 more; Batch F measured 4.4 against 3.2). Both follow from no longer leaving money idle. The checks were not changed. If the day trader should need news again, that is the next thing to tune.
- `roi-rules`, firm after 50 hours, 40 games (10 per variant) of 8 market years, gain of the firm: a beginner (skill 15) $8.2M ±$2.6M with rules and $7.2M ±$3.0M without, a master (skill 200) $8.1M ±$2.5M with and $9.0M ±$3.6M without. **Rules run by staff have no proven worth in money, and a master's are not proven better than a beginner's.** They differ in which plays they know, how often they look and how well they judge, which the tests check. Next step, if it should show in money: more at stake per rule, or plays that fit one trader.
- `--health`, 15 games: the same one oddity as on main (`firm-015h-1`, careless: traders own nothing for 67% of the time).

## Open after Batch O

- **Real devices are still not checked: no phone, Surface or monitor.** The rules and market tabs were looked at in a browser at 390, 1180 and 2560 wide, without sideways overflow.
- A rule that the player added keeps the older checkbox "May try other numbers", on by default. Whoever wants a number fixed unticks it. A rule taken over from staff is fixed at once.
- The saves of older versions still load, without any conversion. Nothing promises that from here on for this batch.

## Batch N measurements

Opt-in scenarios `roi-gates`, `roi-chiefs`, `roi-officers` (`balance/scenarios/roi.ts`), numbers in `/mnt/project-files/alpha-desk/balance/batch-n`. Differences are pairs of games with the same seed, ± is 95%.

- Promotion at exactly the level and skill of the gate, one person, $30,000, 24 games of 3 market years, gain against staying an intern: Sector Specialist +$2,461 ±$1,204 (better in 19 games), Macro -$79 ±$1,066, Options -$423 ±$1,734, Dividend -$586 ±$901, Day Trader -$1,380 ±$613 (better in 5), Quant -$2,580 ±$907 (better in 2). **Day Trader and Quant promotions lose money when their gate opens.** Nothing was tuned: this batch only measured. Next step: a balance change of those two (type or wage), measured with `roi-gates`. Only 3 market years, so what the type gains from learning on is hardly in it.
- Master chief (skill 200) against 99, extra team in firms after 100 hours, 12 games of 4 market years: the team earns +$5,862 ±$3,894 a minute (better in 10 of 12) and handles about 2.6 times as much money well.
- Master officers against 99, firms after 100 hours, 8 games of 14 market years: worth +$10.6M ±$10.6M of about $112M (better in 7 of 8). Helps, only just outside chance.

## Open after Batch N

- Real devices are still not checked: no phone, Surface or monitor. The browser at 390 wide showed the squashed item preview of a factory person, now fixed; 1180 and 2560 were not pictured again. The same component draws the items of traders.
- The factory test firm for the picture was made up (a manager with one earned item).
- No money check of promotions over longer times than 3 market years, or of trials of a master chief without the price of the place.

## Batch M measurements

- First purchase of a new intern over 40 new games: before 12 s median (25% over 21 s, longest 49 s), after 6 s (25% over 12 s, longest 26 s). First sale stays about 2 minutes, by design.
- Master officers (risk officer, office manager, HR, desk leader at skill 200 and level 260, against 99), firm after 100 hours, 4 games of 14 market years (about an hour): firm gain $80.6M against $44.2M. By pairs of games worth is +$36M, give or take $19M, of about $183M. It leans to help and is not certain. Stopped at 4 of 8 games; `/mnt/project-files/alpha-desk/balance/batch-m` has the numbers.
- Promotion at level 15 and skill 50, one person, $30,000, 12 games of 3 years, gain with the +25% wage: intern $6,023, Day Trader $4,262, Macro $6,470, Dividend $5,384, Quant $6,493, Specialist $9,645, Options $6,202, each give or take $1,200 to $2,400. Only the specialist is clearly ahead. Day Trader may lose a little at middle skill; chance could explain it. No gate strands anybody, so nothing was tuned.

## Open after Batch M

- Not checked on a real phone, Surface or monitor. Pictures in a browser at 390, 1180 and 2560 showed no sideways overflow on staff card, promotion, items, titles, report card, hire, gear, overview, charters, next door, market and company page.
- Not pictured: a preview of an earned item of a factory person (a new one has only locked items), and the factory person's card on a phone.
- The day trader promotion at other skills is not measured.

## Open after Batch L

- Not measured: what a master officer or chief is worth in money over many hours. The points at 139 in `skillCurves.ts` are first picks. No balance health check and no long run.
- Screenshots looked at: a card of level 260 and an intern's promotion panel on phone (390) and Surface (1180), the card also at 2560. Overview, hire, companies, a company page, gear and items had no sideways overflow at the three widths. Not looked at: before/after previews while hovering or tapping, skill tree, real devices.

## Open after Batch K

- Not measured: how promotions change the first hours in money, and what a starting firm loses without a day trader on day one. The gates in `src/data/promotions.ts` are first picks.

## Open after Batch J

- Not measured: what a rival's moods and the larger office do over many hours, what the 29 new stocks change for traders, and what each charter is worth (the counter shows results, not the charter's own part).
- Rivals have no calls and puts. Their care is to invest and buy less.
- The other eras are names only. No charter and no era adds to the place in line yet.
- Still not looked at in a picture: the level and skill badges, `crowding` and `borrowCost` on company pages, the charters with their results, the tier and mood on the rival page, item previews of factory people, dividends on report cards.
- Industries have 20 to 27 stocks. Batch G's aim was 35 to 65.

## Open after Batch I

- There is still no short seller: "short" means a put. A firm has to be very large before a stock is crowded enough to squeeze.
- At today's rates borrowing is a small part of what a put costs. Not measured with a firm that has options traders.
- `--together shortBorrow,catalystIntel` (16 games): the player there holds no puts, and analysts reading deals and outlooks is within chance (+$10 of about $600,000).
- What each charter is worth is not measured.
- Mastery numbers are unchanged: `--journey firm` reaches level 107 only after 500 hours, so there is nothing to tune from yet.
- `deskSkill` plays one test per game since Batch J, each with its own time limit.

## Open after Batch H

- The balance of mastery over many hours is not measured. The numbers in `src/data/mastery.ts` are first picks.
- The XP curve is unchanged: it was already one smooth curve.
- Not built: analysts reading `surpriseBps`, a short seller.

## Open after Batch G

- More stocks per industry, see above. Tickers of 2 to 4 letters and names are checked by the tests.
- What each new switch is worth to a trader is not measured one by one.
- Crowding counts only the money of one's own account, and has no tie to `slippageMult` and `bookLimitMult`.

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
- Keys that were proposed and not built: `docs/EFFECT_REGISTRY.md`, "Not wired".
- There are no pictures for the new offices and gear. A badge stands for each, as for the old ones.
- There is still one place for an extra team. Two chiefs who change places can only be seen in a test until there is a second one, and before that traders have to take turns (`docs/engine.md`, "Speed").
- Not measured: what a known firm gains from better recruits over many hours.
- A rival firm only climbs the road and never picks an office beside it. Its options traders only buy shares.
- From Batch B: early news and what analysts find out about bosses stay with the account of the firm, doubts count for purchases only, and an order that the risk officer refused leaves no doubt.
- The rest of the list in the findings of Batch A.

## Save migration status

- `SAVE_VERSION` is 10 (`src/engine/state.ts`). Version 9 saves load as they are.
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
