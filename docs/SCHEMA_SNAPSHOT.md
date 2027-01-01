# Schema snapshot

The fields of the types that most batches touch, without their comments. Taken from `src/types/` at save version 9, commit `434baeb` (2026-12-27). The code wins where the two differ: `grep -n "interface StaffMember" -A60 src/types/staff.ts`. Import all types from `src/types/game.ts`.

## Staff

`src/types/staff.ts`. Saved: `StaffMember` in `state.staff`. Registries: `ROLES` in `src/data/roles.ts`, `ARCHETYPES_BY_ID` and `STAFF_CANDIDATES` in `src/data/staff.ts`.

```ts
type StaffRole = 'trader' | 'analyst' | 'riskOfficer' | 'officeManager' | 'hrManager' | 'deskLeader' | 'clientManager' | 'dealmaker' | 'systemsEngineer'
type StaffSkill = 'execution' | 'macroSense' | 'riskControl' | 'quant' | 'research' | 'macroModeling' | 'valuation' | 'quantResearch' | 'riskAnalysis' | 'composure' | 'organization' | 'empathy' | 'judgment' | 'leadership' | 'charm' | 'negotiation' | 'systems'
type StaffSkills = Partial<Record<StaffSkill, number>>
type StaffAssignment = { scope: 'macro' } | { scope: 'sector'; sector: string } | { scope: 'ticker'; assetId: AssetId }
type JobRecord = Pick<StaffMember, 'role' | 'archetypeId' | 'skills' | 'potential' | 'perks' | 'items' | 'skillPlan' | 'line' | 'level' | 'xp' | 'giftedPoints'>
type KnowledgeState = Record<string, Record<string, number>>
interface RoleDefinition { id: StaffRole; plural: string; skills: readonly StaffSkill[]; scopeWeights: Readonly<Record<AssignmentScope, StaffSkills>>; xpModifier: 'traderXpMult' | 'analystXpMult' | null; isPost?: boolean; fromTeam?: number }
interface StaffArchetype { id: string; role: StaffRole; name: string; description: string; spriteId: string; primarySkill: StaffSkill; firstJob?: { heading: string; text: string }; bookLimit?: number; nature?: Pick<Perk, 'modifiers' | 'leanings' | 'sees' | 'parts' | 'ability'> }
interface StaffCandidate { id: string; role: StaffRole; archetypeId: string; name: string; skills: StaffSkills; hireCost: number; salaryPerMinute: number; potential?: StaffPotential | null; traits?: readonly string[] }
interface StaffPotential { limit: number; guessAt: number }
interface StaffMember { id: string; role: StaffRole; accountId: AccountId; archetypeId: string; name: string; skills: StaffSkills; potential: StaffPotential | null; traits: readonly string[]; perks: string[]; items: string[]; feats: Partial<Record<FeatId, number>>; skillPlan: SkillPlan; line: string | null; level: number; xp: number; giftedPoints?: number; study?: StudyState; courses?: string[]; studentId: string | null; salaryPerMinute: number; morale: number; burnout: number; resting: boolean; burnedOut: boolean; onBreak?: boolean; support?: StaffSupport; now?: readonly SituationId[]; room?: RoomEffect; assignment: StaffAssignment; mandate: StaffMandate; record: StaffRecord; otherJob?: JobRecord }
interface StaffMandate { budgetShare: number; stretch?: boolean; breakAt?: number; setting?: number; serves?: boolean; dealShare?: number }
interface StaffRecord { grossAlpha: number; tradingCosts: number; closedTrades: number; goodTrades: number; salary: number; dividends?: number }
interface StaffSupport { output: number; tiring: number }
interface StudyState { courseId: string; skill: StaffSkill; endsTick: number }
interface FocusPlan { wish: StaffAssignment | null; sinceTick: number; nextTick: number; reason: string | null }
interface InsightState { days: Readonly<Record<string, number>>; watched: Readonly<Record<string, number>>; opinions: Readonly<Record<string, { by: string; worth: number; limit?: number }>>; rngState: number }
```

People of the factory and of subsidiaries are not `StaffMember`. They are `KeyPerson` in `src/types/factory.ts`, which extends `FactoryManager` and `Learner`.

## Skills

Skills go from `MIN_SKILL` 1 to `MAX_SKILL` 99 (the staff to `MAX_STAT` 300, see "Mastery" in people.md), and levels to `MASTER_LEVEL` 99 for people of factories and subsidiaries and to `MAX_STAFF_LEVEL` 300 for the staff (`src/data/config.ts`). Trees are in `SKILL_TREES` (`src/data/skillTrees.ts`), hidden lines in `SKILL_LINES` (`src/data/skillLines.ts`). Learned steps are ids in `perks`, and free points are never saved.

