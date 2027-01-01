# People

Staff, levels, who can be hired and what people want.

## Staff

- Skills run from 1 to 99. A role in `ROLES` lists its skills and which count on each scope.
- `getPersonModifiers` combines the perks of one person. Skill tree steps, items in use and born traits are all perks. Read a wage with `getSalary`, never from `salaryPerMinute`.
- A person who is not in the candidate list is valid as long as the archetype exists, so generated people can be saved.
- An analyst raises the skill of traders on the assets both cover. Each asset uses only its best analyst, and how much they help depends on their time (`docs/desk.md`, "Time of analysts"). They get that part of the result when the trade is closed.
- `mandate` holds the limits that the player sets for a person. New limits go there.
- A small team burns out slowly (`closeTeamModifiers`), from `ALONE_BURNOUT` for one person to the normal speed at `CLOSE_TEAM_SIZE`.
- People go for a break by themselves at `mandate.breakAt` and return alone (`onBreak`). So resting people is no chore, and when to do it is something to tune. The `breaks` scenario compares the times. At full burnout they rest by force, for longer. `resting` is the player's own switch. To remove breaks, delete both fields, `getBreakAt`, `setBreakAt`, the feature, the topic, the field on the card and the scenario.
- Salaries take accrued dividends before anything else does. Unpaid costs are a debt that lowers morale, and are settled first.
- The office's `staffSlots` caps hiring. A team can be larger than that only in a save from before offices. Nobody is fired, but hiring waits for room.

## Staff types

- `STAFF_TYPES` in `src/data/staffTypes.ts` lists every kind of employee in all three places: the office, the factory and subsidiaries. It says what each is better and worse at, and which tasks are theirs. Look there before adding a type, because two that do the same are one too many.
- Peter's rule: every type needs at least one thing that only it can do, and each task feeds a system. Such a task is `isSpecial` and belongs to one type, which the content test checks.
- An empty job can be covered, but only the everyday part of it. `isCovered` marks special tasks that whoever covers the job still does today: shipping contracts and the next level. They should become truly special.
- The engine asks `canDo(person, 'trade')` or `findPostHolder(state, 'limitRisk', ...)`, never `role === 'trader'`. So a task can move to another type, or be switched off with `task:scout`, without a change where it is carried out.
- Skill changes the chance and the size of a task, and never switches it on or off.
- Every type has a special task now. A new type without one goes into `WITHOUT_SPECIAL` in the content test until it has.
- To add a task, add an id to `StaffTaskId` and an entry to `STAFF_TASKS`, give it to a type, and ask `canDo` where it is carried out.

## Settings of a job

One slider per job between two ways to work, such as backing the stars or sharing evenly. The desk leader, the analyst, the risk officer, the HR manager, the office manager, the client manager, the dealmaker and the systems engineer have one.

- A setting is one entry in `JOB_SETTINGS` (`src/data/jobSettings.ts`): the role, a name, and for each end a name, a sentence and `leanings`. The view, the slider (`JobSetting`), the action `setJobSetting` and the save serve all jobs.
- The value runs from -1 to 1 and is kept in `mandate.setting`. Missing means 0. So a job that gets a setting later works as before until the player moves it.
- `getNature` adds it to what the person is drawn to by perks. So no stage asks for a setting by name, and perks, items and steps work together with every setting.
- To remove it, delete the data file, the action, `mandate.setting`, `JobSetting` and `getSettingView`.
- Not built yet: `modifiers` on an end, for a job where it is about numbers and not about a choice (the risk officer did without it: `strict` is a leaning that the stage also reads as a number). `getPersonModifiers` keeps its results by the list of perks, so the value then has to become part of that key.
- A way to trade, such as Sniper or Surfer, is a type in `TRADER_ARCHETYPES` with its `nature`. It needs no setting.

## Whom to help

`chooseWhom` in `helping.ts` is for every job that helps others. The job says what help is worth with each person, how good they are and how much they get already. The leaning `stars` pulls toward the best and those who get a lot, and below 0 toward everyone else. The desk leader, the analyst, the risk officer, the HR manager, the office manager and the client manager use it, all through `reviewParts`, which thinks again about one part at a time. Work that is no person, such as digging, is one more candidate with its own `leans`.

## Levels

