# Effect registry

Every key that a perk, item, gear or office can change, who reads it, and what is not wired. Taken from the code at commit `434baeb` (2026-12-27). The code wins where the two differ. Paths without a folder are in `src/engine/`.

How bonuses stack is in [engine](engine.md), "Modifier pipeline", and what a perk can be made of in [perks](perks.md), "Building blocks". Look a key up before you use it: `grep -rn "watchMult" src/engine src/data`.

## Scopes

| Scope | Type | Combined in | Counts for | Comes from |
|---|---|---|---|---|
| Firm | `GameModifiers` | `getModifiers`, `modifiers.ts` | The whole trading firm | `MODIFIER_SOURCES`: `staff`, `office`, `equipment`, `closeTeam`, `eventChoice`, `machines` |
| Person | `PersonModifiers` | `getPersonModifiers`, `person.ts` | One person | `modifiers` of a perk and of its `parts` |
| Factory | `FactoryModifiers` | `getPlantModifiers` and `getFactoryModifiers`, `keyPeople.ts` | One plant, or the average of all | `factoryModifiers` of a perk, regions, the leader of the region |
| Subsidiary | `CompanyModifiers` | `getManagementModifiers`, `management.ts` | One subsidiary | `companyModifiers` of a perk |
| Site | `SiteUpgrade['effects']`: `mood`, `dirtMult`, `lineUpkeepMult` | `getUpgradeEffects`, `conditions.ts` | The lines of a site | `src/data/siteUpgrades.ts` |
| Room | `RoomBonus`: `output`, `book`, `tiring`, `xp` | `getPlaceEffect`, `rooms.ts` | Whoever sits there | `src/data/rooms.ts` |

- `firmModifiers` count only for people at work in the main team. Extra teams keep theirs to themselves (`getMainStaff`).
- `parts` count only for the staff of the office, because `updateSituations` looks at nobody else.

## Caps

- `stackModifiers` in `stacking.ts` has no upper cap. Gains add up, cuts divide, and no factor reaches 0. A factor of 0 or less is ignored.
- `capChance` stops a chance at `MAX_CHANCE`, 0.9. It is used in `tips.ts`, `watching.ts`, `departments.ts`, `startup.ts`, `moments.ts` and `desk/trader.ts` (research).
- `mostChange` in `src/data/rarities.ts` is the most that one personal item may change a number: common 0.2, uncommon 0.28, rare 0.38, epic 0.5, legendary 0.7, mythical 0.9. Only items are tested against it.
- `addLeanings` keeps each leaning between -1 and 1.
- Caps of single keys are in the tables. "None" means only the stacking rule holds.

## Firm keys

`macroLeadTimeTicks` and `moraleOffset` are plain sums (`OFFSET_KEYS`). All others are factors.

| Key | Read by | Cap |
|---|---|---|
| `slippageMult` | `trading.ts` | None |
| `feeMult` | `trading.ts`, `dividends.ts` (cost of funds) | None |
| `clumsyMult` | `getSlip` in `desk/trader.ts`. Set by machines, gear such as the Iceberg Slicer, and the Sovereign Citadel | None |
| `dividendYieldMult` | `dividends.ts`. Kept small on gear (at most 1.03) | None |
| `bookLimitMult` | `backing.ts`, `desk/trader.ts` | None |
| `traderXpMult` | `staff.ts`, by `xpModifier` of the role | None |
| `analystXpMult` | `staff.ts`, by `xpModifier` of the role | None |
| `burnoutRateMult` | `staff.ts` | None |
| `moraleOffset` | `staff.ts` | None on the key |
| `macroLeadTimeTicks` | `getRegimeForecast` in `macro.ts`, for signals, rules and the market page | None |
| `automationTickSpeedMult` | `automation.ts` | None |

## Person keys

The jobs are those whose work reads the key.

