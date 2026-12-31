# The long path of the trading firm

Stages, clients and the hedge fund.

## The path of the trading firm

- `FIRM_STAGES` is the long path, and the player's own job changes with each stage. `followPath` moves the firm up once all goals of the next stage are true at the same time. It never falls back, so a bad time takes nothing away.
- A stage opens something new and never locks what was there before. The system that opens asks `hasStage`, so stages know no system.
- `GOALS` reads everything that a stage or milestone can ask for. A new system adds one entry.
- `FIRM_MILESTONES` count only the first time. Reputation is their sum and is never saved. It must stay hard to repeat, or the player would only do the same thing again and again.
- An older save starts at what it has reached, by `catchUp`, without news about it.
- To remove the path, delete `firmPath.ts`, `firmStages.ts`, the slice, the stage, the card, the two journal kinds, and `hasStage` where systems ask for it.
- Not built yet: branches in other regions, reputation that brings better recruits (`updateRecruits`), special desks, and goals that need a history, such as a downturn without a loss.

## Clients

They come from the second stage on. A `ClientJob` lends one trader to a client, whose money lies in an account of its own (`getClientAccountId`), so the desk trades for it like for every account.

- The trader works alone and with all of the money. Their trades for the firm wait, and `getPositions` only gives those of the account they work with now. The firm goes on paying them (`getEmployer`), and they keep their seat.
- The player chooses whom to send, and nothing else until the end. Otherwise a budget of 0 would be a safe way to get paid. For the same reason every client wants some gain.
- `TERMS` says what clients can ask for, and `CLIENT_TYPES` what each kind wants and pays. How much money a client brings follows from what the firm's best trader handles for others (`size` of the kind), then from reputation, up to `CLIENT_REPUTATION_MOST` times as much. Fame also lowers what they ask for, because a trader can only invest a part of it. Without both, clients of a firm after 100 hours brought twelve times what anybody handles and were hardly ever happy. So nobody hands a fortune to a firm of beginners, and clients still matter to a large firm.
- Peter's rule: losing less than the index fund is no win. Every kind wants a real gain. Whoever loses less than a falling market is thanked (`isThankful`): it counts for reputation and nobody waits longer, but nobody pays.
- On a job a trader also invests only what they handle, and the rest stays cash. Whoever has the ability `overreaches` invests all of it, with the strain that this brings.
- Analysts and the program of the engineer help them as at home (`getHelpDesk`, feature `clientSupport`), so a deadline is no harder than work for the firm. There is no speed rule for clients. Only knowledge and time cross over: money, results and what the engineer earns stay where they were. To remove it, let `getHelpDesk` return its account, and delete the feature and the topic.
- A disappointed client costs time: the next one takes `CLIENT_DISAPPOINTED_DAYS` longer.
- They have their own random numbers, and stand still in AFK mode.
- While a job runs, the Clients page explains the result with `getJobProgress`. It only reads.
- The `clients` scenario checks that clients are worth it with good traders and not with weak ones.
- To remove them, delete the three files, `src/data/clients.ts`, the slice, the stage, the two actions and `finishJob`, their part of the tab, and the client functions in `accounts.ts`.
- What a trader should make of the money is in `clientForecast.ts`, for the client manager and for the page.
- Not built yet: clients for a whole desk.

## Clients who come back

A client who was happy or thankful is kept in `clients.known`. Facts and what they learn after a job are in `regulars.ts`, coming back and going by themselves in `regularStage.ts`, words and numbers (natures, promises, ranks) in `src/data/regulars.ts`.

