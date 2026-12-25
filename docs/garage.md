# The start of the company

The garage, and the road for beginners in both worlds.

## Garage and workshop

Peter's rule: a real rags to riches story. The company starts in a garage with a few thousand dollars and one helper, moves into a rented workshop, and saves for its first hall, which is the factory with its loan.

- `state.startup` is a slice of its own and no `CompanyState`, so the market, reports and every system of a factory know nothing of it. `openFirstHall` founds the normal company, moves the cash of the account over and drops the slice.
- Places, tools, customers and kinds of helpers are registries in `src/data/startup.ts`. The next place is simply the next entry. `SMALL_BEGINNINGS` says how each product starts at home, and the tests want one for every product of every industry.
- Two numbers decide: what people can make and what customers want (`getStartupFlow`). The smaller one is earned. So each purchase is a decision, and the screen shows both. The engine, the hints and the balance player all read the same function.
- Helpers work alone. They pick from `STARTUP_OFFERS` orders with `decide`, learn from each, and get a share instead of a wage. Rent only takes cash that is there. So nobody can go broke, and there is nothing to click for ordinary work.
- Peter's rule: people are made up anew in every game. `getHelpers` makes them from `state.seed`, which never changes in a game, and a number. Use `seed` for whoever else is made up that way. One of the first is always decent, and the game does not say so.
- In the hall they wait as talents (`createTalent`), the most skilled for the job of the manager. The name of the company gives its brand a head start (`getNameHeadStart`).
- Amounts are per minute, because no yearly amount makes sense for a garage.
- Tabs `from` the `factory` on stay away until the first hall.
- The `garage` scenario checks that it takes about an hour, less with a plan, and that the factory after it earns money. `foundCompany` still starts a factory at once, for the balance tool, the tests, and while the feature is off.
- Whoever founds a company late meets the world as it has grown, and starts at about 0.7 of the usual level (`getEntryLevel`). Measured with `playLateStart` in one world: after 1.5 hours the company has 4 to 13 lines in a world that is 0, 3, 10 or 30 hours old. It earns up to about half less in an old world, and catches up in technology. Clothing starts slowly in all of them.
- To remove it, delete the four files, `src/data/startup.ts`, `Startup.tsx`, its part of `Founding.tsx`, the slice, the stage, the actions, the scenario with `startupPlayers.ts`, the feature, the four topics, the journal kind and what the compiler then finds.
- Not built yet: letting a helper go, regular customers, things of the workshop on the savings list (`GOAL_KINDS`), and born perks that count in the workshop.

## Road for beginners

Peter's rule: the player sees light at the end of the tunnel and meets one thing after the other, but is never forced into a path. So the road ends after the beginning.

- `road.ts` knows no world. `ROADS` gives a world its list of steps, and `RoadCard` shows the first one after the last that is done, with the one behind it. So whoever goes ahead passes steps, and an older game with a factory never sees them.
- `isDone` reads the game, so only the wish to hide the road is saved (`hiddenRoads`). It must stay true, or a later step has to cover it.
- Nothing may wait for a step or reward it, or the road becomes a chore.
- The firm's ends with a team of four in the first office. Its last steps read milestones, because those stay when people leave. A third world writes its steps in a file of their own and adds it to `ROADS`.
- `place` is where the player can do it, `feature` leaves a step out while that is switched off, and `progressLabel` says what the bar counts.
- To remove it, delete the three files, `RoadCard.tsx`, the slice, the action, the feature, the topic and the test.
