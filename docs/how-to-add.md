# How to add things

One paragraph per kind of thing. Search it instead of reading it: `grep -i "^\*\*.*item" docs/how-to-add.md`.

**Tab.** Append to `TABS` in `src/data/tabs.ts` with its `worlds`, and add its screen to `SCREENS` in `src/components/screens.tsx`. To remove one, delete both, and what the compiler then finds. A subtab is an entry in `pages` of its tab and a function in its `<TabPages>`.

**Feature.** Append it to `FEATURES`, then ask for it as described in "Switches". A new registry gets a word in `SwitchKind` and a group in `SWITCH_GROUPS`.

**Stock.** Append one line to `LISTED_STOCKS` in `src/data/stocks.ts`. It needs a sector from `SECTORS` and a `product` from `GOODS`. The logo comes from the sector until `public/sprites/assets/<id>.png` exists. Keep small, wild and calm ones in every sector, and raise `COMPANY_ROOM` with many new ones. Older saves get it on load, with buyers of its own (`bringBuyers`).

**Fund.** Append a line with its `rule` to `FUND_LISTINGS` in `src/data/funds.ts`. For a new kind of rule, extend `FundRule` and `chooseMembers`. A new sector gets its fund by itself. Only a fund that always holds the same stocks goes in `ETFS` in `src/data/assets.ts`, with its sprite and `constituents` with weights that sum to 1 and refer to stocks only, not other ETFs. There, `inverse: true` makes it rise when they fall. `dividendYieldAnnual` is before the expense ratio. Nobody buys a fund whose switch `fund:<id>` is off. Existing saves pick the asset up on load. Never rename or delete a shipped id, because players would lose that holding.

**Facts about what a company makes.** `getMainGood`, `getSector` and `getGoodName` in `goods.ts` are the only answers. Never sort the lines or look the industry up yourself.

**Good.** Append to `GOODS` in `src/data/goods.ts` with its recipe, and `endProduct` if people buy it, then use it in other recipes or as `product` of a stock. To remove one, take it out of all three.

**Industry, site or factory manager.** Append to `INDUSTRIES`, `SITE_TIERS` or `MANAGER_GRADES` in `src/data/`. A new industry needs its start in `SMALL_BEGINNINGS`. The good of an industry must exist. If it is no `endProduct`, the industry is a supplier start by itself, with a reputation instead of a brand. Never rename or delete a shipped industry or site. Managers can go.

**Place, tool, customer or kind of helper in the garage.** Append to `STARTUP_PLACES`, `STARTUP_TOOLS`, `STARTUP_CUSTOMERS` or `HELPER_TYPES` in `src/data/startup.ts`. Never rename a shipped place. The others can be deleted at any time.

**Branch of an industry.** Append to its list in `src/data/industries.ts`, such as `COMPUTERS`. It also needs its start in `SMALL_BEGINNINGS`. The good needs a `market` in `GOODS`, and events with `goodBuyers` in pairs. To give another industry branches, set `branches` with its present product first. Never rename or delete a shipped one.

**Region or leader.** Append to `REGIONS` or `LEADER_GRADES` in `src/data/regions.ts`. Never rename or delete a shipped region. Leaders can go at any time.

**Place for an extra team, or a job in one.** Append to `TEAM_PLACES` or `TEAM_JOBS` in `src/data/teams.ts`. A place without its entry brings its people and money back to the firm when a save loads. Something new in the story of a team is one more `TeamEventKind` and its words in `TEAM_EVENTS`.

**Wish.** For a chief of an extra team append to `TEAM_WISHES`. For regional leaders append to `WISHES` in `src/data/wishes.ts`. One can be deleted at any time.

**Goal in life.** Append to `LIFE_GOALS` in `src/data/lifeGoals.ts` and `LIFE_GOAL_KINDS` in `src/engine/lifeGoalKinds.ts`, with its id in `LifeGoalId`. It should pull at decisions in a way that has a good and a bad side, which the `life-goals` scenario checks. One can be deleted at any time.

**Mine, farm or other source of a raw material.** Append to `MINES` in `src/data/mines.ts`. The good must be `raw`. One can be deleted at any time.

**CEO or job in a subsidiary.** Append to `CEO_GRADES` or `MANAGEMENT_POSTS` in `src/data/management.ts`. A job needs a tree in `SKILL_TREES`, and a new duty is read with `getDutySkill`. Both can be deleted at any time. For a new kind of skill effect, add a key to `CompanyModifiers`, `BASE_COMPANY_MODIFIERS` and `COMPANY_BONUS_LABELS`.

**Key person or job in a factory.** Append grades to `KEY_GRADES` or a job to `KEY_POSTS` in `src/data/keyPeople.ts`, with a `scope` and a duty that no other job has, and give the job a tree in `SKILL_TREES`. For a new kind of duty, extend `FactoryDuty` and read it with `getDutySkill`. A job can be deleted at any time.