- **They have a mind.** After `CLIENT_PAUSE_DAYS` they compare what the firm made of their money (`memory`) with the index fund and a bank, by `decide`. Trust counts on top, so a friend forgives a bad result. A new place for money is one entry in `getPlacesForMoney`. After `CLIENT_AWAY_MOST` times elsewhere they are gone.
- **They grow.** `wealth` changes by what the firm really earned for them, and their family joins after good results. They bring a larger part of it the more they trust. It ends at what their trader handles, so no money grows without people. The page says how much more they would bring, which is the next goal.
- **Good results become normal** (`ask`), so they want more next time, and pay more for it. A bad result brings that down again. So nobody becomes impossible to please.
- **The choice** is the promise (`CLIENT_PROMISES`) for each pair of client and trader, whom to keep in a circle that has few places (`getCircleRoom`), and which traders go at all. The page shows a range for each trader, so the player can weigh it. The routine runs alone: `plan` sends the same trader with the same promise. It is on from the start.
- No answer is safe: a client who waited in vain asks again later and trusts the firm as before. Chairs for new clients are never taken by those who come back (`getStrangers`).
- What a client is like follows from the seed and their number, and is never saved.
- With a client manager there is more room, most of all with small clients, who also pay a larger share (`CLIENT_SMALL_PAY`). That is what "many small ones" was missing. The guest book brings a happy client back at once. The manager picks a promise too, and leaves clients with a plan to their trader.
- To remove it, delete the four files, `actions/regulars.ts`, `KnownClientCard.tsx`, the stage, the feature, both topics, the goal `clientFriends` with its milestones, two journal kinds, and what the compiler then finds. `thankManager` still has the guest book for that case.
- Measured in two ways on 2026-12-25. **Only the clients**, with results drawn from the forecast, 4 firms for 4 hours each. Paid per hour after 15, 50 and 100 hours: $29,000, $570,000 and $2.1 million before clients came back, $48,000, $1.0 and $4.2 million for a player who always sends the best trader, and $62,000, $1.8 and $5.7 million for one who picks trader and promise well. Afterwards the extra pay of regulars was cut (`REGULAR_PAY`, `HARD_WISH_PAY`), so real numbers are somewhat lower. A firm has about five who come back and one or two friends, and loses one or two clients per hour. A manager who wants many small ones earned $70,000, $1.1 and $4.4 million, one with no taste $82,000, $1.3 and $4.8 million, which is within chance.
- **On the real market** (`npm run balance -- regulars --games 3 --years 4`), too few games to be sure: after 15 hours, 24% of clients are happy with the best trader each time and 60% with well-picked ones, and the firm gains $10,600 a year instead of $6,100. After 50 hours the firm gains $840,000 a year without clients and $1.2 to $1.3 million with them. Open: many hours of friendship on the real market.
- Not built yet: clients who tell each other about the firm, a client who follows a trader who leaves, one who wants more than one trader, clients as the first investors of the hedge fund (`getFundOffer` could read `known`), and rivals who court them (one more entry in `getPlacesForMoney`).

## Client manager

A post (`clientManager`) for firms with a few people. They find clients, bargain, look after clients and send traders. All values are in `clientTime.ts`, all choices in `clientTimeStage.ts`.

