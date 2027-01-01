# Perks and stats

Everything that changes how a person works, and the page that shows it.

## Skill trees

- The skill level says how well someone works, and the tree decides how they work. `SKILL_TREES` in `src/data/skillTrees.ts` has one tree per role of the staff and per job in a factory, made of branches with steps that are learned in order.
- A step is a perk with a `cost`. `modifiers` change the person, `firmModifiers` count for the whole firm while they are at work, and `factoryModifiers` for the factory they work in.
- `skillTree.ts` works for any `Learner`, and `SkillTree.tsx` for any tree view. Each kind of person only needs its own actions, reset price and place to keep the state.
- The last step of a branch is a `mastery`. A plan learns it only after the ordinary steps of all its branches.
- A `fork` in the data is a choice: steps in a row with the same `choice`, of which a person learns one. All ways of a fork cost the same. `getStages` groups them, and `getPaths` lists every way through a branch. Never loop over `steps` to see what someone could learn.
- At a fork a plan goes the person's own way (`getOwnPath`), always the same for one person. Whoever plans for others asks for it too. The player can pick the other way by hand.
- Points stay as rare as before, although the trees grow. More choice comes from more to pick from, not from more power.
- Points are never saved. They follow from the level (`getPointsAt`), less the learned steps, so a deleted step gives its points back.
- No branch may be the best everywhere. Give each a situation in its `description`, and a downside to its strongest steps. The `skill-trees` scenario checks this for traders, and `factory-trees` for a factory. `office-trees` does it for the others in the office.
- A `skillPlan` lists branches, and `followPlan` spends points in that order. `state.skillPlans` holds the plan that new people of a role start with. A person that the player may not control, such as the staff of a subsidiary, only needs a plan that someone else picks.
- Peter's rule: the player spends the points by hand at first, and people learn alone only once the player wants it. `getFirstPlan` is what everyone starts with whom the player hires: the plan for their role, the usual one if `newLearnAlone` is on, or nothing. Whoever is hired by a leader or a CEO always has a plan.
- `getUsualPlan` is the first `USUAL_PLAN_BRANCHES` of a tree. So the first branch in `SKILL_TREES` is the one that suits most people.
- `canLearn` says who waits for the player, and `tabNotes.ts` counts them on the tab. The balance tool starts with `startGame`, where people learn alone.
- `resetSkillBranch` is expensive on purpose, and switches the plan off.

## Skill lines

One more branch that everyone finds in themselves at work (`SKILL_LINES` in `src/data/skillLines.ts`). It is unknown when hiring, and shows between `LINE_LEVELS`.

- Which line, and when, follows from the id of a person and their job (`skillLines.ts`). So nothing is saved before. Once found, it is written into `line`, and new lines change nobody.
- `findOutLine` is the only place that uses the hidden part. The UI only says that there is something (`hasHiddenLine`).
- `getOwnBranches` is the tree of the job plus the line. Ask it for a person, and `getSkillTree` for a job.
- A line is an extra way to spend the same points, so nobody has to use it. Lines may do what no tree does, such as luck with special moments, or help beyond the own job.
- Whoever becomes a CEO finds another line, because a new job brings out another side.
- The `skill-lines` scenario checks that no line of a trader is a money machine. The other jobs have no such check yet.
- To remove them, delete the two files, `line`, `findOutLine` in the stages, the `lineFound` journal kind, the scenario and what the compiler then finds.
- Not built yet: personnel staff who get a guess of the line early, a price for known lines, news about lines of people in the factory, more than one line per person, and forks for the jobs in a factory other than the manager and the leaders.

## Born traits

The player calls them perks. In the code, a perk is anything that changes how a person works, and a trait is the kind that they are born with.