**Course.** Append to `COURSES` in `src/data/courses.ts`. One can be deleted at any time.

**Rank of knowledge.** Append to `KNOWLEDGE_RANKS` in `src/data/knowledge.ts`. One can be deleted at any time, except the first.

**Job in a listed company.** Append to `BOSS_POSTS` in `src/data/bosses.ts` with a new `BossDuty`, then ask `getBossSkill` for that duty where it should count. The page, the hiring and the wiki include it by themselves.

**Stage, milestone or client.** Append to `FIRM_STAGES` or `FIRM_MILESTONES` in `src/data/firmStages.ts`, or to `CLIENT_TYPES` in `src/data/clients.ts`. Never rename a shipped stage. The others can be deleted at any time. For something new to reach, add an id to `GoalId` and an entry to `GOALS`. For a new wish of clients, add a key to `ClientTerms` and an entry to `TERMS`.

**Name of a new company.** Append to `NAME_STARTS` or `NAME_ENDS` in `src/data/companyNames.ts`.

**Backstory of a new company.** Append to `ORIGINS` in `src/data/origins.ts`. If it needs something from the world, add a word to `OriginNeed` and say in `FIND_OTHER` who fits. One can be deleted at any time.

**Reason for a merger.** Append to `MERGERS` in `src/data/mergers.ts`. For a new condition, add a word to `MergerNeed` and say in `IS_TRUE` when it holds. The first that is true counts. One can be deleted at any time.

**Reason why a company fails a contract.** Add a word to `TradeTroubleId` and an entry to `TRADE_TROUBLES` in `src/engine/tradeContracts.ts`, with words that follow "because". One can be deleted at any time.

**Site upgrade.** Append to `SITE_UPGRADES` in `src/data/siteUpgrades.ts`, with a downside. One can be deleted at any time.

**Department.** Add its id to `DepartmentId` and an entry to `DEPARTMENTS` in `src/engine/departments.ts`. To remove one, delete both.

**Shipping contract.** Append to `FREIGHT_OFFERS` in `src/data/freight.ts`. One can be deleted at any time.

**Worker tier.** Append to `WORKER_TIERS` in `src/data/workers.ts`. A save turns workers of a deleted tier into newly hired ones.

**Staff.** Append models of people, with their `potential`, to `INTERNS`, `TRADER_CANDIDATES`, `ANALYST_CANDIDATES` or `OFFICER_CANDIDATES` and job types to the archetype arrays beside them. Skill bonuses are in `SKILL_BUFFS` and scope weights beside it, in `src/data/staff.ts`. An intern also needs `INTERN_STORIES`. Never rename or delete a shipped id.

**Type of staff (role).** Add its id to `StaffRole`, then run `npm run check`: it names every list that still lacks it, one after the other. These are `ROLES`, `STAFF_TYPES`, `SKILL_TREES`, people in `officers.ts`, special moments in `LEVEL_REWARDS` and a wiki topic in `src/help/people.ts`. Perks, items and skill lines for everybody in the office include it by themselves (`src/data/jobs.ts`). A new skill goes to `StaffSkill`, with labels and buffs in `src/data/staff.ts`. What it does goes in a stage, which asks `canDo` for its task. Two choices for the player instead of one way of working: see "Settings of a job" in `people.md`.

**Something traders react to.** Append to `SIGNALS` in `src/engine/signals.ts`, with its lesson in `MISTAKES`. If people of the firm say it and can be wrong, give what they say as `told`. For something new they can do, such as selling short, add an `OrderSource` to `ORDER_SOURCES` in `src/engine/desk/options.ts` and carry it out in `src/engine/desk/carryOut.ts`. Both can be deleted again without touching anything else.

**Skill step or branch.** Append to a tree in `src/data/skillTrees.ts`. Both can be deleted at any time. For a new kind of effect, add a key to `PersonModifiers`, `BASE_PERSON_MODIFIERS` and `PERSON_BONUS_LABELS`, then use it where it counts. For a factory, that is `FactoryModifiers`, `BASE_FACTORY_MODIFIERS` and `FACTORY_BONUS_LABELS`. A new role or job gets its tree in `SKILL_TREES`, and a job also its situations in the `factory-trees` scenario.

**Skill line.** Append to `SKILL_LINES` in `src/data/skillLines.ts`, with the jobs that can have it. One can be deleted at any time, and whoever had it finds another one.

**Something that opens at a level.** Append to `LEVEL_REWARDS` in `src/data/experience.ts`. For a new kind of reward, add a field to `LevelReward` and read it in `experience.ts`. An entry can be deleted at any time.

**Personal item.** Append to `PERSONAL_ITEMS` in `src/data/items.ts`, with a `rarity` and a downside. For something new to count, add an id to `FeatId` and an entry to `FEATS`. An item can be deleted at any time.