| Key | Job | Read by | Cap |
|---|---|---|---|
| `outputMult` | All staff | `getOutput` in `staffMember.ts` | None |
| `xpMult` | All staff, factory, subsidiaries | `staff.ts`, `keyPeople.ts` | None |
| `burnoutRateMult` | All staff | `staff.ts` | None |
| `salaryMult` | All staff, factory, subsidiaries | `person.ts`, `keyPeople.ts` | None |
| `momentMult` | All staff | `experience.ts` | `MAX_CHANCE` in `moments.ts` |
| `teachingMult` | All staff | `experience.ts` | None |
| `macroFocusMult`, `sectorFocusMult`, `tickerFocusMult` | All staff, but posts only ever work on `macro` | `getEffectiveness` in `staffMember.ts`, by the name of the scope | None |
| `bookLimitMult` | Trader, dealmaker | `handledMoney.ts` | None |
| `positionShareMult` | Trader | `desk/trader.ts` | Share of 1 |
| `temptationMult` | Trader, desk leader | `opinions.ts`, `focus.ts`, `watchingStage.ts`, `backingStage.ts` | None |
| `slipMult` | Trader | `desk/trader.ts` | None |
| `lookMult` | Trader | `looks.ts`: a look, and the wait after an empty search | None. For the wait, `IMPRESSION_DAYS` to `LOOK_AGAIN_DAYS` |
| `breadthMult` | Trader | `getWatchlistSize` in `watchlist.ts` | None. The market has about 200 assets |
| `channelMult` | Trader | `getThoughtsAtOnce` in `desk/sideLooks.ts` | `THOUGHTS_AT_ONCE` and `MOST_THOUGHTS`, 3 |
| `studyMult` | Trader | `opinions.ts` | None on the key |
| `researchMult` | Analyst | `desk/trader.ts`, `scouting.ts` | `MAX_CHANCE`, for scouting `MAX_SKILL` |
| `newsMult` | Analyst | `tips.ts` | `MAX_SKILL` |
| `scoutMult` | Analyst | `scouting.ts` | `MAX_SKILL` |
| `bondMult` | Analyst | `advice.ts` | None |
| `digMult` | Analyst | `advice.ts` | None |
| `coachingMult` | Analyst, risk officer, HR manager, desk leader | `advice.ts`, `watching.ts`, `hrTime.ts`, `backing.ts` | None |
| `reviewMult` | Analyst, risk officer, desk leader | `advice.ts`, `watching.ts`, `backing.ts` | Once a day at most |
| `cautionMult` | Risk officer | `riskOffice.ts` | None |
| `stopDaysMult` | Risk officer | `riskOffice.ts` | None |
| `watchMult` | Risk officer | `watching.ts` | `MAX_CHANCE` |
| `crisisMult` | Risk officer | `riskOffice.ts` | `MAX_SKILL` |
| `cleaningMult` | Office manager | `housekeeping.ts` | Cleanliness of 1 |
| `hostMult` | Office manager | `officeTime.ts` | None on the key |
| `breakMult` | Office manager | `officeTime.ts` | None |
| `rentMult` | Office manager | `officeTime.ts` | Rent never below 0 |
| `inviteMult` | HR manager | `hrTime.ts` | At least one person |
| `starMult` | HR manager | `recruits.ts` through `drawTraits` | None |
| `insightMult` | HR manager, `hiring` in the factory | `insight.ts` | `INSIGHT_FULL_DAYS` |
| `backingMult` | Desk leader | `backing.ts` | None on the key |
| `findDealMult` | Dealmaker | `deals.ts` | Chance of 1 |
| `earlyDealMult` | Dealmaker | `deals.ts` | Chance of 1 |
| `haggleMult` | Dealmaker | `deals.ts` | 0.3 off the price |
| `machineMult` | Systems engineer | `engineering.ts`, `programs.ts` | 1 for the machines |
| `careMult` | Systems engineer | `engineering.ts` | None on the key |
| `testMult` | Systems engineer | `engineering.ts`, `engineerStage.ts` | At least one day per test |
| `meetMult` | Client manager | `clientTime.ts` | None |
| `dealMult` | Client manager | `clientTime.ts` | None |
| `patienceMult` | Client manager | `clientTime.ts` | 0.9 |

## Factory and subsidiary keys

| Factory key | Read by |
|---|---|
| `workMult`, `lineOutputMult`, `lineUpkeepMult`, `siteUpkeepMult`, `keySalaryMult` | `factory.ts` |
| `growthMult` | `growth.ts` |
| `wordOfMouthMult` | `factoryStage.ts` |
| `buildTimeMult` | `construction.ts`, at least one day |
| `sideJobMult` | `plants.ts`, kept within the range of skills |
| `workerWageMult`, `trainedOutputMult` | `workforce.ts` |
| `hireCostMult`, `coursePriceMult` | `departments.ts` |
| `trainedHiresMult` | `departments.ts`, `MAX_CHANCE` |
| `freightNeedMult` | `freight.ts` |
| `researchPriceMult`, `catchUpPriceMult` | `research.ts` |

| Subsidiary key | Read by |
|---|---|
| `costMult`, `teamWageMult` | `management.ts` |
| `teamSkillMult` | `management.ts`, `MAX_SKILL` |
| `growthMult` | `growth.ts` |
| `researchPriceMult` | `research.ts` |
| `supplyMult` | `subsidiaries.ts` |

## Other blocks of a perk