- Peter's rule: the player limits whom they may choose from. It is one tick per trader, `serves` on the mandate, set by `setServes` on the Clients page. Without a tick nobody goes, so the player still does it by hand. A tick set during a job also counts afterwards.
- `getMatch` compares what a client should pay with what the trader would make at their own desk. `CLIENT_GAIN` is what to expect from a skill. It is about what they make once a game has settled. The first two years bring twice as much, and a curve measured there made managers promise far too much. It is only for this choice. So a firm with enough money for beginners gets no clients from its manager, because its traders earn more at home. Experienced traders handle far more for clients (`OTHERS_BOOK_BY_LEVEL`), and then it pays.
- Their opinion of a client comes from the seed and the client's id. Otherwise a weak one would roll the dice every look until a bad idea wins.
- `makeRoom` turns away the least promising client when the waiting room is full. Clients wait long, so three hopeless ones once kept everybody else out for years.
- Time is divided (`CLIENT_ATTENTION`) between `MEETING` and each running job, by its account id. Meeting makes clients come sooner (`getClientSearch`, the only place that says how clients find the firm). Time for a client raises `patience` on the job, slowly, and `softenTerms` makes them ask for less.
- `deal` is fixed when a job starts, also if the player sends somebody. What is on the job stays there when the manager leaves, but `patience` then fades.
- The leaning is `bigClients`: more money (`CLIENT_SIZE_PULL`), and rarer (`CLIENT_RARITY`). Large clients want a smaller gain (`ask`), because nobody can invest so much at once. Without that, hardly any was happy.
- Abilities: `businessCards` (the next client comes at once) and `guestBook` (the same one comes back with more money), both in `thankManager`. The moment `rightTone` adds to the pay.
- Report card: `noteResult` counts the pay less the trader's wage if they picked the trader, and only what bargaining added if the player did.
- To remove it, delete the three files and `ClientSenders.tsx`, the stage, `serves`, the four fields on `ClientJob`, `setServes` and `noteClient`, the three modifiers, the job in the lists of `docs/how-to-add.md`, the topics and the scenario.
- Measured (`npm run balance -- client-manager`, 10 games, 4 years, skill 60, level 20, four traders of level 30 with a tick, $100,000). Paid by clients: $14,300 as usual, $5,900 with a weak manager, $15,200 for many small, $28,400 for few big, $26,700 for a networker, $26,700 for a whale hunter, $27,900 for a matchmaker, and $18,600 when a simple player sends somebody at once. There are only one or two clients in that time, so each number may be off by half. These numbers are from before clients came back, see above.
- Not built yet: investors for the hedge fund, limits by kind of client, and one client for a whole desk.

## Dealmaker

A post (`dealmaker`) for firms with a few people. They buy below the usual price, keep it for a promised time and sell it at the usual price. Facts and numbers are in `deals.ts`, who sells and why in `sellers.ts`, all choices in `dealStage.ts`, buying and selling in `dealOrders.ts`.

- There are two kinds of deals. A `block` is many shares of a stock, bought outside the market, so the price does not move and there is no fee. An `early` deal is a stake (`stakes.ts`) in a company that is good enough for the stock market and not on it. It turns into shares once the company is listed (`isListed`).
- Every seller in `SELLERS` has a cause that is true at that moment: too many shares, a fall of the price, or losses of the company. A larger discount comes with a real danger, because the same outlook that traders use (`getOutlooks`) says what the price will do until the promise ends. The visible discount is the temptation, so a weak dealmaker only sees how cheap it is.
- Nobody may sell a promised block: `isPromised` is asked by the risk officer and the house rules. The shares are a normal position of the desk with the dealmaker as its trader. So a takeover, a bankruptcy and the trade log work by themselves, and `followDeals` only looks at what is left.
- Their purse (`getPurse`) is `dealShare` of the firm's money, set on the Deals page, and never more than they handle (`getHandledMoney`). `getInvestable` takes what is free of it out of the money for everybody else. Without that, traders invest all cash and no deal ever finds any. The price is that this money sometimes waits.
- Time is divided (`DEAL_ATTENTION`) between the two searches and each talk. Time for a talk raises `haggled` slowly and keeps other buyers away.
- `bringPublic` lists companies in which the firm has a part, with the normal `goPublic` and rules. There may be `EARLY_ROOM` more stocks than at the start of a game. It never looks at who owns a company beyond what everybody can see.
- The leaning is `bold`, which exists for everybody, so a bold character also makes wilder deals.
- Abilities: `chessClock`, `invitation` and `luckyCoin`. The moment `lastWord` takes a little more off the price.
- To remove it, delete the five files and `DealsPage.tsx`, the slice, the stage, the page, `dealShare`, `setDealShare`, `purse` and `forDeals` in `reserve.ts`, the calls of `isPromised`, the three modifiers, the job in the lists of `docs/how-to-add.md`, the topics and the scenario.
- Measured (`npm run balance -- dealmaker`, 5 games, 4 years, skill 60, level 20, four traders, $400,000). Earned with deals: $22,500 as usual, $1,500 for a weak one, $17,800 safe, $25,000 wild, $29,100 bargain hunter, $24,800 door opener, $42,100 gambler. The firm gains $19,100 a year instead of $15,500, and $26,100 with a gambler. With $90,000 the usual one still brings $9,700. Each number may be off by a quarter. Open: a door opener is hardly better than no build in a firm like this.
- Not built yet: deals so large that the player has to say yes, whole companies for a takeover, and a dealmaker for the hedge fund.