The stop of factory people, company people and bosses at 99 is meant, also on load (`save/factory.ts`, `save/companies.ts`, `save/bosses.ts`). Other stops are listed in `docs/EFFECT_REGISTRY.md`, "Stops at 99 on purpose". Neither needs a new `SAVE_VERSION`.

```ts
type SkillPlan = string[]
interface SkillStep extends Perk { kind: 'skill'; cost: number; isMastery?: boolean; choice?: string }
interface SkillBranch { id: string; name: string; description: string; steps: readonly SkillStep[] }
interface SkillLine extends SkillBranch { rarity: Exclude<TraitRarity, 'flaw'>; roles: readonly string[] }
interface SkillTree { branches: readonly SkillBranch[] }
interface Learner { id: string; role: string; level: number; giftedPoints?: number; traits?: readonly string[]; perks: string[]; skillPlan: SkillPlan; line?: string | null }
```

## Perks

`src/types/perks.ts`. `PERKS_BY_ID` in `src/data/perks.ts` joins natures of types, skill steps, lines, items and born traits. The keys of `PersonModifiers` and the other modifiers are in [effects](EFFECT_REGISTRY.md).

```ts
type SituationId = 'marketUp' | 'marketDown' | 'waited' | 'winning' | 'losing' | 'fresh' | 'tired' | 'quiet' | 'crowded'
type AbilityId = 'secondOrder' | 'onTheWire' | 'helpingHands' | 'overreaches' | 'redStamp' | 'fireAxe' | 'addressBook' | 'armchair' | 'schoolReport' | 'wallPlanner' | 'bunchOfKeys' | 'businessCards' | 'guestBook' | 'chessClock' | 'invitation' | 'luckyCoin' | 'secondScreen' | 'blueprint' | 'redSwitch' | 'byModel' | 'addsToWinners' | 'smallOrders' | 'tradesOptions'
type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical'
type TraitRarity = 'flaw' | Rarity
type Sees = Readonly<Record<string, number>>
interface Perk { id: string; kind: 'skill' | 'line' | 'item' | 'trait' | 'type' | 'title' | 'book'; name: string; description: string; modifiers: Partial<PersonModifiers>; firmModifiers?: Partial<GameModifiers>; factoryModifiers?: Partial<FactoryModifiers>; companyModifiers?: Partial<CompanyModifiers>; ability?: AbilityId; leanings?: Leanings; sees?: Sees; parts?: readonly PerkPart[] }
interface PerkPart { when: SituationId; modifiers?: Partial<PersonModifiers>; leanings?: Leanings; sees?: Sees }
interface Trait extends Perk { kind: 'trait'; rarity: TraitRarity; theme: string; roles?: readonly string[]; isSecret?: true }
```

## Titles and books

Registries `TITLES` and `SKILL_BOOKS` (`src/data/honours.ts`). Nothing of their own is saved: what is earned is an id in `perks`.

```ts
interface HonourNeeds { needs: Partial<Record<FeatId, number>>; office?: string; mythicalItem?: boolean; starRoster?: boolean }
interface TitlePerk extends Perk, HonourNeeds { kind: 'title'; rarity: Rarity; roles: readonly string[] }
interface SkillBook extends Perk, HonourNeeds { kind: 'book'; rarity: Rarity; roles: readonly string[]; steps: readonly SkillStep[]; unlocksLine?: string; extraLine?: boolean }
```

## Calls and puts

`src/types/options.ts`, in `state.options`. Null for a rival firm. See [options](options.md).

```ts
type OptionKind = 'call' | 'put'
interface OptionContract { id: number; kind: OptionKind; traderId: string; accountId: AccountId; assetId: AssetId; strike: number; units: number; premium: number; costs: number; swing: number; growth: number; openedTick: number; endsTick: number; research: { analystId: string; share: number } | null; thought?: TradeThought }
interface OptionsState { contracts: OptionContract[]; nextId: number; seller: { premiums: number; payouts: number } }
```

## Items

Personal items are earned by a feat (`PERSONAL_ITEMS` in `src/data/items.ts`). A person owns `items`, and those in use are also in `perks`. Gear of the office is something else, see below.

```ts
type FeatId = 'downturnDays' | 'burnouts' | 'level' | 'profit' | 'closedTrades' | 'bigWins' | 'bigLosses' | 'rightStories' | 'rightStops' | 'backedWins' | 'cleanDays' | 'deliveryDays' | 'cleanPlantDays' | 'moments' | 'paidClients' | 'goodDeals' | 'goodHolds' | 'closedOutages' | 'longWaits' | 'bestStreak' | 'downturnWins' | 'smallWins'
interface PersonalItem extends Perk { kind: 'item'; rarity: Rarity; isUnique?: boolean; roles?: readonly string[]; feat: FeatId; goal: number }
```

## Offices