- Traits never change. They are in `traits` of a person, apart from `perks`, which holds what a person got later: skill steps and items in use. So no reset, new job or full drawer can touch them.
- `getPerks` in `person.ts` puts both together, and every pipeline asks it. Never read `traits` or `perks` for a bonus elsewhere.
- `TRAIT_RARITIES` says how often each rarity is drawn, what it does to the price of hiring, and how long such a person looks for a job. Building a team of people with rare traits is a goal for months, so keep `legendary` rare instead of making it weaker.
- `mythical` traits are blessings: about one in 1,200 of all perks, always hidden, and one of them for each kind of job. Another one is one entry with the theme `blessing`. Measured with 36 pairs in the same markets: the Touch of Midas adds about 1% a year to $60,000, which is within chance, and about $39,000 ± 12,000 (skill 40) or $22,000 ± 19,000 (skill 75) a year in a firm with more money than its traders can handle. In a company, the Crown of Croesus brings the owner 12 to 35% more (`ceo-traits`), and the Fire of Hephaestus makes it worth 1 to 22% more (`factory-traits`). For each job a blessing should beat the best legendary perk, but only a little.
- Two traits with the same `theme` never come together.
- `getKnownTraits` is what the player may see after some days with a person. The UI, news and leaders who hire use only that, and prices what everyone sees on the first day. See "Hidden sides".
- Recruits draw theirs with `drawTraits`. Everyone who is made up from an id, in a factory or as a CEO, gets them from it by `getBornTraits`, so old saves agree with new ones. Only the team that a CEO picks has none.
- `roles` of a trait says who can have it. A trait that does nothing in the present job, such as after `sendAsCeo`, stays and is shown as idle.
- Not every trait has a downside, because its price and rarity are the downside. The `born-traits` scenario checks how much each one is worth for traders, and `factory-traits` for the jobs in a factory. `ceo-traits` does it for the rarest perks of CEOs. The other roles in the office have no such check yet: put pairs of accounts with and without the perk into one world, because it is too weak to see between two games.
- People from before traits existed draw them from their id, so nobody is left without.
- To remove them, delete `src/data/traits.ts`, `traits.ts`, `Traits.tsx`, the three scenarios, the `traits` fields and the `starRecruit` journal kind.

## Title perks and skill books

- Both are in `src/data/batchE/` and are earned like items: `needs` names feat counts, and `office`, `mythicalItem` and `starRoster` add what a count cannot say. `grantHonours` in `src/engine/honours.ts` runs with the items, once per market day, for the office staff only.
- What is earned is an id in `perks`, so saves need nothing new. A title is a plain perk. A book opens a branch for its owner: its own two steps, a second skill line (`unlocksLine`), or a line drawn from the person's id (`extraLine`).
- The player sees no condition before it is met. The card shows what was earned under "Titles and books".
- To remove them, delete `src/data/honours.ts`, `batchE/books.ts`, `batchE/titles.ts`, `honours.ts` in the engine, `getBookBranches`, `HonourNeeds`, `TitlePerk`, `SkillBook`, the two journal kinds and the two switches.
- Not built yet: honours for factory people and CEOs, a book that lies in the office until somebody is told to read it, and pictures.

## Building blocks

What a perk of any kind (trait, skill step, item) can be made of. A new perk is one entry in a list, and a new block is one entry in the list of that block.

| Block | What it does | Where the list is |
|---|---|---|
| `modifiers` | A number that is always better or worse. `studyMult` is how closely somebody studies | `PersonModifiers` |
| `leanings` | What they are drawn to, never a ban. `rising` and `fallen` for prices, `run` for letting gains run, `small`, `middle` and `big` for companies, `funds` for index funds | `LeaningId`, words in `LEANING_WORDS` |
| `sees` | Points of skill for one signal only, also below 0 | `SIGNALS` |
| `ability` | Something that nobody else can do. `addsToWinners`, `smallOrders` | `abilities.ts` |
| `parts` | Any of `modifiers`, `leanings` and `sees`, but only `when` a moment is there | `SITUATIONS` for the words, `READERS` in `situations.ts` |

