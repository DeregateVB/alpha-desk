# Screens

Tabs, layout, the overview, the briefing, hints and the wiki.

## Worlds and tabs

- Peter's rule: the trading firm and the company are two worlds that share no money. The player looks at one at a time and sees only its tabs, people and numbers.
- `src/data/tabs.ts` is the only list of worlds and tabs. `src/components/screens.tsx` says what each tab shows, and `src/engine/worlds.ts` answers which tab belongs where. `App.tsx` names no tab except those that a notice opens.
- What belongs to nobody, such as news and the companies to look up, has `EVERYWHERE` as its worlds.
- `openTab` of `Navigation` also changes the world if it has to, so anything can send the player to any tab.
- The header shows the numbers of the open world, from `STATS` in `TopHud.tsx`. Never show money of one world in the other.
- A tab of every world gets `world` and shows only what belongs to it, such as the news without the firm's analysts.
- The briefing speaks about the open world, by `world` on `FIGURES` and `HIGHLIGHT_KINDS`. The number on the button of the other world counts what waits there.
- `from` hides a tab or subtab until the player can use it, so that beginners see only that. `REVEALS` in `worlds.ts` says when each appears, and nothing else asks. It should not vanish while the player has some of it. Cards, needs and the road leave out what is not there.
- A third world is one entry in `WORLDS` and one in `STATS`.

**Overview.** The first tab of each world (`isOverview`) shows what needs the player, the briefing, the savings list and a card for each part of the world.

- A card is one entry in `FIRM_CARDS` or `COMPANY_CARDS`, and what needs the player is one entry in `NEEDS`, the most urgent first. Both name the exact place they lead to (`Destination`), and go away by themselves when that place is switched off or there is nothing to show. A new system adds one of each.
- Nothing is changed on a card. The player does that where it leads.
- `App.tsx` shows notices in full only on the first tab. Every other one gets a line of each (`ShortLines`). A company without a factory has no overview, because the road says what is next.
- To remove it, delete the two files, `Overview.tsx`, `NeedsYou.tsx`, `ShortLines.tsx`, both tabs and both topics, and show the notices on every tab.
- Not built yet: cards that the player picks or moves (`useKept`).

**Layout.** Peter's rule: nobody should scroll through a whole tab to find something, and every screen has to work on a phone, a small laptop (1280 x 720) and a large monitor.

- A tab with more than about one screen has `pages` in `TABS`, its subtabs, but only where a player would look for them apart. Its screen is a `<TabPages>` with one function per page, and the compiler finds a missing one. A page can have its own `feature` and `worlds`. `openTab(id, { page, picked })` sends the player to the exact place.
- `TabStrip` is every row of tabs, on each level (`look`). `waiting` is the small number for what needs the player. It comes from `NOTES` in `tabNotes.ts`, where something new that waits is one entry.
- Every tab and page in `TABS` says in `about` what it is for. "Find" shows it. No hint on the tabs themselves: it covered the page after each click.
- Rows of subtabs and of parts wrap (`LOOKS`), so all of them are in view, because nobody looks for what is out of sight. The main tabs scroll sideways, with "Find" beside them for the rest.
- Widths: `wide:` (1600 px) has a third column, `huge:` (2240 px, a monitor of 27 inches) more in each. Never write `min-[1600px]:`, because Tailwind sorts pixels before its own sizes in rem, so `lg:` would win.
- A page about one thing with many facts is split into `Box`es with a heading, and explanations go under `Why` (`Box.tsx`). Facts stay outside. So far only the Work part of a person.
- `ListDetail` is a short list with the details beside it. A phone shows one of the two, with a way back. The row holds the numbers that people compare, usually as a `<Row>`. A long list goes through `cutList`.
- A person is one card with `PARTS`: the staff in `StaffCard.tsx`, a job of a factory in `FactoryPeople.tsx`, a subsidiary with its CEO in `SubsidiariesTab.tsx`. A new part is one entry there. On a wide screen (`WIDE_SCREEN` in `layout.ts`) the trades move into a third column.
- Inside a card, use container queries such as `@3xl:`, because the same card is narrow on a phone and wide on a monitor.
- `Open...` components, such as `OpenSkillTree`, are for a page of their own, and the ones without it fold up inside a card that has much else.
- Peter's rule: no more words on a screen than needed, with every text and number still within reach. So facts stay visible, and everything else is a tap away:
  - `<Explain id="...">` is a longer explanation in a tab, closed until the player opens it. It stays as the player left it.
  - `<About name={...}>` (`Box.tsx`) hides the story of a thing behind its name: items, perks, gear, offices, candidates. `<Why>` does the same for the reasons of a part.
  - A stat tells what it means when its row is opened.
  - A long list, such as what you hold of a news story, shows its sum first.