## Hedge fund

- The money belongs to investors and lies in the account `FUND_ID`. `state.fund` only holds the terms: units, fees owed and reports. A save that has the account but no slice starts a new record.
- Investors own units. `getUnitPrice` is the fund's worth per unit, so its return does not change when money joins or leaves.
- The fund's traders are normal staff with `accountId: FUND_ID`, and the desk trades for them as for the firm. The player never buys or sells here. `moveStaff` lets people change sides, and their shares stay behind. The fund sells what nobody looks after.
- The fund pays its people's wages. They sit in the same office (`OFFICE_ACCOUNTS`).
- Once per `FUND_QUARTER_DAYS` the firm charges every entry of `FUND_FEES`, investors get a `FundReport`, and `getFlowShare` says how much money joins or leaves. It adds up `MOOD_SOURCES`, which read the reports alone. A new fee or a new reason to join is one entry.
- One person can handle only so much money. For investors and clients it grows with the level (`OTHERS_BOOK_BY_LEVEL`): a beginner handles no more than for the firm, and someone at level 50 six times as much. It was twenty times for everyone once, so an intern looked after half a million after 20 minutes. Without that, a person in the fund would bring the firm far less than at its own desk.
- Investors never bring more than the traders can handle (`getDeskCapacity`), so the team limits how large the fund gets. The first money follows the same rule (`getFundOffer`). It was as much as the firm is worth, and a large firm would have earned fees for money that nobody can invest.
- `getOwed` is what must be paid out. While it is more than the cash, traders of that account sell and pick what goes themselves, even at rest.
- A good person in the fund is missing in the firm. The `hedge-fund` scenario checks that a fund pays off for a firm that gives it some of its people, and that nobody gets paid for an empty one for long.
- Not built yet: several funds (make the slice a record by account id), fund types with their own fees and investors (a registry that `createFund` reads), and single large investors.

## Extra teams

Trading teams that a chief runs alone. The player picks the chief, the money and one wish, and watches the rest. Peter's rules: no advantage for the main team, the same rules for all, one stock market. A team with a great chief may beat a neglected main team, and anybody can become a star anywhere.

