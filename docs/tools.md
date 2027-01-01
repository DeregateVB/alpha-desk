# Tools around the game

Balance tool, changelog, map and the desktop app.

## Balance tool

`npm run balance -- [scenario ...] [--games n] [--years n]` plays whole games with the real `runTick` and prints a Markdown report. `--list` shows the scenarios. Run it before and after a balance change, and put both tables in the pull request.

- A `Scenario` asks one question. It compares `variants`, lists its `measures`, and its `checks` say what good balance looks like. `SCENARIOS` in `balance/scenarios/index.ts` is the only list, so a scenario is one file and one line.
- A variant is a starting state, plus an optional `player` that acts once per day and a `world` that bends the rules. A player is a list of habits from `players.ts`, which use normal actions.
- A new number to watch is a `Measure` in `measures.ts`. A new system usually needs one habit and one scenario.
- `strategies` and `strategies-rich` compare whole ways to play. `tests/together.test.ts` plays with every system at once. Give both the habit of a new system.
- All variants play the same seeds. `UNCLEAR` means that chance could explain the result, so use more `--games`.
- Build variants from the registries, such as `STAFF_CANDIDATES`, so that new content is measured without a change here. People come from `getJobSeekers`, which includes recruits.
- The limits in the checks are opinions about good balance, not rules. A `PROBLEM` never fails `npm test`.
- **Together.** `--together clients,dealmakers,perk:old-umbrella` tests up to 15 switches at once. Every game has another mix of them, each is on in half of the games, and the others are balanced out (a fractional factorial design, `balance/together.ts`). So 7 features take 16 games per seed instead of 56 for the same certainty. The ± is what chance may do, so ask for more `--games` when it is larger than what matters. With up to 4 it also shows what two bring on top of each other. It is the usual check of finished features: collect a few, then run it once. It only sees what a switch turns off and what `runEverything` uses ("none" means unused), so ways to play one job still need a scenario.
- **Played once.** Results are kept in `node_modules/.cache/balance/played`, by the exact code. A second look, more `--games` or a run that was cut off only plays what is missing. After any change of the code everything is played again.
- **Before and after.** `--against origin/main` plays the same games on that version too and prints both tables. No `git stash` is needed.
- **One question only.** A file in `balance/scratch/` with `export const scenario: Scenario` works like any other scenario. Git ignores the folder. Use it instead of a script of your own.
- `src/` never imports from `balance/`. Only `run.js` knows Node. To compare two saved reports by machine, add an output format next to `formatReport`.

**Long runs in pieces.** `--checkpoint <folder>` writes `<scenario>.json` and `<scenario>.md` there after every chunk of games (`--chunk`, 4 seeds), and `--chunks 2` stops after two. The same command goes on where it stopped, also in another session, as long as the folder is kept and the code is the same. It always plays all `--games`, without stopping early. It is opt-in and no check or merge runs it. `npm run balance -- --together rivalStance,mandates --at 50 --games 64 --checkpoint /mnt/project-files/alpha-desk/balance/batch-j --chunks 2`. The logic is in `balance/checkpoint.ts`.

**Opt-in checks.** `OPT_IN` in `balance/findScenario.ts` lists questions that are too slow for every run. No test, `ready` or `npm run balance` without a name plays them. Now: `roi-officers`, `roi-chiefs`, `roi-gates` and `roi-rules` (`balance/scenarios/roi.ts`), what seniority, promotions and rules run by staff are worth. Play them by name with `--checkpoint`.

**Firms along the way.** `balance/stations/` holds trading firms after 5, 15, 50, 100 and 200 hours, two for each, grown by the min-maxer. Start a test where the feature matters instead of making up a firm:

- In a scenario or a file in `balance/scratch/`: `create: createAt(50)`.
- For switches: `--together clients,courses --at 50`. Run it for the hours in which the player should feel the feature.
- `npm run balance -- first-200-hours` plays on from all of them and shows how they do and whether something new comes up.
- `testPlayers.ts` has three players: careless, relaxed and min-maxer. The health check uses all of them, because each gets the firm into other situations. `--journey players --hours 200` shows in two minutes how far each gets, as far as hiring, courses, gear and offices decide it. Minutes from a station cannot compare them, because courses and gear cost now and pay later.
- They are normal saves, so they load in every later version, and `npm run fingerprint` plays them too. Make them again with `npm run balance -- --stations` after a change of how fast a firm grows, or when a new system should have been there for a while. The first 5 hours are really played. Later ones grow the fast way of `--journey firm`, live in an older world for a while, and end with half an hour of real play. Their people, levels and offices fit real games, and their money is rough.
- They have no company of the player. A station for it would be another start and player in `stations.ts`.