`src/types/office.ts` and `src/types/rooms.ts`. Registries: `OFFICES` in `src/data/offices.ts` (all 12: the road `OFFICE_TIERS` and `OFFICE_CHOICES` beside it), `EQUIPMENT` in `src/data/equipment.ts` (28 items, most of them in `src/data/gear/`), `ROOMS` in `src/data/rooms.ts`.

```ts
interface OfficeTier { id: string; name: string; description: string; spriteId: string; cost: number; rentPerMinute: number; staffSlots: number; equipmentSlots: number; modifiers?: Partial<GameModifiers>; plan?: FloorPlan; besideId?: string }
interface EquipmentLevel { cost: number; upkeepPerMinute: number; modifiers: Partial<GameModifiers> }
interface EquipmentKind { id: string; name: string; description: string; levels: readonly [EquipmentLevel, ...EquipmentLevel[]] }
interface EquipmentItem { id: string; name: string; description: string; spriteId: string; theme: string; slots: number; levels: readonly [EquipmentLevel, ...EquipmentLevel[]]; kinds?: readonly EquipmentKind[] }
interface OwnedEquipment { itemId: string; level: number; kindId?: string }
interface OfficeState { tierId: string; owned: OwnedEquipment[]; installedIds: string[]; housekeeping: HousekeepingState; seats: SeatPair[]; shopping?: GearShopping }
interface GearShopping { share: number; wishId: string; last?: { itemId: string; level: number; tick: number } }
interface SeatPair { ids: readonly [string, string]; sinceTick: number }
interface HousekeepingState { cleanliness: number; cleaners: number; rngState: number }
```

```ts
type RoomEffect = Required<RoomBonus>
interface RoomBonus { output?: number; book?: number; tiring?: number; xp?: number }
interface RoomType { id: string; name: string; sign: string; description: string; desks: number; noise: number; inside?: RoomBonus; beside?: RoomBonus; tips?: number }
interface FloorPlan { columns: number; rooms: readonly string[]; roomCost: number }
interface RoomsState { plans: Record<string, string[]>; desks: Record<string, DeskPlace>; rngState: number }
interface DeskPlace { place: number; sinceTick: number }
```

## Market

```ts
interface StockListing { /* as before */ tags?: readonly string[]; hqRegion?: string }
interface TagDefinition { id: string; name: string; text: string; goods?: readonly string[]; fits?: (listing) => boolean }
type CapTier = 'micro' | 'mid' | 'mega'            // getCapTier(state, id), never saved
type DealState = 'none' | 'rumor' | 'pending'      // getDealState(state, id), never saved
type SpilloverScope = 'tag' | 'sector' | 'fund' | 'market'  // getSpilloverScope(state, assignment, def), never saved
type CatalystKind = 'beat' | 'miss' | 'guidanceUp' | 'guidanceCut' | 'buyback' | 'rumour' | 'deal'
interface ChronicleEntry { kind: string; label: string; tick: number }
```

```ts
// Batch O
interface EtfDefinition { /* as before */ goodId?: GoodId }   // the fund of a raw material, without stocks
interface CommodityState { rngState: number; shocks: CommodityShock[] }
interface CommodityShock { goodId: GoodId; title: string; push: number; endsTick: number }
type RuleTriggerType = 'dip' | 'profit' | 'loss' | 'regime' | 'dividends' | 'spike'
interface AutomationRule { /* as before */ staffId?: string; play?: string; sinceTick?: number }   // no staffId: the player's own
interface RuleStewardState { rngState: number; on: boolean; nextTick: number; vetoed: string[]; cooling: Record<string, number>; log: { tick: number; text: string }[] }   // automation.steward
```

From Batch P, all optional for a save, `SAVE_VERSION` stays 11:

```ts
interface AutomationRule { isMainOnly?: true }   // chiefs leave it alone
interface TeamRule { on: boolean; why: string; lastTriggeredTick: number | null; runs: number }
interface TeamRules { nextTick: number; rules: Record<string, TeamRule> }   // automation.teams[accountId], by rule id
interface DeliveriesState { rngState; nextTick; nextId; share; contracts: DeliveryContract[]; results: DeliveryResult[] }   // state.deliveries, null for rivals
interface DeliveryContract { id; goodId; side: 1 | -1; traderId; traderName; why; startPrice; price; amount; deposit; openedTick; endsTick }
interface WorkReport { recent: { brought; dividends; paid; days }; seen: { accountId; brought; dividends; paid } }   // dividends are part of brought
```

Triggers of rules have two more, `stale` (days) and `coverage` (percent). `RulePreset` is data only and never saved.

## Save

- Batch K, `SAVE_VERSION` stays 10: `staff[].archetypeId` can change by a promotion, also for people of the fixed list, and `day-trading-intern` loads as `day-trader`. A found company may keep a `skill` up to 139.