- `useKept` keeps view-only state in the browser, such as a filter. It is no part of the save, so nothing that the game needs may go there.
- Filters of the Hire page are one field of `CandidateFilter` each. What can be picked follows from the people in the list (`getFilterOptions`), so new types and perks show up by themselves.
- `--header-height` is what the header covers. Use it for anything that stays in view below it.
- `Menu` holds the rarely used buttons of the header. A large monitor shows them all.

## Find

- `engine/finder.ts` has all that can be found in `SOURCES`, one entry each: places, staff, candidates, clients, factory, subsidiaries, stocks. The component adds the topics of the wiki, because the engine never imports `src/help/`. Something new with a name gets an entry there.
- Without a search it lists every place (`listPlaces`), which is also the map for a newcomer. It only shows what the player can open now.
- A list that can be narrowed must still show what was picked from outside, as `MarketTab` and `Hire` do.
- To remove it, delete both files, `tests/finder.test.ts`, the topic `find` and its three lines in `App.tsx`.
- Not built yet: people in an extra team are not picked, because `TeamBox` keeps its own pick. The people next door are not found yet.

## Briefing

- A closed game stands still, and a background tab goes on. So the briefing covers the time since the player closed the last one (`briefing.look`). It opens after `BRIEFING_MIN_DAYS`: in a new visit since that look, and in a background tab since the player left. In an open window it is ready after `BRIEFING_IDLE_SECONDS` without a click, a key or scrolling, so that nothing moves away under the first click.
- It only reads the game. Each part is a list: `FIGURES` for the numbers and `HIGHLIGHT_KINDS` for journal entries, in order of importance. A new system adds one entry. What needs the player is no part of it (see "Overview").
- Highlights come from the journal. News about the wide world (`WORLD_KINDS`) comes dozens of times a minute, so it has a limit of its own, and what happened to the player stays for hours. A new `JournalKind` about anybody in the world goes on that list.
- To remove it, delete the two files, `Briefing.tsx`, the slice, `hydrateBriefing`, `closeBriefing`, `offerBriefing` in `store.ts` and the `BRIEFING_...` constants.
- Peter decided that no time passes while the game is closed. AFK mode takes that place, and its end opens the briefing.

## Large numbers

`formatMoney` and `formatWholeMoney` shorten everything from ten million on with `numberStyle.ts`: letters ($4.2B), words or powers of ten ($4.2e9). The player picks one in the menu, and it stays on the device. A new style is one entry in `NUMBER_STYLES`. Texts that the engine writes itself still show all digits.

## Hints and wiki

Peter's rule: everything gets a hint on hover and a page in the wiki that also tells the idea behind its calculation. Both read the same `Topic` in `src/help/`, so a new feature adds its topic in the same pull request.

- A topic needs a `title` and a `short` text of at most 160 characters, which is the hint. `more` is what else to know, `sums` the idea behind the numbers, `list` everything of a registry, and `now` values of the running game.
- Texts take their numbers from `config.ts` and the skill curves (`atSkills`), and never repeat them by hand. Names and descriptions come from the registries with `list`. So nothing goes out of date.
- `tab` names where it is shown. A topic without its tab in the game is hidden, and so is one whose switch in `needs` is off, such as `feature:clients`. `onlyOn` does the same for the entries of a `list`. The tests want a topic for every feature and every role.
- To show a hint, use `<Term id="...">` around a label, or `help="..."` on `Fact`, `Meter` and `Section`. On a button use `hint('...')` or `topicHint('...')`. Never use `title`, because it does not work on touch screens and by keyboard.
- `HintLayer.tsx` shows them all. By touch a tap opens the hint, or a long press where a tap already does something.
- To remove a topic, delete it. The type check names every `<Term>` that still asks for it.
- The engine never imports from `src/help/`.
- Not built yet: hints that open by themselves for new players (a list of topics, and what the player has seen), and topics that are hidden until the player gets that far (a check of the state next to `tab`).

## Before and after

Pointing at or opening a personal item, or pointing at or tapping a title or book, shows the stats that would change (`previewItem`, `previewHonour` in `engine/stats.ts`, shown by `Deltas`). An item with no free place shows nothing.

## News about own people

The player's own people are told apart from the market: under "Your people" in the briefing and on the News tab of the firm (the latest few on the first page, all under past news). Which journal kinds belong there is the `isOwnPeople` flag in `HIGHLIGHT_KINDS` (`briefingView.ts`), the one list to add to. Each group of the briefing has its own room of `BRIEFING_HIGHLIGHTS`, so level ups and goals are no longer crowded out by company reports. Big wins and losses come from the memories of traders. Not built yet: becoming an expert, which no journal entry records.