**Health check.** `npm run balance -- --health` plays all of them with all three players and prints only what is strange, such as an industry that dies out, traders who all own the same stock, a long time with nothing new, or a save that changes when it is loaded. Run it once before the merge of anything that changes the market, the desk or people. A new thing to look for is one entry in `HEALTH_CHECKS`.

**Robot.** `npm run balance -- --robot` presses every button of the trading firm at random while firms of all ages play on, with bankruptcies, mergers and empty accounts in between. It prints which of the `GAME_RULES` in `balance/rules.ts` broke, such as money below zero or somebody in two places, what each stage of the tick and each button did to the money of the firm, and how often everything came up. "Never" is a reason to look. Run it before the merge of a new system or a new button.

- A new button is one line in `BUTTONS` of `balance/robot.ts`, and something that must always be true is one entry in `GAME_RULES`.
- `--pace 0` presses nothing, so it only shows how often things happen in normal play. `--minutes` and `--games` make it longer. Two minutes of play take about a minute.
- `tests/rules.test.ts` is the short version. The company of the player is not in it yet, and neither is a robot for the screens.
- To remove it, delete the two files, the test and `robot` in `run.js` and `index.ts`.

**Audit.** `npm run balance -- --audit [station or file ...] [--minutes n]` plays a firm on and says why its money moves or rests: where the idle cash is stuck, what each trader did every day and why they left things out, how large orders are and what cut them, what the inverse fund holds, who looks for a job, and how long decisions take. A file is a save as the game gives it, packed or not. So when Peter sends one, start here.

- It listens to the desk (`desk/passes.ts`) while the real game runs, so it can never disagree with it. `PassCode` says what a day of a trader came to, and `SkipCode` why one thing was left out.
- A new question is one entry in `PARTS`. A new reason is one more code, noted where the desk decides, never worked out a second time.
- Nothing in the game may read the codes. `tests/passes.test.ts` checks that listening changes nothing.
- To remove it, delete the two files, the test, `audit` in `run.js` and `index.ts`, `note` on `TraderView`, and what the compiler then finds.
- Not built yet: the same for analysts, posts and chiefs, automation rules, and a view of it in the dev console.

**It stops when the answer is certain.** A scenario looks after every 4 games per variant and plays on only for the variants of checks that more games could still change. So a report can say "4 to 24 games". `--games` turns that off. Looking several times finds something by chance more often, so stopping needs more certainty than a verdict (`SURE` in `checks.ts`). A check of your own joins by setting `isSure`.

**Journeys.** `--journey firm`, `--journey players`, `--journey gear` or an industry leaves out what takes long to compute, so many hours are played within a minute.

**The world alone.** `balance/world.ts` plays only the stages of the companies, one step per market day. An hour of play takes about half a minute, so it answers questions about very old worlds. `playLateStart` founds a company in such a world and shows how it does. A new stage of companies needs its line there.

**Fingerprint.** `npm run fingerprint` plays 14 fixed games in about 15 seconds and prints a few letters for how each one ended, with its speed. Whatever must not change the game, such as moving code or making it faster, prints the same letters before and after. Run it with your change put away (`git stash`), then with it. It finds what tests with ranges miss, so it is the first check for such a change. A save in `tests/saves/` joins by itself.

## Dev console

Only with `?dev`, at the bottom of every screen. It loads a firm from `balance/stations/` (new ones appear by themselves) and gives money, levels and skill points to the firm and its staff.

- Each gift sets `testGame`. Such a game is saved under `TEST_SAVE_KEY`, so the real save is never touched. Dev mode goes on with the test game until it is deleted there. A normal game never reads it, and refuses to import one.
- Gifts are actions in `actions/dev.ts`, and use what the game itself does for a level. A new gift is one action and one row in `DevConsole.tsx`.
- Balance never uses it (`tests/devConsole.test.ts`).
- Not built yet, only when a test needs it: gifts to the people in factories, a station with a company, bankruptcies and other events on demand.
- To remove it, delete the two files, the test and `giftedPoints`. Keep `testGame`, so that old test saves do not turn into real ones.

## Tests

- `npm run test:quick` leaves out the tests with `tags: 'slow'` and takes about 3 minutes. Use it while you work, or only the files that matter (`npx vitest run tests/desk.test.ts`).
- `npm run ready` is for right before a merge. It merges `origin/main`, builds and tests. It leaves the slow tests out if `src/engine`, `src/data`, `src/types`, `balance` and `tests` are the same as on `main`, because those are all that slow tests see (`tests/slowTests.test.ts` checks that). Tests that only ran out of time get a second try on their own. It works in the background, so if it says "still running", the same command waits on.
- `npm run land` needs a version that passed `ready`. It pushes, opens or updates the pull request, waits for GitHub, merges, waits for Vercel and starts the branch again from `main`. For work that Peter wants to see first, open the pull request with `gh` instead.
- `npm test` runs everything, about 13 minutes on 4 cores.
- A test that plays for more than about 3 seconds gets `tags: 'slow'`. An untagged one that takes 30 fails in the quick run.
- Only files run at the same time. So one very long test gets a file of its own and a place in `LONGEST` of `tests/sequencer.ts`.
- What the engine worked out before is kept in a `WeakMap` by the object that it follows from. That only works because nothing in the state is ever edited, so a test must not edit it either.