A save is `GameState` (`src/types/state.ts`) as plain JSON. Its slices: `saveVersion`, `tick`, `rngState`, `seed`, `speed`, `listings`, `assets`, `goods`, `companies`, `reports`, `accounts`, `savings`, `staff`, `recruits`, `trials`, `teams`, `ranking`, `rivals`, `lifeGoals`, `skillPlans`, `newLearnAlone`, `breakAt?`, `rescue`, `fund`, `desk`, `options`, `influence`, `proof`, `staffReports`, `backing`, `attention`, `mistakes`, `memories`, `firmPath`, `clients`, `deals`, `engineering`, `startup`, `focus`, `knowledge`, `scouting`, `insight`, `stakes`, `mergers`, `trade`, `bosses`, `risk`, `office`, `rooms`, `eyes`, `depot`, `inquiries`, `macro`, `events`, `eventChoices`, `tips`, `moments`, `journal`, `automation`, `commodities`, `briefing`, `hiddenRoads`, `testGame?`, `afk`.

- `SAVE_VERSION` is 11, in `src/engine/state.ts`. New games come from `createInitialState` there.
- `src/engine/save.ts` loads: `parseSave(text)`, then `migrateSave(raw)`, which runs `MIGRATIONS[n]` (`src/engine/save/migrations.ts`) from version n to n + 1 and ends in the private `hydrate`. A save from a newer version returns null.
- `hydrate` calls one `hydrate...` function per slice in `src/engine/save/`. It fills gaps with defaults and drops unknown ids. So a new field needs no new version, only a new shape of old data does.
- `complete<T>()` in `save/raw.ts` makes a forgotten field a type error.
- Storage keys: `SAVE_KEY` `alpha-desk:save`, `TEST_SAVE_KEY` `alpha-desk:test-save`, `BACKUP_KEY` `alpha-desk:save-backup`.
- Real old saves for tests are in `tests/saves/`, and `tests/saves.test.ts` loads them. Never change them.

| To version | What changed |
|---|---|
| 2 | Staff and running costs |
| 3 | Offices and equipment |
| 4 | Automation |
| 5 | One pot of money becomes `accounts.firm` |
| 6 | Each plant has its own team |
| 7 | One dividend switch per account, a skill plan for everyone |
| 8 | Skill points wait for the player, unused usual plans are dropped |
| 9 | Clients bring what the firm can handle, so old offers are dropped |
| 10 | Skills of the staff go to 300 (`MAX_STAT`). Nothing changes shape, and a version 9 save loads as it is |
| 11 | Raw materials (`commodities`) and staff who run rules (`automation.steward`). No old data is converted: both start empty, and Peter waived old saves for this batch |

- Added without a new version, because a save without them only starts empty: `desk.turnedDown`, `desk.quiet` and `bar` on a position (`save/desk.ts`), `isHeld` and `isPinned` on a recruit, `recruits.nextRefreshTick` and `recruits.scoutFor` (`save/staff.ts`), `hiring` on an extra team (`save/teams.ts`), and `desk.sideLooks`, which only exists once somebody studies more than one thing. From Batch D: `options` (an older save starts with none), `isAway` and `income` on a position, `option` and `income` on a trade, `option` on the subject of a look, and `dividends` on the record of a person.
- From Batch G, all optional and without a new version: `listings.boughtBack` (part of its shares that each company bought back), `guidance`, `guidanceDelta`, `surpriseBps` and `catalystKind` on a report, `isRumour` on a merger, `chronicle` on a company, `peers` and `crowd` on the thought behind a trade. Stocks that an older save does not know join it with their companies and buyers (`catchUpNewStocks`, `bringBuyers`), as after every larger list before. Ids of spin-offs start with `spun-`.
- From Batch I, all optional and without a new version: `mandate` (id of a charter), `borrowPaid` and `borrowOwed` on an option contract, `options.seller.borrow`, `borrowCost` on a trade in the log. An unknown charter is dropped.
- From Batch J, all optional and without a new version: `mandate` on a position (the charter it was bought under), `desk.charterResults` (`{ trades, net }` by charter id), `stance` on a rival. Unknown charters and moods are dropped. Nothing is saved for eras or queue tiers.
- An older version of the game that reads a newer save puts a firm from an office it does not know into the first one, and drops gear that it does not know.
- Batch L, `SAVE_VERSION` stays 10: no new or changed fields. A save of version 9 or 10 loads as before.
- Batch N, `SAVE_VERSION` stays 10: no new or changed fields.
- From Batch P, all optional and without a new version: `deliveries` (missing: none run, the usual share), `automation.teams` (missing: chiefs look at the next chance), `isMainOnly` on a rule, and `dividends` in `staffReports`. A report without it takes all dividends so far as seen, so nobody earns them again in one day. A contract that cannot be read gives its deposit back.