- A team is an account of its own (`getTeamAccountId`), and its people are normal staff who work for it. So trading, analysts, the desk leader's attention, wages and debt need no code for teams. `getMainStaff` is everyone whom the player leads, and `isManaged` says that a chief decides about somebody. **Whatever counts or changes "the staff" of the player has to use `getMainStaff`.**
- The chief is a desk leader with the task `leadTeam`. They stay on the page Team, so tree, items and setting are what the player can still tune. `chiefId` may point at nobody: then people trade on, but nobody hires or keeps them.
- `TEAM_PLACES` says where a team can work: seats, rent, price, and the building and city for later. One team in each place.
- Money: `share` is the part of all the money of the firm that the team may have. `moveTeamMoney` evens it out each day, only with cash, so nobody has to sell. The chief keeps `CHIEF_GAIN_SHARE` of gains above the best result. The profit is what the team is worth less what it was given.
- A course may cost only `TEAM_COURSE_SHARE` of the money. With as much as for a person, a team lost up to $9,000 a minute on courses.
- Every `CHIEF_REVIEW_DAYS` the chief does one thing: fills an empty seat, or else pays for a course or compares one person with others (`TEAM_REPLACE_HURDLE`). They choose with `chooseForJob`, as boards and CEOs do, so skill decides how often they are right about people, and character and wish pull at it.
- **Hiring there** (feature `teamHiring`, `actions/teamHiring.ts`). By default the chief does it alone. `hiring` on a team holds what the player changed: `isByPlayer` (the chief only leads and teaches), `spendShare` (what one person may cost) and `mostPeople`. Fewer people than work there sends nobody away. `hireToTeam` puts a trader or analyst who looks for a job straight into a team, without a seat in the main office. The team pays, and `giveMoney` adds what is missing from the firm and counts it as given, so the profit of the team stays honest. The chief may replace them later, or the choice of a chief would mean nothing.
- `reassignChief` sends a chief back to the main team, or to another team, where two chiefs change places. Trust starts anew, and the wish stays. With one place the second part can only be seen in a test.
- The story shows several things of the same kind within `TEAM_STORY_DAYS` as one line (`getStory` in `teamsView.ts`), with every name and reason inside. The save keeps them one by one.
- People get offers from elsewhere, the best most often. A good chief and good spirits keep them. Without offers great people would pile up, as they did with the bosses of listed companies. While somebody thinks about it, the player can offer them a seat in the main team.
- Global bonuses of people (`staffModifiers`), HR and the office manager's time stay with the main team. In AFK mode `fromTeams` pays the firm what its teams usually earn.
- The `extra-team` scenario compares a weak, usual and great chief in firms after 50 and 100 hours. Measured on 2026-12-25, a few games each: a new team earns about nothing after its costs, between -$3,400 and $600 a minute, because beginners handle little money. The people of a great chief can reach 81 to 84, those of a weak one 72 to 77. Once all of them have grown up, a team earns about $20,000 a minute with a weak chief and $33,000 with a usual or great one, while a firm of 100 hours earns about $46,000 without it. How many hours growing up takes was not measured.
- **Ranking.** `teamRanking.ts` watches and changes nothing. In rounds of `RANK_ROUND_DAYS` it compares what the shares earned, from the depot, for each trader and analyst. For each dollar would be unfair: the firm saves for buildings, and that cash would count against the main team. The average of `RANK_ROUNDS` rounds and a lead of `RANK_LEAD` keep the news rare. Measured on 2026-12-25 in two firms after 100 hours: in its first round a new team earned 3 to 4% of what the main team earned for each person, so the bar next to a team matters more at first than its place. The rival firm could take part as one more entry in `getRanked`. To remove it, delete the file, `TeamRanking.tsx`, the slice `ranking`, the stage, the feature, the topic, `hydrateRanking`, the constants and the test.
- **Chiefs from the own people.** `veterans.ts` lets roles in `VETERAN_ROLES` become a desk leader. Leading is a talent that follows from the id, so a great trader may lead badly, and the player sees a range that narrows with insight. `otherJob` keeps the job they do not have now, so nothing is ever lost: `stopLeading` swaps back when another chief takes over. Half of the levels count, or a chief who was hired would never be worth it. In the ready-made firms after 50 to 200 hours, traders and analysts would lead with 28 to 72 on the first day, while desk leaders who look for a job have up to 78. To remove it, delete the file, `promote`, `stepUp`, `findSuccessor`, the feature, the topic, the constants and the test, and keep `otherJob` in the save until nobody has one.
- A team without a chief asks one of its own (`findSuccessor`), at each look with `STEP_UP_CHANCE`, so the player has a few minutes to pick first.
- To remove it, delete the three `team` files of the engine, `actions/teams.ts`, `save/teams.ts`, `types/teams.ts`, `data/teams.ts`, `TeamsPage.tsx`, the stage, the feature, the page, the topic, the constants, and what the compiler then finds. Keep `returnFromTeams` until no save has a team.
- Not built yet: a second place, other buildings and cities (each one more entry in `TEAM_PLACES`, but before about 30 traders they have to take turns, see "Speed" in [engine](engine.md)), a savings goal for the place, more pay to keep somebody, risk officers for teams, meeting people again who left, a trader whose goal in life is to lead a team, and something that a team gets for winning rounds.

## Rival firms