Levels run to 99 (`MASTER_LEVEL`) for everyone who learns: the staff, key people in a factory and CEOs. The staff of the trading firm goes on to `MAX_STAFF_LEVEL`, 300. Levels are the main long-term progress of a person, counted in hours of play: about 2 for level 10, 30 for level 30, 100 for level 50 and 500 for level 99.

- A level is experience, and a skill is how well someone works. No level may switch ordinary work on or off. What opens at a level (`LEVEL_REWARDS` in `src/data/experience.ts`) is something extra on top, and skill only makes it likelier.
- Everything a level does is worked out from the level (`experience.ts`), so all numbers can change without touching a save. The test wants a next reward at every level.
- Skills grow less with each level (`SKILL_GAIN_FADE`), and still stop at the potential. The wage rises by the same sum each time.
- After 99, skills and points stand still, and it takes about as long to 125 as it took to 99. What still grows are the curves by level that have a point past 99 (`WATCH_BY_LEVEL`, `CHANNELS_BY_LEVEL`, `BOOK_BY_LEVEL`) and `LEVEL_REWARDS`. These are the hooks for more: a new line past 99 in one of them is all it takes. Keep the steps small, because there are many.
- Help from gear, offices, events and trades fades with the level (`LESSON_BY_LEVEL`, `getXpHelp`). They multiplied the XP of traders by 6 to 9 from 50 hours on, and the best were at 99 after 200 hours.
- Nobody is ever perfect: at skill 99 `JUDGMENT_ERROR`, `CLUE_DEPTH`, `SELF_KNOWLEDGE`, `NOTICE_CHANCE` and `TEMPTATION` all leave a rest, and a test checks it.
- Points: one per level to `EARLY_POINT_LEVELS`, then one every `LATE_POINT_INTERVAL`. They never pay for a whole tree of three branches, so a person stays a choice. A larger tree needs only new steps, and maybe a smaller interval.
- XP comes from time at work and from what happened (`FEAT_XP`): hard days and bad losses teach the most.
- A `studentId` is a lesson. The student learns faster, and the teacher works a little less. It ends by itself once the student has caught up.
- Special moments (`moments.ts`) have their own random numbers. A new one is an id in `MomentId`, an entry in `LEVEL_REWARDS` and a call of `rollMoment` where the work is done.
- The `levels` scenario checks that a higher level is worth more at the same skill. `BRANCH_LEVEL` in the balance tool is the level that can pay for a whole branch.
- To remove moments, delete `moments.ts`, its slice, the rewards and the calls. To remove teaching, delete `studentId` and what the compiler then finds.
- Not built yet: rewards for key people and CEOs (`getRewards` takes a staff role), new kinds of trades or a second field of work by level, hard moments in which experience counts more than skill, a teacher who passes on a skill step, and news about a level (`LEVEL_REWARDS` and the journal's `levelUp`).

## Promotions

Every first person is an `intern`. With a level, one skill and sometimes a number of good trades (`src/data/promotions.ts`), the player can make an intern of the firm a Day, Macro, Dividend, Quant or Options Trader or an Industry Specialist (`promoteStaff`). The card shows what each way would change in the stats (`previewPromotion`), also before the gate is met. Only `archetypeId` and the wage (`PROMOTION_RAISE`) change. There is no way back. Feature `promotions`. To remove it, delete the data file, `engine/promotions.ts`, the action, the view field, the box on the card and the topic.

Measured on 2027-01-01 (`roi-gates`, $30,000, 3 market years at the gate), gain against staying an intern:

| Type | Before (24 games) | Now |
|---|---:|---:|
| Day Trader | -$1,380 | +$893 (40 games: $2,829 ±$519 against $1,935 ±$324) |
| Quant Trader | -$2,580 | +$861 (40 games: $5,391 ±$647 against $4,530 ±$638) |
| Industry Specialist, not changed | +$2,461 | +$2,053 (24 games) |

The wage was not the reason: it costs about a dollar a minute. Both left most of their money idle, by a small `positionShareMult`, and the day trader also sold before a trade had paid (`hold`) and lost twice as much by clumsy orders. So sizes, the leaning and `slipMult` changed, and the gates and wages did not. The 40 games use seeds that no setting was picked on.

- The type `day-trading-intern` is retired. Saves load such a person as a Day Trader, who has the same nature and handles a little more money (`RETIRED_ARCHETYPES`).
- Not built: chiefs do not promote people of their teams, and a balance run never promotes.
- Checked on 2027-01-01 with each intern over 20 born limits: everybody reaches a gate by level 11, mostly Day Trader or Dividend. Not everybody can reach every type: a low quant limit rules out Options Trader. A test in `tests/batchL.test.ts` keeps that nobody is stranded.

## Mastery past 99

For the staff of the trading firm. People of factories and subsidiaries (`KeyPerson`) stop at 99 as before. Numbers: `src/data/mastery.ts`. Code: `engine/mastery.ts`. Switch: `mastery`.

- Levels go to 300 (`ERA_LEVEL_CAPS` in `config.ts`). From level 100 each level gives a fixed gain of skill (`MASTERY_GAIN`), and the born limit rises by one a level, so anybody gets past 99. Skills stop at `MAX_STAT` 300. A starting intern passes 100 somewhere after level 100.
- In the work a skill above 99 counts softly (`overflowStatCurve`): 134 as 108, 200 as 117, 300 as 124. Somebody with a skill past 99 brings up to `getSkillCeiling` to a thought, everybody else up to 99. That counts for what they notice and understand of clues, self-knowledge, early news, analysts' reading of companies, deals and outlooks, and finds of unknown companies.
- Choices count it too: judgment error and chance to notice an option in `decide` (HR, office manager, risk officer, chiefs and every other choice of the staff), temptation, HR's guess of potential, the risk officer's limit and how much a trader puts into one asset. Their curves in `skillCurves.ts` have one point at 139 (`MOST_WORK_SKILL`), small steps, and nobody gets perfect.
- A choice takes `getWorkSkill` (`engine/staffMember.ts`), never `getEffectiveness(x) * MAX_SKILL`: good spirits, perks or gear alone never get past 99. Born limits, factory and company people stay at 99.
- Still flat past 99, on purpose: what HR adds to the pool of applicants and to how long a scout search takes, and other uses of `Math.min(1, getEffectiveness(x))` (focus, peers, engineering, knowledge contacts). These are not choices.
- Every 20 points of the best skill are one rank. Ranks are bonuses in `getPersonModifiers`, never saved. From 200 the job adds `ROLE_MASTERY_AXIS`. Teachers gain per rank too.
- `LEVEL_BAND_UNLOCKS`: longer lists, and one more thought at once from level 200 (at most `MOST_THOUGHTS` 4).
- `LEVEL_GATES`: a firm without a name stops at level 199, then 299. Experience is kept.
- To remove: the switch, then the two files and their callers.
- Not built: mandates or allocation priority by level, analysts reading corporate actions earlier by name, mastery of factory people.

## Courses

Something to decide from the first minutes on: money and tiredness now, for a skill that the player picks. Everything is in `courses.ts`, `src/data/courses.ts`, and `study` and `courses` on `StaffMember`.

- Everyone takes each course once, and it teaches less the more somebody knows. So money never replaces levels, and a rich firm cannot make everyone perfect. Each one costs about ten times as much as the one before, which leaves something to pay for after months.
- The potential still limits every skill. The screen only says "up to", or it would give the limit away.
- Measured: a new firm that takes every course as soon as it can falls behind (`courses`). A team of four at level 20 earns the price of the first three back in about half an hour (`courses-team`).
- To remove them, delete the two files, `Courses.tsx`, both fields, the stage, the action, `getStudyTiring`, the feature, the journal kind, the topic, the scenario and what the compiler then finds.
- Not built yet: courses for people in the factory and CEOs, people who ask for one themselves (`WISHES`), and a course that teaches an ability.

## Potential and recruits

- `potential.limit` is the most that any skill of a person can reach. It is fixed when the person is created, never by dice later. `null` means no limit, as for people from old saves. Everyone who learns has one, also in the garage, a factory and a subsidiary, where it follows from the id (`getBornPotential`).
- The limit is hidden. The UI and everyone in the game read `getPotentialGuess`, which always holds the truth and gets narrower with time. `growSkill` is the only place that applies the limit.
- Peter's rule: nobody sees at once who can become great. It takes hours (`POTENTIAL_FULL_DAYS`), counted in `insight.watched`, apart from the days in which hidden perks show. Whoever knows people makes it faster (`getPotentialTalkDays`), and names one rank (`judgePotential`), which can be wrong. That is always the same for two people, or asking again would find the truth.
- Peter's rule: none of the first people of either world can reach the top (`FIRST_PEOPLE_LIMIT`).
- Recruits of the pool follow a curve over the life of a firm: `getRecruitCeiling` caps the limit at `RECRUIT_CEILING.nameless` for a firm without a name, rising to no cap at `fullAt` supply growth. It touches the limit only. Perks, items and trees follow from levels, so early people get them all. With `hiringPool` off there is no cap. The people of extra teams (`meetPerson`) and the applicants of `applicants.ts` have no cap from it: their models and prices are the curve there.
- Mentors (feature `mentors`): whoever reached their limit (`hasReachedLimit`) teaches from `MENTOR.level` on, at least by `MENTOR.teaching`. It costs the same share of their own work as any teaching. To remove it, delete `MENTOR`, the feature, the help topic and the line in `getTeaching`.
- Talent sets how fast somebody learns (`TALENT_SPEED`), so the player can notice a gem before anyone says it. `growSkills` gives what a full skill cannot use to the others, or nobody would ever become a master: side skills alone only gain about 37 points in 99 levels. Someone with the limit 99 ends at 99 and about 88, and someone with 66 at 66 in everything.
- The first time that everyone can see the top rank of somebody is news (`gemShown`).
- What skill is called is only words: `TRADER_STYLES` for traders, and `SKILL_RANKS` for all others.
- `POTENTIAL_RANKS` are only labels, from F to S. Append or move one at any time.
- A price must never follow from the potential, or it gives it away. It follows from the skills that everyone can see.
- `getJobSeekers` lists everyone who can be hired: those of `applicants.ts` and `state.recruits`, who find another job after a while.
- There is always one applicant of each model. After `APPLICANT_STAY_TICKS` it is another person, which follows from the time, so nothing is saved. While somebody of a model works anywhere, nobody new of it comes (`findWaiting`), or waiting alone would bring any number of the best people. Interns are the exception, so that no firm gets stuck.
- Names are picked from `FIRST_NAMES` and `LAST_NAMES` in `src/data/recruits.ts`, about 90,000 mixes. Appending is safe: whoever was hired is saved with their name.
- Peter's rule: nobody important is the same in two games. `STAFF_CANDIDATES` only holds models. `applicants.ts` makes up someone like each of them from `state.seed` and a number: name, skills, potential and born traits. So nothing is saved, and whoever was hired keeps what they were. `APPLICANTS_PER_GRADE` is how many there are of each. More of them make a rich firm stronger, so check the balance.
- One of the first interns can always grow to `DECENT_LIMIT`, further than most, and the game does not say who.
- In tests and the balance tool, `hireLike` of `balance/grades.ts` hires whoever is like a model, and `hireModel` makes them exactly like it.
- Recruits have their own random numbers in `state.recruits.rngState`, so changing them never changes the market.
- Names, skills, prices and the length of a stay are in `src/data/recruits.ts`. Change them at any time.
- **Asking somebody to wait** (`holdRecruit`, rules in `getRecruitHold`): an HR manager at work gets a recruit to stay `RECRUIT_HOLD_DAYS` longer, by skill. Once for each, and `RECRUIT_HOLDS` at a time. The price is the place in the pool, which nobody new can take meanwhile, so asking everybody makes the search worse. Only for the recruits of the pool: applicants wait anyway, and people from next door are in the hands of `rivals.ts`. It is saved as `isHeld`. To remove it, delete the action, `getRecruitHold`, `isHeld`, `hold` in the view, the button, the feature and the topic. Not built yet: HR who asks somebody by themselves, a recruit who says no, and applicants or people from next door.
- **The pool grows with the firm** (feature `hiringPool`, `hiringPool.ts`). Reputation / (reputation + `RECRUIT_SUPPLY.half`) says how far. It brings up to `places` more recruits at a time, who can do `skill` points more when they come. The limit does not rise, so a great talent stays rare, and a firm without a name sees exactly what it saw before.
- Every `OPEN_DAY_DAYS` a known firm has guests who leave when the next ones come. That follows from the tick, so nothing is saved.
- `refreshRecruits` pays an ad: everybody goes who is neither pinned (`pinRecruit`) nor held, and the places are filled at once. The break between two ads (`nextRefreshTick`) and the price keep it from being the way to roll for stars. Pins do not stop anybody from taking another job. That is what holding is for.
- `scoutRecruits` lets the HR manager look for one job first. It is a chance by skill and never a filter, and costs time (`SCOUT_SLOWER`).
- To remove it, delete `hiringPool.ts`, `views/hiringBoard.ts`, `HiringBoard.tsx`, the three actions, the constants and the feature, and let `recruits.ts` ask `getSearch` again.
- Star Magnet (`starMult`): a HR manager with it weighs born traits with `isNews` higher for recruits who come while they invite (`drawTraits`). Not built yet: open days for one job, an ad for one job, and people who come because of the name of somebody who works here. A talent for another role (another field next to `limit`), and big moments such as a crash that show more of somebody (a call of `watch`).

## Trial

One person at a time works here before the player decides, so that hiring is a choice with something to see. It fills hours 5 to 15, when four seats are taken for a long time.

- Whoever is on trial is a normal member of `state.staff`, so every system works for them without knowing about it. The slice `trials` only says who it is and until when. `countSeatedStaff` leaves them out, and that is the whole extra chair.
- `trial.ts` has the facts, `trialStage.ts` ends trials and invites people, and `actions/trial.ts` has the ways out: keep, swap and let go. No answer lets them go after half an hour, which costs only the fee.
- `TRIAL_FEE` is part of the price, so keeping somebody costs no more than hiring them. It is what makes a wrong pick cost something, and nobody gets a second trial (`triedIds`), or the chair would be a free seat for the same person.
- `insight.ts` asks `isOnTrial` for the pace of getting to know somebody. `TRIAL_INSIGHT` times `TRIAL_DAYS` is `INSIGHT_FULL_DAYS`, so nothing is hidden at the end. A test checks it.
- Shares that they bought stay with the firm, and the other traders sell them (`findLeftovers`).
- While a client has them, the trial waits.
- Whoever goes home becomes one of the people with a past (`hunters`, see `firm-path.md`, "Rival firms"). They keep what they learned, and the firm next door can meet them. The firm does not invite anybody back by itself whom it let go. With rival firms switched off, they go back to where they waited before.
- The firm invites by itself with `invites`, through `decide`, so that a good HR manager picks better. `TRIAL_INVITE_CASH` keeps it from hurting a small firm that nobody looks after.
- Measured (`npm run balance -- trials`, firms after 5 hours, one hour, 6 games, 2026-12-25). Gain a year: $779 (±$321) with nobody new, $498 (±$537) with somebody on trial who never stays, $1,040 (±$764) for a player who also counts the level of whoever would go, and -$740 (±$507) for one who only looks at skill and potential. So a swap costs the experience of the one who goes, and that is the decision. Without news: 6.8 minutes at most, and 4.2 with trials. With a fee of 20% the trials alone cost as much as they brought. Not measured: how much better people bring over many hours.
- To remove it, delete the slice, `trial.ts`, `trialStage.ts`, both other files called `trial.ts`, `TrialPanel.tsx`, the topic, the need, the note, the news in the briefing, the habit and the scenario. Somebody on trial then simply works here.
- Not built yet: the person on trial deciding whether they want to stay (their morale is there already), a price that follows from how they did, a second chair in a larger office, and trials in the company.

## Hidden sides

`insight.ts` keeps one number per person: how many days the player knows them. Everything hidden about people only asks for it, so a new secret needs no code there.

- Peter's rule: people say what you want to hear, and only at work you see that someone is bad at it, or a superstar.
- Working together raises the number by one per market day, up to `INSIGHT_FULL_DAYS`. `getShowDay` says when a trait shows. It follows from the person's id, so nothing about it is saved.
- `hideChance` of a rarity says how often a trait is hidden. `isSecret` ones always are, so they may be stronger. A trait that changes the wage never is, because the wage is seen by everyone.
- The price only follows what a person tells. So whoever finds out more than others gets great people cheaply, and that is what HR is for.
- `JUDGES` lists who finds out about people: the HR manager for the trading firm, and the best hiring manager for the factory. Each picks someone with `decide`. A talk is worth many days, by skill, and brings an opinion of what is still hidden, which can be wrong.
- The HR manager also invites one of several people who ask for a job (`findRecruit` in `recruits.ts`), by skill, potential and all perks. Talks alone were not worth a seat, because few recruits come by. Whoever comes without an HR manager comes by chance.
- How far somebody can grow has a number of its own that takes hours (`watched`). See "Potential and recruits".
- The UI must never show that something is hidden, only how well the player knows a person.
- `hiddenSides` switches all of it off, and then nobody has secrets. To remove it, delete `insight.ts`, its slice, stage and AFK step, the role with its people, tree and traits, `hideChance`, `isSecret`, and the days in `getKnownTraits`.
- Not built yet: the player asking HR to look at one person (a leaning in `talk`), HR that warns before someone leaves, and leaders of regions as candidates.
- The `hr-manager` scenario checks that the team gets better people, which pays off only in a long game. `improveTeam` is the player who swaps people for recruits.

## Time of the HR manager

The HR manager divides their time (`HR_ATTENTION`) between the search for new people and the people of the firm. The plan is in the `attention` slice, where `SEARCHING` stands for the search.

- `getSearch` in `hrTime.ts` is the only place that says how the firm looks for people: how many the manager meets (`INVITE_PER_PART`), how soon the next one comes and how many can wait. `recruits.ts` reads it. Two parts are about what every HR manager did before.
- A part for somebody of the team makes them learn faster (`getCareLesson`), and talks go to them more often (`getTalkWeight`), so their potential shows sooner.
- `hrTimeStage.ts` decides. A person is worth the more, the more they can still grow (`getRoom`). The search is worth less with each part (`SEARCH_WORTH`, `SEARCH_FADE`). The leaning is `talents`.
- Abilities: `addressBook` lets one more person wait for a job, `armchair` makes a talk a break, and `schoolReport` makes lessons stronger for whoever can still grow a lot.
- With `hrTime` off, they meet `INVITE_PICKS` people as before, and nobody learns from them.
- To remove it, delete the three files, the stage, the ability checks, `inviteMult`, the topic and the scenario, and let `recruits.ts` use `INVITE_PICKS` and its own constants again.
- Measured (`npm run balance -- hr-time --games 12`, 2 years, skill 60, level 20, six traders). XP per trader: 629 without anybody, 685 as usual, 700 for "own people", 893 for a talent coach, 595 for a headhunter. How far applicants can grow: 61 without anybody, 66 as usual, 59 for "own people", 77 for "new talents", 83 for a headhunter. The slider alone does more for the search than for the team.
- Not built yet: a search that is worth less while every seat is taken, and the player asking for one kind of person.

## Minds and wishes

- `minds.ts` knows no job. A person has a character, which never changes, and a `Mind`: the wish of the player and trust in the player.
- A wish from `WISHES` is a leaning like any other, times trust. So it nudges, counts more with someone who trusts the player, and never forces.
- Trust moves slowly to what `TRUST_SOURCES` add up to: a free hand raises it, and so does a wish that suits the person. One against their nature lowers it. Each new wish costs a little, or the player would change it all the time. A new reason is one entry, and the UI shows it by itself.
- `explain` turns the reason of a decision into words, and says so when it was the idea of the player.
- To give wishes to someone else, such as a trader or a CEO: put `mind` on the person, pass `getLeanings(character, mind)` to `decide`, let the options say what they lean to, call `followTrust` once per market day, and use `askFor` in an action.
- To remove wishes, delete `minds.ts`, `src/data/wishes.ts`, `mind` on `KeyPerson`, the action, `MindView` and the scenario, and pass the character alone.
- Not built yet: friends and rivals (more parts of `getLeanings`), rewards and talks (more `TRUST_SOURCES`), and overruling a decision for trust.

## Goals in life

Peter's rule: people have minds of their own. Every trader and every chief of an extra team wants something, works towards it by their own decisions, and the player can watch it happen.

- A goal is one entry in `LIFE_GOALS` (`src/data/lifeGoals.ts`: words, `leanings`, patience) and one in `LIFE_GOAL_KINDS` (`lifeGoalKinds.ts`: who would want it, how it is counted, what they do at once). `lifeGoalStage.ts` picks one with `decide`, follows it once per market day and ends it. It names no single goal, except that a race with a colleague is decided at its end.
- A goal works only through what is there already: `getDrive` adds its leanings to someone's nature in the desk, `chooseFocus` reads `dream`, chiefs read them in `getChiefLeanings`, `getExtraWork` moves the break, a mentor starts to teach, and somebody who saves pays for a course out of the wage. Nothing gives a bonus for having one.
- A dream of an industry usually follows the trader's taste (`getFavourite` in `experts.ts`), at `GOAL_FIELD_LIKED` about 7 times in 10. Not for those who like a bit of everything. What they already know still counts, and goals that run stay.
- On the Work tab the industry they work on comes first, and under it what pulls at the choice: liking, dream and knowledge. They need not agree, and the card says so.
- The story of a trade names the goal if it decided the trade (`goalId` on `TradeThought`). It never says so if their nature was stronger.
- The player can stand behind `GOAL_BACKS` people, or ask somebody to leave a goal, which costs morale (`supportGoal`). Nobody can be given a goal. That is on purpose: the player nudges.
- Reaching one brings pride for a while, and a skill point at the 1st, 3rd, 6th, 10th and so on (`bringsPoint`). One point each would have doubled the points of a person after 100 hours. Goals grow with each one reached (`GOAL_GROWTH`), so there is always a next one.
- Only the main team and the chiefs tell theirs in the news (`isManaged`). People of extra teams have goals too, or they would work in another way than the rest.
- Goals have their own random numbers. In AFK mode the day stands still, so goals wait.
- The `life-goals` scenario compares people with and without a goal within one world. Goals should make people different, not better. Measured on 2026-12-25 with 5 average traders per goal and 8 games, all are within about 0.6% a year of people without one. A firm after 50 hours is worth the same with and without goals (-$140,000 ± $370,000 of $14.1M). Whoever wants one big trade buys and sells about a third less often, and whoever wants many good ones in a row trades about 15% more and sells sooner. Both were counted with stronger leanings (`hold` 0.6, `bold` 0.8), and only the returns also with weaker ones.
- In 4 firms played for an hour each, 14 were reached and 4 races were lost, which made 7 to 15 pieces of news an hour.
- With `hold` at 0.6, people whom the player stood behind hardly sold anything any more, so it is 0.45. With `FOCUS_DREAM` at 2, great traders of a rich firm never went to the industry of their dreams. At 5 most do, and the player can ask for the industry or stand behind them for the rest.
- To remove it, delete `lifeGoals.ts` in `types`, `data`, `engine`, `actions` and `save`, the files `lifeGoalKinds.ts`, `lifeGoalStage.ts`, `lifeGoalView.ts` and `LifeGoal.tsx`, the slice, the scenario and what the compiler then finds.
- Not built yet: goals for analysts and other jobs (one more word in `who` and one line in `getWho`), goals from what happened to somebody, such as a stock that burned them, a trader who wants to lead a team, friends, and trust in the player as a price for asking too much.

## Who helped whom

- Peter's rule: the player must see what just happened, why, and who caused it. Only real numbers count. Never make up an effect to have something to show.
- `decide` also works out what the person would have done with only their own skill and the same luck. `picked.help` says what the help did: `found`, `convinced` or `agreed`. It uses no extra random numbers, so it never changes the game.
- A `Contribution` is one person's part in something that somebody else did. The stage keeps it with what happened, such as `parts` of a trade, and `noteContribution` adds it to `state.influence`, one entry per pair and kind. So it never grows with time.
- An analyst's part in the money is the same share that `creditResult` gives them.
- Another way to help is an id in `ContributionKind`, an entry in `CONTRIBUTIONS` in `src/data/contributions.ts`, and a call where it happens. It can be deleted again: saves drop unknown kinds.
- The line on every tab shows what mattered most in the last `HAPPENING_DAYS`. Another part of the game joins with one entry in `HAPPENING_SOURCES`.
- To remove it, delete both engine files, the registry, `Contributions.tsx`, `JustHappened.tsx`, the slice and `parts`.
- Not built yet: people outside `state.staff` (`hydrateInfluence` and `getTeamwork` look names up there), the risk officer's stops, trades that an analyst talked someone out of (they leave no trade behind), and moments in the factory for the line on every tab.
- In a factory people work all the time instead of making single choices. So `getPersonWork` in `teamWorth.ts` compares the company with and without each person, by the normal rules, and the job card shows what changes. It counts only the traits that the player knows of, or it would give hidden sides away. A new effect is one entry in `WORK_EFFECTS`. Money alone would hide people such as the head of research, whose work pays off later.