- **Abilities** (`AbilityId`, words in `src/data/abilities.ts`): all 23 are on at least one perk or type, and a stage asks for each with `hasAbility`.
- **Moments** (`SituationId`): all 9 have a reader in `situations.ts` and are used by a perk.
- **Feats** (`FeatId`): all 22 are used by a personal item.
- **`sees`**: skill points for one entry of `SIGNALS` in `signals.ts`: `value`, `reports`, `market`, `news`, `tips`, `chains`, `bankruptcy`, `contracts`, `people`, `income`. Only `opinions.ts` reads them, and only for traders.
- **Leanings that a perk uses today**: `bold`, `run`, `hold`, `comeback`, `rising`, `fallen`, `funds`, `small`, `middle`, `big`, `income`, `stars`, `digging`, `strict`, `output`, `talents`, `bigClients`. The rest of `LeaningId` comes from elsewhere, such as wishes, goals in life, regions and memories.

## What the market reads from a person

Batch G added no key. It gives two old ones a second reader: `breadthMult` and `channelMult` also raise how many stocks somebody looks at closely on one day (`getCloseLooks`, `CLOSE_LOOKS` = 60). The leaning `comeback` above 0 switches off the comparison with rivals for a stock that they lost money with (`getPeerView`).

What pushes a stock is not in the modifier pipeline but in `FORCE_SOURCES` (`forces.ts`): `regime`, `events`, `merger` and, new, `guidance`. An event can have `buyback` in its effects.

| Proposed in the spec | How it is built |
|---|---|
| `universeTargetCount` | `STOCKS.length`, and per industry `STOCK_ROOM` in `founding.ts` |
| `history` of a company | `chronicle`, because `history` is the price |
| `dealStatus` / `dealState` | `getDealState`, worked out from `state.mergers` |
| Pairing of crowding with `slippageMult` and `bookLimitMult` | Not built. Both count as before, and crowding is a doubt of its own |

## Raw materials and staff who run rules (Batch O)

No new key. Everything reads keys that were there:

| Key | New reader | What it does there | Cap |
|---|---|---|---|
| `testMult` | `ruleStewardStage.ts` | Looks at rules more often and judges them sooner | One market day |
| `careMult` | `ruleStewardStage.ts` | Its root counts as skill when picking and judging rules | `getSkillCeiling` |
| `bold` (leaning) | `ruleStewardStage.ts`, by `decide` | As in every choice | -1 to 1 |
| `sees: { chains }` | `signals.ts`, for funds of raw materials | How well a trader reads where oil, metals and crops are headed | As before |

`FORCE_SOURCES` has one more source, `commodities` (at most `MOST_OIL_MOOD`), and `PUSH_SOURCES` in `goodsMarket.ts` has `getCommodityPushes` (at most `MOST_COMMODITY_PUSH`).

## House rules by fit, chiefs, raw materials (Batch P)

No new modifier key. One new leaning and two new feats:

| Key | Reader | What it does | Cap |
|---|---|---|---|
| `goods` (leaning) | `tastes.ts`, `deliveries.ts` | A taste for funds of raw materials (1) and for companies that dig or grow them (0.5), and for delivery contracts | -1 to 1 |
| `sees: { chains }` | `deliveries.ts` | Skill points when agreeing on a delivery, and who of the team does it | As before |
| `careMult` | `ruleStewardStage.ts` | Now also judges how well a rule fits the trades of today (`getRuleFit`) | `getSkillCeiling` |
| `bold` (leaning) | `teamRules.ts`, `deliveries.ts` | Careful chiefs like rules that sell. Bold traders like contracts | -1 to 1 |
| `deliveries` (feat) | `items.ts` | Delivery contracts that made money, for items of traders | None |
| `ruleWins` (feat) | `items.ts` | Good orders of the rules somebody runs, the most at one time, for items of systems engineers | None |

Entries: `BATCH_P_TRAITS`, `BATCH_P_ITEMS`, `BATCH_P_LINES` in `src/data/batchP.ts`. Skill of chiefs comes from their job, so no key is theirs alone.

## Charters

`MANDATES` in `src/data/mandates.ts` are not perk keys: each leans the doubt of a trader of the firm toward a kind of stock (`getMandateDoubt`). Analyst skill and mastery rank also set how sure they are about deals and outlooks (`INTEL` in `src/data/catalystIntel.ts`).

`allocationPriority` of a charter and `queueBonus` of an era (`data/horizons.ts`) add to the place in line for new stocks (`getAllocationPriority`, capped at 1). Nothing sets either yet.

The moods of a rival's founder (`data/rivalStances.ts`) are not perks: they set the traders' budget share with the usual action, and factor the price limit and hiring runway.

`getCrowdDoubt` and `getCrowdingIndex` count only what the accounts in view hold. For the player that is the player's own money, for a rival's founder only the rival's. Nobody sees the other's holdings.