- `updateSituations` notes once a day in `now` which moments of their own perks are there. Everything else follows in `person.ts`, so no stage asks when a perk counts. The feature `situations` switches all parts off.
- A taste for a size of company (`tastes.ts`) changes which companies are on the watchlist and makes such a purchase look a little better. The list never gets longer by it. Analysts look at companies in the same way.
- A build is a perk, an item, a way in the skill tree and a setting that belong together: Sniper, Surfer, Contrarian and Collector, listed in `BUILDS` of the `trader-builds` scenario. The game itself does not know the word. Another one is one more entry in each of these lists.
- Measured with `trader-builds` (6 games of 4 market years, 8 traders for each build in the same world, skill 20, 50 and 80, a rising and a falling market). More earned a year than a trader without anything, as a share of the money they handle, where the build belongs and elsewhere: Surfer 3.7% (rising) and 0.8%, Contrarian 3.7% (falling) and 1.6%, Collector 2.4% (weak traders, who pay most for clumsy orders) and 1.7%, Sniper 1.6% (great traders) and 0.8%. Each within about 1.5%. The Sniper handles 6% more money since then, which is not measured again.
- A good mix may beat a complete build, and that is fine: a Collector by nature who learns to surf earned 2.0% more than a complete Collector. The scenario only complains above 3%.
- What makes a build felt is `bookLimitMult`, best inside `parts`, because it counts in full. Single points of `sees`, `studyMult` or a leaning alone disappear in the luck of the market.
- Not built yet: moments of a single trade (such as "with a company that they know"), perks that come from what somebody lived through, and blocks for the jobs outside the trading desk.
- To remove a perk, delete its entry. To remove the parts, delete `situations.ts` in `data` and `engine`, `parts` and `now`.

## Personal items

- People earn items by what happens to them at work, never by chance and never for money. `PERSONAL_ITEMS` in `src/data/items.ts` names a feat and a goal, and `FEATS` in `items.ts` counts the feats once per market day.
- The staff and everyone who runs the player's factory can earn them. `roles` of an item are roles of the staff or jobs in the factory. `count` of a feat is for the office, `countInFactory` for the factory.
- An item in use is a perk, so it needs no code where it counts. `items` lists what a person owns, and `perks` also has those in use.
- `rarity` is one of `RARITIES` in `src/data/rarities.ts`, which everything with tiers shares. A tier has a name, a colour (`rarityColors.ts`) and `mostChange`, the most that an item may change any single number. So a rare item is a little stronger, but what makes it special is what it can do.
- `isUnique` means there is only one in the world. It becomes free again when its owner leaves.
- `ability` lets a person do something that no number can say. `ABILITIES` names it, and the stage that carries it out asks `hasAbility`. It never names the item, so traits and skill steps can have abilities too.
- Levels open places for items in use (`itemSlots` in `LEVEL_REWARDS`). A new item fills a free place by itself, and `toggleItem` or `toggleKeyItem` lets the player change that.
- Items belong to the person and leave with them. Nobody can pass them on, or hiring and firing would collect them.
- Most items only help. A downside appears where it fits the story. A rarer one may bring more, and the rarest take very long to earn. The 270 of Batch E are in `src/data/batchE/items.ts`, 30 for each office job; their balance has no scenario yet. The `personal-items` scenario checks those of traders, and `factory-items` those of the people in a factory. The others in the office have no such check yet.
- To remove them, delete `src/data/items.ts`, `items.ts`, `PersonalItems.tsx`, the stage, the two actions, the scenario, `ItemsView`, `itemSlots`, `BIG_WIN`, `BIG_LOSS`, `FULL_DELIVERY`, `CLEAN_PLANT`, and `items` and `feats` on `StaffMember` and `KeyPerson`.
- Not built yet: items for CEOs (call `giveItems` for them, as `awardInFactory` does), items that get better with use (a list of goals instead of one), a sprite per item, a `JournalKind` for news about a new item, and swapping by a plan.

## Stats of a person

Peter's rule: every person has a page with all stats, what each one really does, and where every part of it comes from. The button is on their card.