## Changelog

Peter's rule: the player can read what changed in the version they play. The version at the top opens it.

- Every pull request that changes something for the player adds one file to `src/changelog/changes/`, with a name of its own such as `big-orders.md`. The first line is `# ` and what is new, and up to three lines with `- ` say more. A refactoring or a balance tool needs none.
- Write for a player who knows no code: what they can do or see now, in short sentences. Say `Fixed:` for a repair.
- Never write a version or a date. `buildInfo.js` asks git when the file came to `main`. Correcting a file later keeps its version, and renaming it does not.
- `history.ts` holds what came before that, and nothing is added to it.
- Not built yet: a sign that there is something new since the last visit (needs the last version seen, next to the save), and kinds of changes to filter by (a word in the file, read by `parseChange`).
- To remove it, delete `src/changelog/`, `ChangelogWindow.tsx`, `tests/changelog.test.ts`, and `dates` and `changes` in `buildInfo.js`.

## Map of the game

Peter's rule: one page shows everything in the game and every wish for it, and it is always up to date. Peter talks about points by number, such as 2.3.1. It is `/map.html` next to the game, so every merge puts the newest one online.

- `map/points/` has one file per big part. A point is one entry with its number, and its place follows from the number alone. Append new ones at the end of their group.
- A number never changes and is never used twice. When a point is gone for good, delete it and add its number to `RETIRED` in `map/map.ts`.
- `is` says how far it is: `game`, `building`, `planned` (agreed or asked for) or `idea`. Every pull request sets it for what it starts or finishes, and adds what it leaves for later.
- `wish` marks what Peter asked for. Add every new wish on the day it comes, also if nobody builds it yet. Never mark a proposal by Claude as a wish.
- Words come from the wiki with `topic`, and lists from the registries with `topic`, `group` or `entries`, so they stay true by themselves.
- `review` says where the player only watches or clicks without a reason, with a suggestion. Delete it once that is fixed.
- `map/next.ts` is the list of what gets built next, in Peter's order. Delete what is finished, and change it whenever the order changes.
- `tests/map.test.ts` fails when a feature, tab, topic or group of switches has no point.
- `src/` never imports from `map/`. Whoever can open the game can also open the map, so think of that before the link is shared.
- Not built yet: the dev board (5.4.4), which would show the switches and balance results by the same numbers.
- To remove it, delete `map/`, `map.html`, its test, `input` in `vite.config.ts` and `map` in `tsconfig.json`.

## Browser and desktop app

- There is one game. Vercel builds `main` for the browser, and `desktop/` puts the same `dist` into an Electron window. Never write a feature for only one of them.
- `window.alphaDeskApp` is all that the app offers the game, and `preload.cjs` is its only source. It holds `saves` for now. Everything else must work without it. More of it, such as Steam achievements, would be one entry there and one place in `src/` that reads it.
- Electron, because it is the only one that lets a minimized or covered window run at full speed on Windows (`backgroundThrottling: false`). Tauri has no such switch there. `desktop/check.js` tests this with the packaged app.
- The page therefore never counts as hidden in the app, so `visibilitychange` does not tell when the player looks away. The briefing goes by the last click instead.
- A save in the app is a file in `%APPDATA%/Alpha Desk/saves`. The one from before the last start is next to it, as `.previous`.
- The window behind `Save / Load` (`SaveWindow.tsx`) moves a game between the two, as a text file or as text to copy. They are separate copies after that.
- The version in the header and its time come from git (`buildInfo.js`): every merge to `main` raises the number by one, so never raise it by hand. That needs the whole history, which `VERCEL_DEEP_CLONE` on Vercel and `fetch-depth: 0` in the workflow bring. Without it only the time shows.
- To release an app, raise `version` in `desktop/package.json`. The workflow `desktop.yml` builds and checks it on Windows, and puts the installer on the releases page once it is on `main`.
- The app loads nothing from the internet (`CONTENT_POLICY`). A font or a service from outside would need an entry there.
- To remove the app, delete `desktop/`, the workflow and two scripts in `package.json`, and use `localStorage` in `save.ts` again.
- Not built yet: updates that install themselves (`electron-updater`, which needs a public place for the installers), a signature that stops the warning of Windows, and saves that follow the player by themselves.