A promotion (`docs/people.md`) swaps the nature of the type, and with it the keys that the type brings. Past 99, `getSkillCeiling` (`engine/mastery.ts`) is how far a master's skill counts in a thought or a choice (`getWorkSkill`), so `temptationMult`, `cautionMult` and `positionShareMult` multiply curves that go on to 139.

## Stops at 99 on purpose

These are not missed clamps. Checked in Batch M.

- Limits that are not a choice or a judgment: how many applicants HR finds and how long a scout takes (`hiringPool.ts`, `recruits.ts`), how many stocks are watched away from the desk, focus, peers, engineering and knowledge contacts (`Math.min(1, getEffectiveness(x))`).
- Born limits and what HR guesses about them (`potential.ts`, `veterans.ts`, `recruits.ts`, `applicants.ts`).
- Factory and company people (`KeyPerson`, `src/types/factory.ts`), bosses of listed companies and their loaders. `getWorkSkill` takes a `StaffMember` only, so nothing of theirs passes 99, and it touches no account.

## Not wired

No key of the four modifier types is dead: each has a reader in the engine, and no perk gives a job a personal key that its work ignores.

Does nothing although a perk has it:

- `sees` for analysts. The traits `small-is-beautiful` (`reports: 6`) and `household-names` (`market: 6`) in `src/data/traits.ts` are for traders and analysts, but no code reads `sees` of an analyst. Their taste for a size of company does work. Since Batch N the traits of an analyst no longer list it (`getTraitViews` in `views/person.ts`).

Wired, but nothing in the content uses it:

- `sees` for `people`: no perk has it. `income` is used by types of traders only.
- `breadthMult` is on the Split-Screen Monocle and Tape Whisperer III, `channelMult` on The second phone. No born perk or tree step has them.
- The leaning `income` is also on Dividend Drifter II. Analysts who judge bosses do not read it.
- Batch E: `sees` was left off everything that is not for traders, and every other number off the jobs that cannot use it. Star Magnet weighs rare born traits of recruits (`starMult`).
- `dormant` in `BONUS_INFO` (`views/bonuses.ts`): the screens can mark a bonus as "(later)", but no entry sets it.

Where each would be wired, for a later batch (checked on 2026-12-30, nothing changed):

| Gap | Where it stops | Smallest way to close it |
|---|---|---|
| `sees` for analysts | `getOpinion` in `opinions.ts` is the only reader, and it only gets traders. Since Batch N the screens list it for traders only, so nothing is promised that does nothing. | Wiring: a clue skill per signal in `getInsightReader` (`desk/trader.ts`), which today passes on one number for the whole asset. It changes the balance of every desk with an analyst. |
| `sees` for `people` | The signal exists and is read. | Data only: a trait or item for traders. |
| `dormant`, "(later)" | `BONUS_INFO` has no entry with it, and `StaffTab`, `OfficeTab` and `BonusList` each draw the mark themselves. | Set it on an entry whose system is not there yet, or delete the field and its three readers. It counts per key and not per job, so it cannot mark `sees` for analysts only. |

Proposed in Batch C and not built. The gear and offices have real effects of other keys instead, so nothing in the shop is a dead number:

| Proposed key | Asked for by | What it does now | What it would need |
|---|---|---|---|
| `eventLeadMult` | Patent Troll Radar | More `macroLeadTimeTicks` | A key in `GameModifiers`, and a reader where analysts hear news early (`tips`) |
| `scoutMult` for the firm | Research Den | Analyst XP only | Today only a person has a key for it. `scouting` would have to read a firm key as well |
| Effects that wait for a moment, on gear | Stress-Test Dome (shocks), Kill-Switch Console (drawdowns), Tail-Risk Rig (crashes), Contrarian Feed (hype), Auction Clock (late tape), Patent Ledger (research stocks) | The same effect all the time, and smaller | `parts` with a `when` exist for perks (`situations.ts`). Gear would need the same step before `getModifiers` |
| `reserveFloor` | Prime Direct | High upkeep | The reserve is a setting of the player (`reserve.ts`). Gear would have to raise its smallest value |
| `dirtMult` | Clubhouse Bar | High upkeep | A reader in the cleanliness of `housekeeping.ts` |
| Volatility of a building | Sovereign Citadel | `clumsyMult` above 1 | Nothing in the engine means it. It would first have to be said what it is |

Limited on purpose:

- `traderXpMult` and `analystXpMult` help only traders and analysts. The other seven jobs have `xpModifier: null` in `src/data/roles.ts`.
- `riskAnalysis`, `composure`, `organization`, `judgment`, `leadership`, `charm`, `negotiation` and `systems` are empty in `SKILL_BUFFS` (`src/data/staff.ts`). They count in the work of their job and not as a bonus for the firm.

What is planned but not built is under "Not built yet" in each file of `docs/`.