**Special ability.** Add its word to `AbilityId` and an entry to `ABILITIES`, put it on an item, trait or skill step, and ask `hasAbility` in the one place that carries it out. **Tier of rarity.** Add its word to `Rarity`, an entry to `RARITIES` and a colour.

**Type of trader.** Append to `TRADER_ARCHETYPES` in `src/data/traders.ts` with its `nature`, and to the `trader-types` scenario. Never rename or delete a shipped id.

**Born trait.** Append to `TRAITS` in `src/data/traits.ts`. A trait can be deleted at any time. What it can do is under "Building blocks" in `docs/perks.md`.

**Moment that a perk waits for.** Add its word to `SituationId`, its words to `SITUATIONS` in `src/data/situations.ts` and when it is true to `READERS` in `src/engine/situations.ts`.

**Taste, such as for companies that pay a dividend.** Add a word to `LeaningId`, its words to `LEANING_WORDS`, and say in `src/engine/tastes.ts` how much of it a stock has. For the page with stats, add it to `TASTES` in `stats.ts`.

**Way to trade (build).** One more step in the fork of `OWN_STYLE` in `src/data/skillTrees.ts`, a trait with the theme `style`, an item, and an entry in `BUILDS` of the `trader-builds` scenario. Nothing in the engine knows a build.

**Event.** Append to `EVENTS` in `src/data/events.ts`. An event can be deleted at any time. News about it stays readable.

**Decision during an event.** Append an option or a question to `EVENT_CHOICES` in `src/data/eventChoices.ts`, with a price and a case in which it is wrong. For a new kind of effect, add a field to `ChoiceEffects`, its words in `eventChoiceView.ts`, and read it where it counts. Both can be deleted at any time.

**Source of pictures from above, or a level.** Append to `EYE_SOURCES` or `EYE_LEVELS` in `src/data/eyes.ts`. The signal, the lesson from mistakes, the page and the wiki follow by themselves. Another kind of company to look at is a word in `shows`, read in `isVisibleTo`. A source can be deleted at any time.

**Room.** Append to `ROOMS` in `src/data/rooms.ts`. It needs a reason to be beside something and a reason not to be. A new kind of effect is a key in `RoomBonus`, a line in `getPlaceEffect` and `getPlaceWorth`, and one place that reads `member.room`. A building gets rooms by a `plan` in `OFFICE_TIERS`.

**Office or equipment.** A step of the road goes into `OFFICE_TIERS` (cheapest first), and an office beside it into `OFFICE_CHOICES` with the `besideId` of its neighbour. Gear goes into the file of its theme in `src/data/gear/`, with `common` and `direction` for the prices and an entry of `GEAR_THEMES`. Both need `modifiers`. Add the sprite in `src/data/gearSprites.ts`. Never rename or delete a shipped id. Do not give an item only dormant bonuses, because buying it would do nothing. A direction is one more entry in `kinds` of its item: it has to give something up, and `--journey gear` shows whether some team wants it.

**Automation rule.** Append a ready-made rule to `RULE_TEMPLATES` in `src/data/automation.ts`. For a new trigger, extend `RuleTriggerType`, describe it in `TRIGGERS` and measure it in `readTrigger`. For a new way to size orders, extend `RuleSizingMode`, `SIZING_MODES` and `sizeBuy` or `sizeSell`. Never rename a shipped trigger or sizing mode.

**Explanation.** Append a topic to the file of its group in `src/help/`. See "Hints and wiki". A new skill also needs its line in `SKILL_NOTES`, and a new role a topic with its id.

**Sprite.** Append to `SPRITES` in `src/data/sprites.ts`, put the file in `public/sprites/`, and render `<Sprite id="..." state="active" size={48} />`. A missing file shows a badge. Sizes are in `public/sprites/README.md`.

**State slice.** Add it to `GameState` and give it a default in `createInitialState` or keep it optional. Old saves then need no version bump. Validate it in the file of its part in `src/engine/save/`, and call that in `hydrate` in `save.ts`.

**Field on something that is saved.** Add it to the type and to its function in `src/engine/save/`. `complete<T>` makes a forgotten field a type error, also an optional one, so use it for every type with optional fields or defaults.

**Old saves for the tests.** `tests/saves/` holds saves of real games from earlier versions, and `saves.test.ts` loads each of them. Never change one. After a new system, add a save of a game that uses it. A new registry whose ids are in a save goes in `REGISTRIES` there, which checks that its entries can be deleted.

**Changed save shape.** When existing data is renamed or restructured, raise `SAVE_VERSION` by 1 and add the step to `MIGRATIONS`, keyed by the old version. Never edit a migration that has shipped. An unreadable save is copied to `alpha-desk:save-backup` before a new game starts.