Another small trading firm next door. It starts together with the player, with the same money and the same rules, and its founder decides alone. Peter's rules: no cheating, and it must neither run away nor take people away early on.

- **It is a whole firm and no make-believe.** `rivalFirm.ts` lists which slices of `GameState` belong to one firm (`FirmSlice`), and which to the world. `enter` puts a rival where the firm of the player is, so every stage and every action works for it as it is, and `leave` takes it out again with the prices that its orders moved. So nothing outside has to know about rivals, and code that counts "the staff" never counts theirs. A new slice of the game is a type error until it is in one of the three lists there.
- `WORK` in `rivalStage.ts` lists the stages that run for a rival: what traders and analysts need. `MOVES` is what a founder thinks of, one thing at each look, with the actions of the player. Both grow by one entry. Applicants, missing jobs and courses are in `chiefChoices.ts`, shared with the chiefs of extra teams.
- The founder has a character, and a skill that grows with the years (`getFounderSkill`). It decides how often they are right about people.
- **What keeps it small** are causes and no hidden brake: the founder lives on a part of new gains (`FOUNDER_GAIN_SHARE`), wants to know everybody by name (`RIVAL_LARGEST_OFFICE`), and has no clients, no fund and no extra teams.
- **People between two jobs** (`hunters`): whoever is let go anywhere, and recruits who waited in vain. They keep level and skills. The founder meets a few of them for each seat (`RIVAL_MEETS_KNOWN`), those who worked for the player first. The player finds them under Hire, except the ones who were never taken. Hiring goes through `startWork`, so no other code may make a `StaffMember` out of a job seeker.
- The first one is an intern whom the player did not take. So the founder waits until the player has hired somebody, and one intern always stays for a firm that has to start again.
- `rivalOffer.ts` says whether somebody comes over when the player asks. A reason is one entry in `REASONS`, and the page shows the same list.
- A founder without money or shares gives up. The people look for a job, and after `RIVAL_GAP_DAYS` somebody else opens a firm. So nothing ends for good.
- A save from before gets a new firm next door, which starts small. In AFK mode it stands still, like the market.
- Its shares are settled by `settleRivals` in `stockMarket.ts` when a company leaves the market. A new kind of thing that a firm can own in the market needs the same.
- Measured (`npm run balance -- rival-firm --games 6`, one market year each, 2026-12-25). A rival that is as large as it can ever be, with everybody at the top and money without end, earns about $18,000 a minute next to a firm after 50 hours that earns $107,000, $20,000 next to $312,000 after 100 hours, and $6,000 next to $5.9 million after 200 hours. The player earned the same with and without it, as far as such wide ranges can tell. Three games from the start, 4.5 hours each: the rival had $20,000 to $32,000 and the player $18,000 to $40,000, right after paying for a larger office. So it is a real neighbour in the first hours and falls behind later. Not measured: 5 to 50 hours of a rival that grows by itself.
- To remove it, delete the files with `rival` in their name, the stage, the feature, the page, the reveal, the card, the topic, the constants, the journal kinds, and what the compiler then finds. Keep `chiefChoices.ts`. `startWork` then only makes a new person.
- Not built yet: rivals who ask people of the player to come over (much later, by an entry in `MOVES`), posts, clients and extra teams for rivals, more of them with a ranking (`RIVAL_COUNT`, each costs time for its people), a rival that is bought or grows into a listed company, and items that exist only once across all firms. Also open: a rival that grows along with a rich player, so that somebody is still next door after 100 hours.

## Charters and new stocks

`engine/mandates.ts`, list in `data/mandates.ts`, switch `mandates`, on the Goals page of the firm. The player gives the desk one charter (`setMandate`), saved as `mandate`. It adds a doubt, for or against, for the traders of the firm only. Each needs a trader level and reputation. With more than three open they take turns on offer. A stock that was listed lately looks better by the firm's place in line (`getAllocationPriority`, from reputation and level). No shares are set aside and no price differs. Next steps: more charters in the list, two charters for a very known firm, and shares at a listing price.
