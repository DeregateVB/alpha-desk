# The trading desk

Traders and those who help them, the office and the rules of the house.

## Trading desk

- Peter's rule: the player never buys or sells. People do, and automation rules for now. The buttons in the market tab appear only in dev mode, and `buyAsset` and `sellAsset` stay, because people, rules and the balance tool use them.
- A new game starts without anybody. `FirstHire` offers people like the `INTERNS` until someone works for the firm. They cost nothing and wait forever, so no firm gets stuck. Recruits never have an archetype with `firstJob`. That text also tells a newcomer how the type plays. Each type with a `firstJob` (only `intern`) brings `FIRST_CHOICES_PER_TYPE` people to the desk. If `INTERNS` has more models of a type, the seed picks, and whoever is left out looks for a job like anybody else. Everyone starts as a plain intern, and other ways to trade come by promotion (`docs/people.md`).
- `findLeftovers` lets traders of the firm sell shares that nobody looks after, such as those from an older save. An active rule keeps what it trades.
- The `interns` scenario checks that a firm can grow from each of them.
- `runDesk` lets a trader pick the one thing that looks best, study it (`DeskLook` in `looks.ts`), and only then decide with fresh numbers whether they really do it. Traders buy with the account's cash.
- Peter's rule: about a trade a minute, held for minutes. A look takes `LOOK_DAYS`, by `LOOK_PATIENCE`, and less before a purchase while much of the budget is idle, so that a new firm gets going. The card says what they think about. An intern of the firm who has never held or closed anything studies their first purchase in `FIRST_BUY_SHARE` of that time (`looks.ts`), and nothing else is faster for it. Remove the constant and `isFirstBuy` to switch it off.
- What cannot wait goes past the look: news marked `isSudden` in `SIGNALS` that moves more than `SUDDEN_MOVE`, investors who leave, the risk officer and rules of the house.
- `startLook` is the only place that knows how long someone takes. `lookMult` makes a type or a perk faster or more patient.
- `nature` of an archetype is a perk that everyone of this type has (`getPerks`), so a new type is only data: modifiers, an ability and leanings. A type needs something that no other can do and a clear weakness, otherwise make it a trait. The day trader is the only fast one, by `lookMult`, `onTheWire` (small news at once) and a leaning against holding.
- The macro trader leans to `funds` and big companies, holds, and has a `part` for `marketDown` that halves the size of a trade and makes them sell sooner. The quant trader makes many quick trades, takes gains early, and `byModel` leaves out memories and the wish to win a loss back. The junior trader has no nature on purpose: everything else is measured against them.
- The dividend trader leans to `income` (`getIncomeLean` in `tastes.ts`: what a stock pays, up to `INCOME_FULL`), both when buying and when keeping, and follows such stocks sooner. The options trader has `tradesOptions`, see [options](options.md). The industry specialist is strong by `sectorFocusMult` and weak by `macroFocusMult`, so they earn their place only where they are at home. Numbers are measured in `trader-types`.
- Analysts have natures too, only from keys that their work reads: the strategist for the whole market, the quant researcher for deep help without news, the news hound for news and quick changes, the field researcher for hidden gems.
- The card of a trader says why they buy nothing now (`holdUp` in `views/desk.ts`: unpaid wages or waiting investors, a full budget, no free cash). It follows the checks of `desk/options.ts`, so change both together. It reads the state and saves nothing.
- Second thoughts (`secondThoughts.ts`): right after a trade, the opposite one looks worse to the trader, by up to `DOUBT_TO_SELL` or `DOUBT_TO_BUY` of the price. It fades within `SECOND_THOUGHT_DAYS`, and at once if something is new: a report, news or a move of `NEWS_MOVE`. `hold` and `riskControl` say how much somebody hesitates. It is only in what they believe, never in what is true, and never a ban. Not for investors who leave, leftovers, rules or the risk officer. Measured over 10 minutes: a day trader bought back within 30 seconds in 6 to 9% of their purchases instead of 16 to 28%, with the same number of trades and the same result. To remove it, delete the file, `desk.sold` and the calls in `options.ts` and `orders.ts`.
- After a no (`getDoubtToStudy`, feature `turnedDown`): a purchase that somebody studied and left stays in `desk.turnedDown` for `TURNED_DOWN_DAYS`. Until then a first impression of it has to promise up to `DOUBT_AFTER_NO` more before they study it again. It counts only for what they pick, never once they study, so a good trade is still judged as it is. News ends it as above. `hold` plays no part, because hasty people are the ones who came back all day. Sales are left out, so nobody hesitates to get out.
- The floor under it (`getRestless`): `desk.quiet` says since when somebody has looked in vain. From `QUIET_DAYS.from` to `full` they give up as much as `QUIET_EASE` of the hurdle and of their caution (`bold` below 0), times the part of their money that lies idle. What they would leave on any other day gets `QUIET_SIZE` of the usual money, and `bar` on the position keeps what they settled for, or they would sell it again at once. Any trade ends it. They still only buy what they expect a gain from, so it is a push and no promise of a trade.
- Whoever finds nothing looks again after `getLookAgainDays`: `LOOK_AGAIN_DAYS` times skill, `lookMult` and program, but never before `IMPRESSION_DAYS`, when they would only see the same again, and never later than before.
- Measured on 2026-12-31. Final looks of the day trader at something they had left less than a minute before, in Peter's four saves: 62, 35, 66 and 60% before, 17, 5, 18 and 10% now. The macro trader who bought nothing in 10 minutes made 2 small purchases. A firm after 15 hours (`--together turnedDown,clientSupport --at 15 --games 32`): worth +0.3% ± 0.8% and 0.0% ± 0.8%, so neither shows beyond chance. `trader-types` with 8 games before and after: no type moved by more than chance, and the day trader still is no better way.
- To remove the last three, delete the functions in `secondThoughts.ts` and `looks.ts`, `desk.turnedDown`, `desk.quiet`, `bar`, the calls in `desk.ts` and `options.ts`, the feature and the topic. Not built yet: a perk that forgets a no sooner, doubts about sales, and an order that the risk officer refused.
- Memories (`memories.ts`): a closed trade past `BIG_WIN` or `BIG_LOSS` stays in mind, up to `MEMORIES_KEPT` stocks each, half as strong after `MEMORY_HALF_DAYS`. It pulls through the leaning `memory`, and a part of it (`MEMORY_INDUSTRY`) goes to other stocks of the industry, because few people come back to exactly the same stock, so it never touches what a trade is worth, only what they would like. How much follows from the person (`MEMORY_HEART`, their `bold` and `comeback`) and falls with risk control (`MEMORY_CALM`). A memory is a feeling and not knowledge, so it makes nobody better on average. Measured (`memories` scenario, 4 games of 2 years): within 0.1% ± 0.6 a year at skill 20, 50 and 85, 13% of all purchases reminded them of a win, and 4 to 5% were decided by it. Losses hardly show in purchases, because people rarely want such a stock soon again anyway. `getMemoryLeans` is the only thing that decisions ask. To remove it, delete `memories.ts`, `Memories.tsx`, the slice, the leaning, `memory` on `TradeThought`, the scenario, the test and what the compiler then finds. Not built yet: memories of analysts, bosses or people, news that wakes an old memory, and shares that turned into another company by a merger.
- Whatever makes someone hold on or let go is a leaning on the options of `findSales`: `hold` for every trade, and `comeback` for one that has lost money, up to `COMEBACK_LOSS`. Perks bring them with `leanings`, `getNature` adds them up, and the story of a trade says when they decided it.
- Why a trader did nothing, left something out or bought less than they wished is noted as codes in `desk/passes.ts`, for `npm run balance -- --audit` only. What it found is in `ai-context/batch-a-findings.md`.
- The `trader-types` scenario checks that a day trader is another way and not a better one. `trader-nature` does it for the perks.
- These go together, because a trader who trades less has fewer chances: `MEAN_REVERSION_PER_YEAR` and `DESK_HORIZON_DAYS` (how long a chance lasts, which must be several looks), `EVENT_REACH_MOVE`, `POSITION_SHARE`, `ORDER_SLIP`, and `bookLimit`, which replaces speed with larger sums.
- Signals say what is true, `opinions.ts` what the trader makes of it, `ORDER_SOURCES` lists what a trader could do, `decide` picks, and `placeOrder` carries it out with `buyAsset` and `sellLot`.
- A trader only buys what is on their watchlist (`getWatchlist`, by `WATCHLIST_SIZE`). An industry fits, the whole market does not. Without it, every new stock would make strong traders richer. It changes bit by bit, and nothing about it is saved. `WATCH_BY_LEVEL` adds experience, and `breadthMult` is the key for a type, perk or item.
- Peter's rule: the player can see and understand why a trader made a trade, also a bad one. `getThought` notes a `TradeThought` at the moment of the decision: every signal, what was really likely, what the person believed and what they fell for. A position keeps it, and the sale takes it along as `opened`. `tradeStory.ts` only puts it into words, so nothing is made up afterwards.
- An open trade never tells what nobody can know: numbers of signals, false stories, what the trader overlooks and how far off they are. An `isSecret` signal is only told as what the trader believes, or nobody would understand a good one. All of it shows once the trade is over. Whatever nobody decided, such as a house rule, has no thought.
- Not built yet: trades that somebody stayed out of, and what a perk did for a choice (the same luck without the perk, next to `picked.help` in `decide`).
- Signals are forces seen from the other side. A force moves the price, and a signal says how far it still has to go. Traders ignore a force that has no signal.
- `state.desk.positions` only says who looks after which shares. The shares are normal holdings, so dividends and net worth need not know. When a trader leaves, they become the player's.
- A budget is any share of the free cash plus the trader's own positions. So traders share what is there, and none of them can use up the last dollar.
- Within it, a trader stops at the money they handle well (`getHandledMoney`): `bookLimit` of the job, `BOOK_BY_SKILL`, `BOOK_BY_LEVEL` and `bookLimitMult`. This keeps one good trader from making a new firm rich, and a weak one from ruining it. Levels count little on purpose, because the first ones come within minutes.
- With `mandate.stretch` they invest up to `STRETCH_MOST` times that (`getMostMoney`, with no end for a client's money, which is never much more than the best trader handles), and `strain` lowers all their skills by how much it is too much. It is never free money. The `money-handled` scenario checks all of this, and `rich-firm` what a million needs: experience, because six new traders leave about nine tenths of it idle.
- A clumsy order costs extra, by `execution` (`ORDER_SLIP`, paid in `paySlip`). Luck cannot hide it, so it is what makes low levels felt. To remove it, delete both.
- `TRADER_STYLES` puts the skill curves into words for the trader card. Keep them true when a curve changes.
- The skill curves and `DESK_...` constants were tuned together. `tests/desk.test.ts` checks that more skill makes clearly more money.

**Several thoughts at once** (`desk/sideLooks.ts`, feature `sideThoughts`). `getThoughtsAtOnce` multiplies `CHANNELS_BY_LEVEL`, `CHANNELS_BY_SKILL` and the person key `channelMult`, and `getSideThoughts` rounds down. So a beginner has one, a good trader from about level 50 on two, and a great veteran three. `THOUGHTS_AT_ONCE` and `MOST_THOUGHTS` are the caps. Each further thought is one more `DeskLook` in `desk.sideLooks`, takes as long as any other, and `runTrader` decides about it like about the first. So the budget, the reserve, the risk officer, doubts and house rules hold without code of their own. Only the first thought hears big news and raises cash for investors, nobody studies the same thing twice, and whoever has nothing in mind gets no second thought. All first thoughts of the desk come before the extra ones, and another trader starts with those each day, so nobody always gets what is left of `EXTRA_THOUGHTS_PER_DAY`. To remove it, delete the file, its lines in `runDesk` and `runTrader`, the constants, both curves, `channelMult` and `sideLooks` in `releasePositions`, the save and the rules of the robot.

Measured on 2026-12-31, one trader with $100,000 on the whole market, 10 games of 2 market years, with it and without: skill 75 at level 60 makes 14.8% (give or take 2.7%) a year instead of 12.0% (2.1%), and skill 95 at level 120 19.2% (1.9%) instead of 16.5% (2.9%). Skill 60 at level 30 plays exactly as before. A veteran studies 1.8 or 2.4 things at once and makes 2.7 or 3.1 trades a minute instead of 2.0. A real firm at 50 hours shows no clear difference within 3 minutes of play.

**A look outside the field** (`looksAway` in `watchlist.ts`, feature `spillover`). Whoever works on an industry or a stock and has searched in vain for `AWAY_DAYS` also follows a few other stocks: `AWAY_WATCH`, 2 for a beginner and 20 for a master. They judge them with `AWAY_SKILL` of their skill, put `AWAY_SIZE` of the usual money into them and have at most `getMostAway` of them, 1 to 3. The trade ends the quiet time, so they are back home after it. `isAway` on the position keeps `findReassigned` from selling it at once. Not for clients, who decide what is bought. To remove it, delete `getAwayList`, `looksAway`, `getMostAway`, `isAway`, the constants and curves, and the feature.

Measured on 2026-12-31 with traders on Communication, Utilities or Materials, 9 games of 2 market years, with it and without: skill 60 has nothing open on 3% of the days instead of 7%, and skill 25 on 5% instead of 7%. What they earn a year does not change by more than chance. Somebody of skill 90 finds enough at home and never needs it. It started only at `QUIET_DAYS.from` at first, and then it hardly ever came up.

**Dividends of a trader.** `processDividends` notes on each trade what it has brought (`income`) and adds it up in `record.dividends`. It is no part of `grossAlpha`: the account has the money already, and AFK mode pays dividends on its own, so it would count twice. A trade counts as a good one if the dividends made up for a small loss. Report cards add it on their own, see `docs/perks.md`. Desk leaders and the ranking of teams do not see it yet, so a dividend trader looks a little weaker there than they are.

### Next to its rivals

`peers.ts` ranks each stock within its industry and its tags, by public numbers: what it costs for what it earns (half), reserves and growth (30%), and its price lately (20%). `getPeerDoubt` adds up to 4% for or against it to what a trader believes. The real worth in the option stays, so it is an impression and no gift.

- Weak traders hardly compare. The better somebody with a field of their own is, the more they compare by tags and not by the whole industry. Whoever watches everything only knows the industry.
- Somebody whose nature is to win back losses (`comeback` above 0) does not listen to it for a stock that they lost money with.
- `getCrowdDoubt` grows from 8% of the tradable shares in the hands of the firm and its rivals to the limit of 25%. The names of both for tools are `peers` and `crowded` (`SkipCode`), and the story of a trade shows them.
- Not built: the health of the bosses in the comparison. Analysts already judge them (`inquiries.ts`).

### Neighbours first, and long lists

- Outside their field, people see companies that share a tag with it six times as easily, their own industry three times, and funds one and a half times (`AWAY_NEAR`). How many they follow stays the same. `getSpilloverScope` says which it was, and the card of the trader shows it.
- Nobody looks closely at more than about `CLOSE_LOOKS` (60) stocks on one day, times `breadthMult` and `channelMult`. A longer list takes turns, by the person, the stock and the day (`getTodaysList`). Whatever somebody studies stays in sight, and the size of a trade follows from the whole list.

## Depot

Peter's rule: one place shows which shares the firm owns and who holds them, like the depot of a broker. The player only looks there.

- `getLots` puts every share with whoever looks after it. The pages of the tab are the same lots, put together in another way by `GROUPINGS` in `views/depot.ts`.
- Another way to put them together is one entry in `GROUPINGS`, one in `pages` of the tab in `TABS`, and one line each in `BACK` and `pages` of `DepotTab.tsx`, which the compiler names. Another pot of money is one entry in `getDepotAccounts`.
- With extra teams the depot opens with `all-teams`, the firm and its teams added up (`getPots`). The fund is never in it, because investors own it. Curves of several accounts are added when they are shown and never saved, so a closed team leaves no gap in them.
- Other screens keep only one line and lead here. A new number about what the firm owns belongs here.
- `state.depot` holds the curves and nothing that the game needs, so the fingerprint leaves it out. Ranges are in `src/data/depot.ts`. The endless one drops every second point when it is full, so a save never grows.
- What was earned comes from the trades and not from `stats.realizedPnl`, which knows nothing of clumsy orders and critical trades. Only sales without a trader use it.
- To remove it, delete `depot.ts` in `types`, `data`, `engine`, `views` and `save`, the two components, the tab, the reveal, the slice, the stage, the feature, the card, the topic and the test.
- Not built yet: a curve for each trader or stock, and shares of companies that are not listed (they are under Hidden gems).

## Focus

- Peter's rule: people choose themselves whether they work on one stock, an industry or the whole market, and better people choose better. The player only says what they would like (`suggestFocus`), which is the leaning `asked`.
- `chooseFocus` lets each person look at it again after about `FOCUS_DAYS`. `JUDGES` says for each role what an assignment is worth. A role without an entry has no focus.
- `getIdeas` says what comes to mind: the market, every industry, and single stocks that their desk holds already or that the player asked for. With all stocks in the list, one of them always looked great by mistake, and a larger market made everyone choose worse.
- For a trader an assignment is worth a part of today's best chances (`FOCUS_TODAY`), because they pass, new ones that a wide field brings (`FOCUS_FRESH_CHANCES`), their skill there, the risk of having few shares, and what it costs to move. For an analyst it is what traders learn from them where nobody helps yet, and the chance to find hidden gems.
- `state.focus` holds the wish, the reason and the date. The assignment itself is on the person, so everything goes on without this file.
- Focus has its own random numbers. On loan, the client decides.
- `assignStaff` holds someone on one thing for good. Only tests and the balance tool use it.
- The `focus` scenario compares the choice with staying on one thing. Over 12 years, good traders and specialists choose about as well as the whole market. Weak and average ones stay about 3% a year behind it, because they notice fewer fields, fall for hype and leave an industry before they know it well.
- To remove it, delete `focus.ts`, its slice, stage, action and scenario, `asked`, and the box on the card.
- Character pulls at the choice of traders, see "Industry experts". Not built yet: the same for analysts, and somebody who divides the market between people.

## Knowledge of industries

- Someone who works in an industry gets to know it. `state.knowledge` keeps only the days, by person and industry, and everything else follows from them. It has no end (`KNOWLEDGE_DAYS` is half of it), and nobody forgets, so moving on is never a loss.
- It is what a narrow focus is for: the whole market has more chances, and an industry brings contacts and judgment that nobody else has. Watching everything teaches nothing, and leaves little time to use what someone knows (`KNOWLEDGE_USE`).
- `getFieldBonus` is the only place that says what it brings. Skill alone changed nothing measurable, because one industry has few good chances. Contacts do: now and then someone sells a trader what they want to buy, below the price, and further below it the better the trader is (`getContactGain`). The trader does not know before, or they would trade only for that.
- An analyst with knowledge helps more there, by `getResearchStrength`.
- `chooseFocus` thinks `FOCUS_FORESIGHT_DAYS` ahead, or nobody would ever start to learn a field.
- `alone` on an option of `decide` is what they can do without an analyst, so that knowledge never counts as somebody else's help.
- The `knowledge` scenario checks that an expert keeps up with the whole market, but does not run away from it.
- To remove it, delete `knowledge.ts`, `src/data/knowledge.ts`, the slice, the stage, the AFK step, the scenario, the topic, `contact` on `DeskTrade` and what the compiler then finds.
- Not built yet: recruits who bring knowledge along, teaching it to a student, hidden gems and early news that count it (`getScoutSkill`, `getNewsSkill`), news about a new rank (`KNOWLEDGE_RANKS`), and clients who ask for an expert.

## Industry experts

- Traders drift by their own choice towards an industry. By nature somebody goes deep or likes variety (`getDepth`), and has one industry that always interested them (`getFavourite`), which spreads people over the market instead of all going where most stocks are. Both follow from the id, so nothing is saved.
- `getHome` is how much at home they feel, and pulls as the leaning `calling`. A wish of the player or a dream turns it down (`CALLING_ASIDE`), or nobody could be nudged. Whoever goes deep also thinks years ahead (`getForesight`), because newcomers in a field are behind for a long time.
- An expert depends on how the industry is doing (`fieldClimate.ts`): the moves of its companies by all causes except the market, next to other industries. Money handled (`getExpertBook`) and calls from contacts follow it. More money in all times made experts better in every industry, also in the worst, so the usual effect is 0.
- What they give up is the rest of the market. While somebody is on loan, the client decides, so many traders of a firm with clients never settle.
- `industry-experts` compares generalists, newcomers and experts for all industries within one world. On 2026-12-26, 32 games of 4 years: experts against generalists -0.2% ± 0.8% a year, in the 3 best industries +2.8% ± 1.1%, in the 3 worst -2.6% ± 1.0%, and newcomers 2.3% ± 0.5% behind experts. So settling pays by where, and leaving a bad industry for the whole market is what a player can win.
- The stations from 50 hours on were grown without knowledge of industries, and most of their traders are on loan. Look only at the traders of the firm's own account there.
- Whole firms with and without the switch earn the same (5 hours: 8.4% ± 1.2% against 7.8% ± 1.8% a year in 32 games; 15 and 100 hours: only 4 games each) and do not crowd more into one stock. After about 1.5 hours of play 35% to 50% of a young firm's own traders are experts. Settling costs something at first: a trader with skill 99 made 46% instead of 57% in their first 4 years (17 minutes), about ± 10 points. Not tested: firms after 200 hours, and games of many hours.
- Memories pull at which stock somebody buys and never at the choice of a focus, so the two do not add up.
- To remove it, delete `experts.ts`, `fieldClimate.ts`, `calling`, the switch, the topic, the scenario and what the compiler then finds.
- Not built yet: analysts as experts, clients who ask for one, a title or a perk for a legend of an industry, and traders who avoid an industry because a colleague is there already.

## Desk leader

Splits the money between the traders of one account and teaches them. The first version only gave advice on focus and never paid for itself, so this one moves money.

- A leader has a few parts of attention (`LEADER_ATTENTION`, more with their level), and nobody gets more than `LEADER_MOST` of them. `backing.ts` says what a part does, and `backingStage.ts` who gets it. Only the best leader at work counts.
- Each part is weight in the split (`weigh`), a larger book (`LEADER_BOOK`) and lessons (`LEADER_XP`). In a small firm the split counts, because cash is short. In a rich one the book does, because money lies idle.
- Money grows with every part and lessons grow less with each. So backing a few earns more now, and sharing teaches more. No rule says this anywhere else.
- `weigh` works on what the player allows, so a trader with 0% gets nothing and one with 100% everything.
- `splitMoney` works out who ends up with how much. The worth of a part is the change of money × skill for the whole desk, so taking money away counts too. `getCandidates` offers that to `chooseWhom`.
- Every `DESK_LEADER_REVIEW_DAYS` a leader takes back what people have who are away, and thinks again about one part. `reviewMult` makes that faster, and attention that is refreshed more often is worth more (`LEADER_FRESH`). Without that, a firefighter was measured to bring nothing. A leader falls for traders whose open trades look good at the moment (`getLuck`), less with skill. Someone who is with a client or on another desk stays on the list until that look, also after a load, and `forgetHelp` clears whoever leaves for good.
- The type leans a little toward sharing by nature. Without that, everything went to the best two at any setting.
- The report counts `getLeadersShare` of each closed trade, compared with the same desk without a leader. It is below 0 for traders who have less because of the leader. The trader keeps the whole result, so the two overlap.
- Three branches, five perks, a blessing and three items make a leader a star maker, a team captain or a firefighter. The texts say what each does alone and hint at no combination.
- `fromTeam` in `ROLES` keeps the first leaders away until there is a team.
- The `desk-leader` scenario compares all of this with an empty seat and with one more trader. Use "Money at work × skill" there: the gain needs hundreds of games. Measured on 2026-12-25 against an empty seat, at skill 60 and level 20: a usual leader brings 7 to 19% more, about as much as one more trader in a rich firm and more than one in a small firm. A full star maker brings about 40%, a full firefighter 18 to 30% and also 15 to 20% more XP, and a full team captain about 30 to 40% more XP and only 8 to 11% more money.
- To remove it, delete the three `backing` files, `BackedBy` in `Attention.tsx`, the slice, the stage, the calls, the role with its people, tree, perks and items, the topics, the scenario and what the compiler then finds. Saved people of a role that is gone are dropped.
- Not built yet: several desks in one firm, and holding money back in a crash. That was measured with house rules and cost more than it saved.

## Time of analysts

An analyst used to help every trader fully, so one was enough for any firm. Now they have a few parts of time (`ADVICE_ATTENTION`), and give each to a trader or to digging.

- `advice.ts` says what a part does, and `adviceStage.ts` who gets it, through `chooseWhom`. The slice is `attention`: by analyst, with their parts and how long they have worked with each trader (`together`).
- Two parts help as much as an analyst always did before (`getPartsWorth` is 1). So a beginner with one trader is as good as earlier, and a large team needs more analysts or better ones. More parts add less and less.
- `createGain` works out what a part brings: the trader's money, their gap to top skill, what both cover, and only what no colleague already gives. That is why two analysts split up by themselves.
- `DIGGING` stands among the parts for news and hidden gems. `getDigging` multiplies the chance of early news and shortens the search. 1 is the usual third of the time. Its worth is a guess (`DIG_WORTH`), because nobody can know what they will find. The setting pulls it up to `DIG_PULL_END` of the time.
- `together` only ever grows, by the share of their time. So a bond lasts through breaks, and somebody with one partner has it sooner.
- They also help traders who work for a client (`getAdvisedTraders`, `getHelpDesk` in `accounts.ts`), who still sit in the office. Then more people share their time. Extra teams and the fund keep their own analysts. What analysts hear early and find out about bosses still stays with the account (`tips.ts`, `inquiries.ts`).
- An analyst who has not looked around yet helps everyone alike. So does one in an old save, for a day.
- An analyst's focus counts the best split of their time (`getBestSplit`), so a field with one trader who needs them can be enough.
- With the switch off everything is as before.
- The slice also holds the plans of risk officers. The next helper that picks people can use it and `reviewParts` too.
- To remove it, delete the three files, the slice, the stage, `getAdviceFactor`, `getDigging` and `getAdviceLessons` where they are called, `bondMult` and `digMult`, the topic and the scenario.
- The `analysts` scenario measures it. Use "What help adds to money × skill", because the gain needs hundreds of games. On 2026-12-25, at skill 60 and level 20: help adds about 50% for a single trader (35% before) and 13% for eight (33% before), and 21% with a second analyst. A full right hand adds 57% for one trader and 15% for eight. Whoever digs hears four times as many early stories, or ten times with a full branch, and helps eight traders by only 3%. What digging is worth in money is not measured yet: luck was larger than the difference. A second analyst brings a single trader nothing, because only the best one counts for each stock.
- Digging also finds out who runs a listed company well: `companies.md`, "What analysts find out about bosses". Not built yet: digging into its books.

## Whom the risk officer watches

Before, a fixed half of all orders was checked, so the officer cost great traders as much as it saved weak ones. Now they give parts of their attention (`WATCH_ATTENTION`) to traders, and trust the rest.

- `watching.ts` says what a part does (`getCheckedShare`), and `watchingStage.ts` who gets it. The plan is in the `attention` slice.
- A trader needs it by `getNeed`: how far they are below `WATCH_TRUST`, times their money. Above it, a second look costs more good trades than it stops bad ones, so its worth is below 0 and nobody picks it. Parts may stay free.
- The setting is one leaning, `strict`. It moves the skill that they trust (`WATCH_STRICT`), the bar for an order (`RISK_STRICT_BAR`) and which trades they close (`findStop`). Perks lean the same way.
- `crisisMult` counts only in a regime with the tone `down` (`getOfficerSkill`).
- Two abilities: `redStamp` forbids a refused purchase to all, and `fireAxe` closes up to `RISK_AXE_TRADES` trades at one look.
- The stops and the limit for one stock are for the whole account, whoever is watched.
- To remove it, delete the three files, the stage, `getCheckChance` and `getWatchLessons` where they are called, `watchMult` and `crisisMult`, the topic and the scenario.
- Measured (`npm run balance -- risk-attention --games 24`, 2 years, $300,000, officer of skill 60 at level 20, wages left out): four beginners earn $1,254 ±261 a year alone and $1,613 to $2,134 with an officer of any kind. A mixed team earns about the same with and without one ($10,789 ±1,299 against $10,899 ±1,163).
- The kinds of officer do not differ clearly in money, because a trader sends only about ten orders a year and luck is larger. They differ in what they stop, counted by the real worth of bad orders in a mixed team: the usual one stops about a third, a guard dog four fifths and a crisis pro two thirds. A strict one also stops good trades: what they refused or closed would have earned a little.
- Not built yet: limits that the player sets.

## Posts in the office

- A role with `isPost` in `ROLES` works on everything at once. It has no assignment, and only the best person at work counts (`findPostHolder`). Another post is a role with `isPost`, people in `officers.ts`, a tree, and a report in `staffReportView.ts`.
- The risk officer of an account looks at some of its orders before they go out (`checkOrder`), and refuses what they think is a loss after costs. It is what the job lives from: weak traders lose by trading far too often, and not by putting too much into one stock. With all orders checked, an officer would be a must. `RISK_JUDGMENT_SCALE` and `RISK_CAUTION` also go together with prices, as in "Market model".
- They also limit how much goes into one asset (`RISK_LIMIT`). Every `RISK_REVIEW_DAYS` they may also close one trade with `decide`, if it is bad enough to be worth the costs (`RISK_STOP_BAR`). More often would eat up the money in fees. Large and wild positions count as more dangerous (`RISK_CAUTION`). A bad officer panics after a fall. Nobody may buy the asset again for `RISK_STOP_DAYS`.
- `record` counts the stops that are over, and after how many the price was lower.
- The office manager picks the number of cleaners every `HOUSEKEEPING_REVIEW_DAYS`. Cleanliness changes burnout and morale through the modifier pipeline, as part of the office.
- `USUAL_CLEANLINESS` changes nothing. A team up to `SELF_CLEANING_TEAM` keeps it without cleaners, and a larger one gets dirtier.
- To remove one of them, delete its file, slice, role and people. For the risk officer, also the calls in `desk.ts`. For cleanliness, also the stage, the cost and the modifiers.
- The `risk-officer` and `office-manager` scenarios check this: the first helps weak traders and costs strong ones some of their return. `risk-seat` asks for the risk officer what `office-manager` asks for the other: whether they are worth a seat in a large office, but not in a small one.
- Not built yet: rules of the player for the risk officer (a `mandate`), and investors who like small losses (`MOOD_SOURCES`).

## Seating

What only an office manager can do (`seatPeople`). Everything is in `seating.ts`, `seatingStage.ts` and `office.seats`.

- Neighbours bring each other more the longer they sit together (`SEAT_CLOSE_DAYS`): an analyst helps the trader beside them more, and whoever has fewer levels in the same job learns faster. Another effect is a function in `seating.ts`, a part of `getMatch` and a line in `getSeating`.
- Every `SEAT_REVIEW_DAYS` the manager looks at one person and picks a neighbour with `decide`. One person at a time, because with all pairs in the list one of them always looks great by mistake. What two have got used to counts against moving them.
- Without an office manager the pairs end, or one could be hired for a minute. One at rest changes nothing.
- The `seating` scenario checks that a better manager finds better pairs. The money it brings is too small to tell from chance.
- To remove it, delete both files, the slice, the stage, the task, the feature, the topic, the scenario, the section in the Office tab, and the two factors in `desk.ts` and `staff.ts`.
- Not built yet: the player asking for a pair (a leaning in `decide`), neighbours who like or dislike each other, and pairs of other jobs (`getMatch`).

## Time of the office manager

Before, they only saw to the cleaners and the seats, which hardly paid for their seat. Now they also divide their time (`OFFICE_ATTENTION`) between people.

- Whoever gets some works better (`OFFICE_OUTPUT`) or tires more slowly (`OFFICE_REST`), by the leaning `output` of the manager. All the way to output also makes people tired (`OFFICE_PUSH`). `getSupport` is the only place for it.
- The result is written on the person as `support`, once per market day, because `getOutput` only gets the person. Then everything sees it, from trades to stats. The stage also runs with the feature off, so that old support goes away.
- `getBreakRules` says how breaks work for everybody: `breakMult` for the recovery, and `wallPlanner`, with which nobody leaves while a colleague of the same job is away, up to `PLANNED_BREAK_END`.
- `getRent` changes the rent: `rentMult`, and `bunchOfKeys` for each empty seat (`KEYS_RENT`). It never goes below 0, so the office earns no money.
- To remove it, delete the three files, the stage, `support` on `StaffMember`, `rules` in `staff.ts`, `getRent` in `upkeep.ts`, the three modifiers, the topic and the scenario.
- Measured (`npm run balance -- office-time`, 1 year, skill 60, level 20, six traders in the largest office). Work done by the traders, next to what fresh and happy ones would do: 86.2% without anybody, 90.4% as usual, 88.8% for "rest", 91.4% for "output", 95.1% for a conductor and 92.9% for a host, whose people are also the happiest (morale 89% instead of 80%). A penny-pincher halves the costs of a half-empty office ($207 instead of $435 a minute). In money, luck is larger than the differences in work. "Rest" alone is the weaker end of the slider for trading.
- Not built yet: the player asking for one person, and a manager who sees who will be tired next.

## Time of the systems engineer

One post for the trading firm. Their time (`ENGINEER_ATTENTION`) goes to traders, to the machines or to single rules, by `reviewParts` in `engineerStage.ts`. They never trade, so nothing earns money without the traders.

- **Programs for traders** (`programs.ts`) are what the seat is for. `engineering.programs` says how much of a trader's work a program knows. It makes the trader handle more money (`book`) and study a trade in less time (`look`). Only `getTraderBudget`, `getDeskCapacity`, `getOtherBooks` and `startLook` ask for it.
- Why these two: 12 games of 4 market years with the same four traders on 2026-12-25 brought $12,200 a year as usual, $17,200 with 35% more money handled, $15,300 with half the time per trade, and $12,300 with clumsy orders at 30% of their cost. So the first version, which only had cheap orders and rules, could not pay for a seat, whatever its numbers.
- The slider (`bold`) chooses: careful ones go for `book`, bold ones for `look`. A trader without money for the extra room uses the time that it saves to study faster (`getStudyTime`), so a program also helps in a small firm. Speed is still worth more there, and room in a rich one.
- With a client only `look` counts, so people are never slower there than at home. `book` stays at home, because `OTHERS_BOOK_BY_LEVEL` already says how much of a client's money somebody handles, and clients come by that number. The engineer keeps their program up to date meanwhile.
- Skill counts by its square root (`getEffectsOf`), so that a beginner in a firm on its way up is worth something.
- Programs take `PROGRAM_DAYS` to know a trader. A new mood of the market makes them forget (`PROGRAM_MOOD`), which is where `testMult` and the blueprint count.
- **Machines** lower fees, slippage and `clumsyMult` for everyone. **Rules**: a program that knows its rule holds back an order that looks like a mistake (`ruleCare.ts`), and the engineer tries out other numbers for real, by `compareTries`. The player's number is the middle, and a rule can be locked (`isFixed`).
- Only bold ones have breakdowns (`getOutageChance`). Then nothing works for a while, and programs forget part of it.
- The report counts the extra money by `getProgramShare`. What speed brought is an estimate (`SPEED_GAIN`), and the wiki says so.
- Measured on 2026-12-25 (`systems-engineer`, 4 market years, four traders). Gain per year:
  - $400,000, engineer of skill 60 at level 20, programs already written, 14 games: $13,500 without, $17,100 with one (+27%), $20,500 with an architect (+52%), $18,500 with a daredevil (+37%).
  - The same with $60,000: $5,900 without, $6,700 with one or with an architect (+14%), $8,200 with a daredevil (+39%). So each of the two is best in another firm.
  - $120,000, traders of level 18, a new engineer of skill 50 who starts from nothing, 40 games: $7,500 without, $8,400 with one (+12%).
  - $30,000, traders of level 8, a new engineer of skill 35, 40 games: no difference to see. Their report says about $140 a year, more than twice their wage, but the seat is better used for something else.
- What a part of their time seems worth (`PROGRAM_WORTH`, `RULE_WORTH`) matters more than any other number here: with 0.02 for rules, engineers left the traders alone as soon as these had trades.
- The tinkerer is the weak build: about as good as no perks at all (9 games with earlier numbers). Those games are too short to see how much sooner their programs learn after a new mood.
- To remove it, delete the files (`engineering.ts`, `programs.ts`, `ruleCare.ts`, `engineerStage.ts`, `engineerView.ts`, `RuleCare.tsx`), the slice, the stage, the role with its data, the calls above, `clumsyMult`, `isFixed`, the topics and the scenario. To remove only programs for traders, delete `programs.ts`, `engineering.programs` and its calls.
- Not built yet: the player asking for one trader, programs for analysts, and machines that trade alone (map 1.10.2).

## Office and equipment

- `OFFICE_TIERS` is the road of six offices. `OFFICE_CHOICES` stand beside it: `besideId` names the neighbour, whose step they share. `getOfficeMoves` lists where the firm can go now: one step up, one down, or to another office of the same step. `moveOffice` carries it out, and `upgradeOffice` and `downgradeOffice` follow the road with it.
- Up costs the full price, because nothing comes back for the old office. A move to the side costs the price less `OFFICE_REFUND_SHARE` of the old one, so changing your mind costs half. Down returns that share. Too many people block a move to fewer seats, or a full team could work without rent. Gear without a slot goes to storage.
- The Midtown Exchange Floor is a bridge: it stands beside the trading floor for $5M, costs $35M and leads on to the tower. So there is something to save for in the longest gap.
- Whatever asks how large the firm is uses `getOfficeStep`, and never the id of an office. Otherwise an office beside the road would lock extra teams or a stage of the firm.
- To remove them, delete `OFFICE_CHOICES` and the feature `officeChoices`. A save from one of them starts in the first office, so send it to the neighbour in `save/office.ts`.
- `state.office` holds the tier, the owned items with their levels, and the installed ids. Slot usage is derived by `getSlotUsage` and never saved.
- `buyEquipment` buys an item, or the next level of an owned one. Each level in the data states its full effect, not the change from the level before.
- After its common levels an item goes one of several ways (`kinds`), and only one at a time. A direction goes on with the levels, so `getGearLevels` lists all of them and nothing else has to know about directions. `leaveEquipmentKind` gives it up for `EQUIPMENT_RESALE_SHARE` of its price, so changing your mind costs something but is never wrong for good.
- Each direction gives something up, so the best one depends on the people: learning for a young team, more money (`bookLimitMult`) for a grown one, and rest for whoever carries much. Money is by far the strongest bonus, so it comes in small steps and always with stress or less to learn. Never give it to something without a price.
- There are 28 items: six in `equipment.ts`, and 22 in `src/data/gear/`, one file for each theme. No office has room for all, so what stands in it is a choice. `clumsyMult` has its first gear with them.
- `npm run balance -- --journey gear --hours 5` plays every item alone with three teams, and then fills 10 slots with the best and the worst, without a market, in about a minute. Gear for slippage, fees and rules shows only its upkeep there. Measured on 2026-12-31 against no gear at all: the best 10 slots bring 82% more for a team of level 7, 38% for level 26 and 49% for level 70, and it is other gear each time. No new item is better alone than the best of the first six.
- `npm run balance -- gear-kinds` fills 12 slots on the real market, 4 to 12 games of 3 market years with four traders of level 70, without wages. Measured on 2026-12-31: $168,000 a year (±$78,000) with common levels, $195,000 (±$27,000) with gear for money and $208,000 (±$25,000) with gear for learning. That is within chance, so it shows no runaway, and it does not show which of the two is better for masters.
- A first level costs $12,500 to $30,000, and a direction with all its levels $180,000 to $570,000. Ten slots in full cost about $3M, so they compete with the trading floor.
- To remove directions, delete `kinds` in the data, `leaveEquipmentKind`, `Directions` in the card, the feature, the topic and `gearJourney.ts`. Saves then fall back to the common levels by themselves. `bookLimitMult` can stay.
- Not built yet: a second fork for the prices of `large` and `giant` (more entries behind the levels of a kind), directions that need each other (sets, map 1.8.8), effects for clients, and gear that only counts in a crash or a drawdown (see "Not wired" in [effects](EFFECT_REGISTRY.md)).
- `gearShopping.ts` buys gear by itself, because the first levels were only clicks. The player sets the part of the free cash for one purchase and what comes first (`GEAR_WISHES`), and `decide` picks by gain per dollar with the skill of the office manager. A firm without one picks with `GEAR_SHOP_SKILL`. It never picks a direction, or the only real choice about gear would be gone. It is off until the player turns it on, so it never takes money that somebody saves without a list. To remove it, delete both files of that name, `GearShopping.tsx`, `shopping` in the office slice, the action, the stage and the topic. Measured on 2026-12-25 with 300 first purchases: the item with the most for its price came first in 24% of cases without an office manager, 28% with a weak one and 72% with the best. What it changes in money is not measured. Not built yet: a purchase that waits for a better one, and gear that is swapped when every slot is taken.
- Gear in storage gives no bonus, costs no upkeep and takes no slot.
- `getUpkeepBreakdown` is the only place that adds up running costs. The HUD's overhead coverage uses it too.

## Large buildings and rooms

The Finance Tower ($125M) and the Global Headquarters ($12.5B) follow the trading floor. Peter's rule: prices may jump a hundred times, because it is an idle game. Trading stays the core, so no building or room earns money by itself.

- `plan` in `OFFICE_TIERS` gives a building rooms: places in rows, what stands there at first, and the price of another room. The default is decent and never the best.
- The player sets the plan (`buildRoom`, `swapRooms`), and people pick a desk by themselves. Every `ROOM_REVIEW_DAYS` one of them compares the free desks with `decide`. Skill only makes the right one more likely. The player never seats anybody.
- What counts is the own room, the rooms that share a wall, and noise. `getPlaceEffect` is the only place for it. The result is written on the person as `room` once a day, like `support`, so trades, burnout, XP and stats all see it. What an analyst brings a trader next door depends on both, so `getRoomTips` works that out live.
- `getNeedForQuiet` makes the plans differ: a day trader does not mind noise, and a quant or an analyst does.
- There are fewer desks in some plans than seats. Whoever has none works as usual, without a bonus.
- Plans are kept per building, so moving down and up again loses nothing. Swapping is free but people settle in again (`ROOM_SETTLE_DAYS`), so trying things out is cheap and doing it all the time is not.
- Measured on 2026-12-25 without a market, by the pattern of `gearJourney.ts`, in the tower against no rooms: as built 12 to 29% more, a random plan about 14 to 24%, the worst about 0%, the best 35 to 51%. Each of four teams (fast masters, quants, a mixed team, beginners) had another best plan, and every room was in one of them. The best plans came from a search and may not be the very best.
- `npm run balance -- market-share` asks whether masters in these buildings could buy the whole market. It found that `mandate.stretch` had no limit: with $1T they held all shares of some companies and 12% of the market. That is why `STRETCH_MOST` exists. One game of 40 market years (2.8 hours of play) then showed that a $1T firm with a fund still bought up all of one company, without stretching, because the smallest ones cost less than what its people handle. So traders and rules stop at `MOST_OF_FLOAT` of a company (`getSharesWithinReach`). The most of the whole market in that game was 0.04%. The same game played again stayed at 25% of one company.
- From the rough journey without a market, with somebody who buys larger offices only from half of their cash: the tower after 100 to 200 hours, and less than half of the headquarters' price after 500. Rooms, clients and the fund are not in it.
- To remove rooms, delete `rooms.ts`, `roomStage.ts`, their action, save and view files, `RoomsPage.tsx`, `room` on `StaffMember` (5 readers), the slice, the feature, the switch kind, the tab page, the topic and `plan` in the data. The buildings stay.
- Not built yet: levels of a room, rooms that only the headquarters can have, trading floors with a style, what office managers do for a plan, pairs of `seating.ts` that care about rooms, and people who like or avoid each other (`getPlaceWorth`).

## Pictures from above

The firm buys pictures that count customers (`shops`) or lorries (`harbours`), and says which industry they look at. Peter's rule: the player buys the possibility, people decide what to make of it, and it never earns money by itself.

- A source is a normal signal for traders (`PICTURES` in `signals.ts`). So reading, misreading, lessons from mistakes, the story of a trade and the choice of a focus all work without knowing that pictures exist. Without pictures it is 0, and the game plays exactly as before.
- What it shows is true and was hidden before: `getCrowd`, customers today next to what the company sells. `getPictureMove` runs the company ahead with `growCompany`, one report more per level, and only counts what comes after the next report, because the signal `reports` has the rest.
- `EYE_TRUTH`: in 2 markets of 3 years this forecast went the right way but almost twice as far as prices then did, because rivals and events change meanwhile. Together with it, what traders can know follows later prices at 0.8 instead of 0.67 (correlation).
- The trap is `glanceAtPictures`: everybody will be served, it goes on like this, and nobody expects it yet. A beginner stops there. With a milder first glance beginners gained as much as masters.
- `EYE_SETTLE_DAYS` keeps the player from chasing the news with it. Upkeep is paid per industry, so looking nowhere is free.
- `noteEyes` splits the profit of a closed trade by what spoke for buying it. It is what the page shows, and changes nothing.
- People go where there is something to see: `getPictured` puts such stocks on a watchlist more often (`PICTURE_WATCH`) and makes a field a little more attractive as a focus (`PICTURE_CHANCES`).
- Measured on 2026-12-25 with `npm run balance -- pictures`, before people followed pictured stocks more: 6 traders on one industry, free pictures, 8 games of 2 years. Skill 40 and 95 gained 1 to 3 points of return a year with both sources, skill 10 lost about half a point with shops and gained up to 2 with harbours. Only skill 95 with harbours is certain, all others are within what chance may do.
- A young firm with $50,000 and two traders of level 12 who pick their own work, 8 games of 17 minutes each: at skill 55, trades credited $1,700 to $2,400 to the pictures, which cost $500 meanwhile. So the first level pays for itself in about an hour and a half. At skill 35 it brought $0 to $600 and does not pay yet. That is the credited part of profits. The return of the whole firm differed too little to tell from chance.
- Both levels are for the first 45 hours, by Peter's wish. The best level does not clearly beat the first for one industry, so its worth is the second industry. Not measured: the second level in a whole game. A larger one for rich firms is one more entry in `EYE_LEVELS`.
- To remove it, delete the files with `eye` in their name in the engine, its actions, views, save and types, `src/data/eyes.ts`, `EyesPage.tsx`, `PICTURES`, the slice, the stage, `pictures` in `upkeep.ts`, the goal, the feature, the tab page, the topic, the scenario and what the compiler then finds.
- Not built yet: heat above factories (strain, which `growCompany` knows), fields before the harvest (prices of raw goods), rivals who buy the same pictures so that they wear off, analysts who read them for others, and a card on the overview.

## Automation

- Rules are checked every `AUTOMATION_CHECK_INTERVAL_TICKS`, divided by `automationTickSpeedMult`. Cooldowns count normal ticks.
- `planRule` decides without acting. The engine and the status badges both use it, so they cannot disagree.
- A rule is a rule of the house. Its `target` is everything, an industry, one asset or the trades of one trader (`RuleTarget`). Another kind of target is one more scope there, in `isInTarget`, `isValidTarget` and `getTargetOptions`.
- `getLots` lists what a rule could sell: shares that nobody looks after, and each trade of a trader on its own. A rule sells all that meet the condition at once, but buys only one thing per check.
- A trade of a trader is closed by `closeByRule`, so it counts in their record and their log like any other. Free shares go through `buyAsset` and `sellAsset`. Each asset is traded by at most one rule per check.
- After a rule that sells in fear (`KEEPS_OUT`), nobody buys the asset again for `RISK_STOP_DAYS`, by `forbid` of the risk office. Otherwise a trader would buy it back the next day.
- A rule never tells a trader what to buy, because people decide that themselves. A trader who left is no error: the rule then has nothing to do.
- What rules buy needs no people. So `houseMoney.ts` limits it to what the traders of the account handle (`getHouseLimit`), and dividends of those shares come as cash once it is full. Without it, a rule that buys an index fund grew by its dividends alone (about 2% in 4.2 minutes, so nearly ten times in a day of 8 hours), and nobody needed traders. Measured before: $100,000 in the index fund became $113,000 to $162,000 in 90 minutes. To remove it, delete the file, `HOUSE_LEAST_MONEY` and its calls.
- `ruleResults.ts` judges every order `RULE_JUDGE_DAYS` later against not placing it, dividends included. That is what the shares did, not what the firm gained, because traders make up for part of it with other trades. So the screen never shows an amount or a percentage of it: 24 twin games of 4 market years on 2026-12-25, each with and without a rule that takes profit at 8% or 15%, really lost $2,200 on average, and this method says about $3,800. Two ways to work it out were tried and both exaggerate, so do not bring amounts back without many more games.
- The screen compares settings by what their orders did in the same time (`effect` by `ticks`), as a share of the account (`compareTries`). Do not compare by order: a rule that takes profit at 8% loses 6.7% per order and one at 40% loses 5.1%, which nobody can tell apart, but the first trades 14 times as often (`rule-tuning` scenario, 120 games). Checked on 2026-12-25 with 12 more games of 6 market years (25 minutes), one trader of skill 60 and $50,000, for taking profit at 8%, 20% and 40%: on average they ended with $61,800, $65,200 and $64,100. The comparison called 8% worse than 20% in 7 games and worse than 40% in 10, never better, and in all others it said that there is no clear difference yet. Not checked: rules that buy, and settings tried one after the other in different moods of the market.
- Results belong to the settings that placed the order (`RuleTry`), found by comparing them. So no action has to tell the results that something changed, and going back to old settings goes on with their results.
- To remove the results, delete that file, its stage, slice (`automation.results`), leaving step in `stockMarket.ts`, `hydrateResults`, `watchOrder` and `forgetResults`, `RuleResult.tsx`, the feature, the topic and `result` in the log.
- The `house-rules` scenario checks that the ready-made rules do not ruin anyone.
- A systems engineer changes numbers by their results, see "Time of the systems engineer".
- Not built yet: a comparison within the same mood of the market, and rules for the hedge fund in the UI (the engine has `accountId`), and traders who dislike a strict house (a `TRUST_SOURCES` entry once they have a `Mind`).
- Thresholds and sizes are stored in the unit the player sees: whole percents, dollars, days or shares.
- A regime rule acts once per regime (`lastRegimeTick`). Once the next shift is in sight, the current regime no longer counts.
- `sweepableDividends` of an account collects dividends paid as cash, only while a sweep rule is on.

### Staff who run rules

A systems engineer picks house rules, judges them and drops what does harm (`ruleStewardStage.ts`). `RULE_PLAYS` lists what they know, each made of templates.

- **Tier** (`STEWARD_TIERS`, by skill and level) says which plays they know, how often they look and how many they run: taking gains and cutting losses, then the hedge and a limit for the trader who loses most often, then the oil hedge. This is a hard step on purpose, as Peter's Batch O spec asks.
- **Quality** within a tier is no step. Every choice goes through `decide`, so a weak one picks what does not fit (taking gains while all is rising) and keeps what does harm. `careMult` counts as skill here, `testMult` makes them look and judge sooner, and boldness works as everywhere. So perks, items and skill lines of the job already matter.
- **Stakes and fit** (`ruleFit.ts`): for each play and each of its `numbers`, `getRuleFit` asks `planRule` which orders it would place now, and the signals of the traders what those shares will do. That share of the firm's money is the `value`, and what is at stake the `scale`, so a wrong guess costs more where more is at stake. `STEWARD_HUNCH` is what a good reason in general (`getCase`) counts next to it. Before, rules were picked by the mood of the market alone, and with 15% or 20% they almost never met a trade: trades last only minutes.
- **Oversight**: staff also look at the orders of their own rules before those go out (`checkRuleOrder`), a master at all of them, a beginner at one in ten (`STEWARD_PACE.sight`). `getRuleFit` knows that, so a master can use a rule that would be too blunt for a beginner. A rule of the player only has the program written for it, as before.
- **Judging** uses the real results of `ruleResults.ts`, including what a sold stock did later, over all numbers that were tried. They need enough orders and `watch` days first.
- **Guardrails**: one change at a look, looks are `every` days apart, a hedge gets at most `STEWARD_PACE.cash` percent of the free cash, by tier, a dropped play rests for `STEWARD_COOLING` times the watching time, at most `most` plays, and orders keep to the usual limits for rules.
- **The player wins**: a rule without `staffId` is never touched, and nobody adds the same one again. Changing, switching or locking a rule of staff makes it the player's and fixes its number (`isFixed`), so the tuning leaves it alone too. A rule that the player added keeps the old checkbox “May try other numbers”. Deleting it puts the play into `steward.vetoed`. The tuning of numbers counts as staff, by `byStaff`.
- The cash reserve is not a play, because `reserve.ts` already keeps rules away from it.

### Rules in extra teams

`teamRules.ts`. Each chief looks at the rules of the house now and then (`STEWARD_PACE`) and decides with `decide` which fit their team: what the rule would sell there now, what it did there so far, and the character and wish of the chief. `why` is what they say about it, on the page of the team.

- `canPassOn` says which rules may go to a team: only what sells from everybody's trades. Hedges are bought once, with the money of the firm, and a rule for one trader stays with them. `isMainOnly` (the box "Main team only") keeps a rule back. It is no change of the rule itself, so a rule of staff stays theirs.
- The state is `automation.teams[accountId]`. `toTeamRule` makes the rule as it runs there, with the id `rule-3@<account>`, so the log, the results and the cooldown belong to the team. Settings always follow the rule of the house: change a number once, and it counts everywhere.
- The engine runs team rules after those of the main team, with the account of the team. The chief is who checks the orders (`getOverseer` in `ruleCare.ts`).
- To remove it: delete the file, the stage, `automation.teams`, `isMainOnly`, the two boxes on the screens and the second loop in `runAutomation`.
- Not built yet: chiefs who make rules of their own, rules that buy for a team.

### Sets of rules

`RULE_PRESETS` in `data/automation.ts`: a name and the templates that it adds, switched off, all or none (`addRulePreset`). A set has no settings of its own, and nothing in a save knows it. The trigger `stale` counts the days of a trade that is still below its cost, `coverage` compares dividends with running costs (`coverage.ts`).

- To remove staff who run rules: delete the two engine files, `ruleFit.ts`, `rulePlays.ts`, `RuleSteward.tsx`, `steward` in the state, three fields on a rule and the feature.
- Not built yet: rules for extra teams passed on by desk leaders and chiefs, and a button that keeps a rule in the main team (Batch P).