- `stats.ts` calculates nothing. An entry of `STATS` reads the function that the game itself uses. If there is none, take the formula out of the stage into a function and call it from both, such as `getTalkDays`. Never write a formula twice.
- Sources are found by reading each stat again and again: first for the bare person, then with one more of `getLayers` each time. So new skills, items and perks show up by themselves, and the lines always add up to the value. A new kind of cause, such as a mentor, is one more layer.
- Everything uses `asKnown`, the person without the perks that the player has not found out. Whatever else shows numbers of a person needs it too, or it gives secrets away.
- `tests/stats.test.ts` fails for a skill step, item or perk that changes no stat of its job. Then either it does nothing, or a stat is missing.
- `companyStats.ts` does the same for the player's factory, regions and subsidiaries. There a stat is about the company, so it starts without the person (`withPerson`), when somebody else does the job. A CEO always exists, so theirs starts with a bare one. Stats that somebody does not change are left out, and a new key of `FactoryModifiers` or `CompanyModifiers` shows up by itself.
- The skill tree reads the same page with one more step (`previewStep`), so before and after are always what the page would say.
- To remove the page, delete `stats.ts`, `companyStats.ts`, `StatsWindow.tsx`, `statFormat.ts`, `Preview` in `SkillTree.tsx`, its button, the topic, the test and what the compiler then finds.
- Not built yet: what a new item would change before it is put to use (`previewStep` with its id).

**Proof from real trades.** `proof.ts` shows on the same page what a perk really changed, such as hypes that Cool head kept a trader out of.

- `getDecidingPerks` are the skills, items and traits that change what someone falls for or leans to. After each decision the desk lets the trader decide again with the same luck but without one of them (`noteSearch`, `noteDecision`). It uses no extra random numbers, so it never changes the game.
- It counts only if the choice goes another way, and one story about an asset counts once in `PROOF_SAME_DAYS`. Something they would not even look at counts only if they would still do it after a closer look.
- `state.proof` holds the counts by person, perk and `ProofId`. `PROOFS` in `src/data/proof.ts` has the words. Another kind is one entry there and a line in `findAvoided` or `findCaused`.
- Hidden perks count too, but the page shows them only once the player knows them.
- To remove it, delete `proof.ts`, `src/data/proof.ts`, the slice, the topic, the test, `Proof` in `StatsWindow.tsx` and what the compiler then finds.
- Not built yet: other jobs than traders, perks that change skill, and what the avoided trade would have cost.

**Report cards.** Peter's rule: the player always sees whether somebody is worth it and how good they are at their job. `state.staffReports` only counts, and nothing in it changes the game.

- `getBrought` is everything that somebody brought before their wage: their part in closed trades, open trades at the price of now, dividends, and other work such as what a risk officer saved. `getTradeResult` is the same without dividends. "Lately" is a sum in which older days count less (`REPORT_MEMORY_DAYS`).
- A trade that a risk officer refuses or closes waits in `waiting` and counts by what the price really did (`watchCall`). One trade counts once, however often a trader asks.
- Dividends count at the payout, after the yearly costs of a fund (`record.dividends`). A dividend that bought more shares raised their cost by the same amount, so open trades do not count it again. What had built up on a trade that is sold before the payout goes to the account and to nobody's card. Money of clients counts for nobody. The card shows dividends apart, and the verdict says when only they carry somebody.
- The ranking of teams uses `getTradeResult`, so rounds that are under way in an older save do not jump.
- `judgeMoney` gives the verdict. A trader who would earn their wage with as much money as they handle is "too expensive for your size", and not bad.
- What an office manager and an HR manager do has no price, so never make one up. Their report says what they changed.
- The card shows one line, and the rest is the part `report`. A new job adds a label in `HIT_LABELS` and calls `noteCall`, or gets a function like `reportOnOffice`. A new post also joins `POSTS`.
- The reports hint at no combinations. Peter wants to find good builds alone.
- To remove them, delete the two files, `ReportCard.tsx` (keep its `Results`), the slice, the stage, the calls, `getCleaningGain`, the feature, the topic, the test and what the compiler then finds.
- Not built yet: a comparison with the index fund, money from hidden gems and early tips, and reports for the people of the company (`teamWorth.ts` has the numbers).
