/**
 * Every feature that can be switched off as a whole, and what happens without it.
 * `switches.ts` reads this list. A new feature is one entry here, and then its stage,
 * its sources and the actions that start it ask for it.
 */
export interface FeatureDefinition {
  name: string
  /** What the game does while it is off, for whoever tests the balance. */
  whenOff: string
}

export const FEATURES = {
  events: { name: 'Events', whenOff: 'Nothing happens in the world. Running events pause.' },
  eventChoices: { name: 'Decisions during events', whenOff: 'Events never ask the player anything, and what was decided does nothing.' },
  newsAnalysts: { name: 'Early news and rumours', whenOff: 'Analysts hear nothing early, and nobody acts on old tips.' },
  hiddenGems: { name: 'Hidden gems', whenOff: 'Analysts find no unknown companies.' },
  recruits: { name: 'Recruits', whenOff: 'Only the people from the fixed list look for a job.' },
  mentors: { name: 'Mentors', whenOff: 'Somebody who reached their limit teaches like anybody else of their level.' },
  hiringPool: { name: 'Growing pool of recruits', whenOff: 'The name of the firm brings nobody. No open days, and nobody can be pinned, looked for by job or replaced with an ad.' },
  recruitHold: { name: 'Asking recruits to wait', whenOff: 'Nobody can be asked to wait. Whoever waits already stays as long as they said.' },
  trials: { name: 'People on trial', whenOff: 'Nobody starts on trial. Whoever is on trial stays until you decide.' },
  titles: { name: 'Title perks', whenOff: 'Nobody earns titles, and those earned do nothing.' },
  skillBooks: { name: 'Skill books', whenOff: 'Nobody finds books, and what was learned from one does nothing.' },
  items: { name: 'Personal items', whenOff: 'Nobody earns items, and those in use do nothing.' },
  traits: { name: 'Born perks', whenOff: 'What people were born with does nothing.' },
  staffNatures: { name: 'Nature of a type', whenOff: 'A day trader is only a trader with less money to handle.' },
  situations: { name: 'Perks that wait for a moment', whenOff: 'Parts of perks that only count at certain moments never do.' },
  hiddenSides: { name: 'Hidden perks and HR', whenOff: 'Nobody has secrets, and HR managers have nothing to do.' },
  wishes: { name: 'Wishes', whenOff: 'Nobody follows what the player asks for.' },
  skillTrees: { name: 'Skill trees', whenOff: 'Learned steps do nothing.' },
  skillLines: { name: 'Skill lines', whenOff: 'Nobody finds a new side at work, and what was learned in one does nothing.' },
  equipment: { name: 'Office gear', whenOff: 'Gear gives no bonus and costs nothing.' },
  officeChoices: { name: 'Offices beside the road', whenOff: 'Only the six offices of the road can be moved to. Whoever is in another one stays there.' },
  gearShopping: { name: 'Buying gear by itself', whenOff: 'Only the player buys gear.' },
  gearKinds: { name: 'Directions of gear', whenOff: 'Gear stops at its last common level. What is above it does nothing.' },
  cleanliness: { name: 'Clean office', whenOff: 'The office stays as clean as usual, without cleaners.' },
  seating: { name: 'Seating', whenOff: 'It does not matter who sits together.' },
  rooms: { name: 'Rooms of large buildings', whenOff: 'Large buildings have no rooms, and it does not matter where people sit.' },
  depot: { name: 'Depot', whenOff: 'There is no tab for all shares of the firm, and nobody notes how they did over time.' },
  eyes: { name: 'Pictures from above', whenOff: 'Nobody gets pictures, and nobody pays for them.' },
  automation: { name: 'Automation', whenOff: 'Rules place no orders.' },
  ruleResults: { name: 'Results of rules', whenOff: 'Nobody checks whether a rule helps.' },
  rescueLoan: { name: 'Rescue loan', whenOff: 'A broke firm gets no loan.' },
  hedgeFund: { name: 'Hedge fund', whenOff: 'No fund can be opened. An open one pays no fees and nobody joins or leaves.' },
  ownFocus: { name: 'Own focus', whenOff: 'People stay with what they work on.' },
  fieldKnowledge: { name: 'Knowledge of industries', whenOff: 'Nobody gets to know an industry, and what they know does nothing.' },
  industryExperts: { name: 'Industry experts', whenOff: 'Nobody is drawn to the industry they know best, and experts handle no more money there.' },
  memories: { name: 'Memories of stocks', whenOff: 'Nobody remembers a big win or loss, and what they remember does nothing.' },
  mistakes: { name: 'Learning from mistakes', whenOff: 'Nobody learns from a bad trade, and what they learned does nothing.' },
  teams: { name: 'Extra teams', whenOff: 'No team can be opened. A running one trades on, but its chief hires nobody and no money goes to or fro.' },
  teamHiring: { name: 'Rules for hiring in teams', whenOff: 'Chiefs hire alone, with the usual limits, and nobody can be hired straight into a team.' },
  teamRanking: { name: 'Ranking of the teams', whenOff: 'Nobody compares the teams. It also needs the depot, which knows what shares earned.' },
  veteranChiefs: { name: 'Traders who become chiefs', whenOff: 'Only desk leaders can lead a team. Whoever leads one already goes on.' },
  rivals: { name: 'Rival firm', whenOff: 'The firm next door stands still, and people who leave are gone.' },
  lifeGoals: { name: 'Goals in life', whenOff: 'Nobody wants anything from life. Traders and chiefs only follow their nature.' },
  sideThoughts: { name: 'Several thoughts at once', whenOff: 'Every trader studies one thing at a time, however good they are.' },
  spillover: { name: 'A look outside the field', whenOff: 'Whoever works on an industry or a stock never buys anything else, also if it has nothing for them.' },
  options: { name: 'Calls and puts', whenOff: 'Nobody buys calls or puts. Those that run go on until their time is up.' },
  turnedDown: { name: 'Doubts after a no', whenOff: 'Traders study again at once what they have just left, and whoever finds no trade never settles for less.' },
  clients: { name: 'Clients', whenOff: 'No new clients ask for a trader, and running jobs pause.' },
  clientSupport: { name: 'Help for traders with clients', whenOff: 'Analysts and programs help nobody who works for a client.' },
  regulars: { name: 'Clients who come back', whenOff: 'No client remembers your firm. Whoever is known already stays away.' },
  ownCompany: { name: 'My company', whenOff: 'No company can be founded, and an own one stands still.' },
  courses: { name: 'Courses', whenOff: 'Nobody can take a course, and running ones stand still.' },
  reportCards: { name: 'Report cards', whenOff: 'Nobody counts what each person of the firm brings, and their reports only show wages and trades.' },
  deskLeaders: { name: 'Desk leaders', whenOff: 'Desk leaders back nobody. All traders share the money as they did before.' },
  inquiries: { name: 'Analysts judge bosses', whenOff: 'Nobody finds out how good the people are who run a company.' },
  analystTime: { name: 'Time of analysts', whenOff: 'Analysts help every trader fully and dig as much as usual, however large the team is.' },
  dealmakers: { name: 'Dealmakers', whenOff: 'Dealmakers do nothing, and their money goes back to your traders.' },
  systemsEngineers: { name: 'Systems engineers', whenOff: 'Systems engineers do nothing. Traders have no programs, rules send every order, and nobody changes their numbers.' },
  clientManagers: { name: 'Client managers', whenOff: 'Client managers do nothing, and every client waits for you.' },
  officeTime: { name: 'Time of office managers', whenOff: 'Office managers only see to the cleaners and the seats.' },
  hrTime: { name: 'Time of HR managers', whenOff: 'HR managers always meet the same number of people, and nobody learns from them.' },
  riskAttention: { name: 'Whom risk officers watch', whenOff: 'Risk officers check the same share of the orders of everyone, however good they are.' },
  breaks: { name: 'Breaks', whenOff: 'People work until they burn out, unless you send them to rest.' },
  road: { name: 'Road for beginners', whenOff: 'Nobody shows new players a next goal.' },
  startup: { name: 'Start in a garage', whenOff: 'A company starts with a loan and a permit for its first site. A garage stands still.' },
  bigOrders: { name: 'Big orders', whenOff: 'No plant takes big orders or runs an extra shift. Running ones wait.' },
  construction: { name: 'Building materials for sites', whenOff: 'Sites always cost the usual price, and are ready the next day.' },
  savings: { name: 'Savings list', whenOff: 'Nothing on a list is bought or keeps money back. Only the amount that is always kept does.' },
  handledLines: { name: 'Lines that a plant runs well', whenOff: 'A plant of any size works as well as a small one.' },
  regionRoom: { name: 'Room in a region', whenOff: 'Every line costs the same, however many a region has.' },
  extraCrews: { name: 'Second crew for sites', whenOff: 'Every site is built by one crew. Running work goes on as planned.' },
  subsidiaries: { name: 'Subsidiaries', whenOff: 'Nobody can be taken over. Subsidiaries bring their owner nothing.' },
  groupVisits: { name: 'Visits in the group', whenOff: 'Heads of subsidiaries stay at home, and running visits help nobody.' },
  materials: { name: 'Contracts and mines', whenOff: 'Nothing can be signed or dug. Contracts bring nothing.' },
  brands: { name: 'Brands', whenOff: 'Names change neither prices nor customers, and marketing costs nothing extra.' },
  origins: { name: 'Backstories', whenOff: 'New companies have no story, and all start in the same way.' },
  reserves: { name: 'Reserves of companies', whenOff: 'A stock is worth almost nothing from the first loss on.' },
  mergers: { name: 'Mergers', whenOff: 'No listed company buys another one.' },
  trade: { name: 'Contracts between companies', whenOff: 'Every company buys and sells on the open market, and nobody can let another one down.' },
  bosses: { name: 'Bosses of listed companies', whenOff: 'A listed company has one unknown leader, who changes by chance. Its people stand still.' },
  founding: { name: 'New companies', whenOff: 'Nobody founds a company, and none goes public by itself.' },
} as const satisfies Record<string, FeatureDefinition>

export type FeatureId = keyof typeof FEATURES

/**
 * What is off for everyone, such as a feature that is not good enough yet. Write
 * `feature:clients`, or `perk:old-umbrella` for a single entry. The kinds are in
 * `SwitchKind`. What players own of it stays in their save and works again later.
 */
export const SWITCHED_OFF: readonly string[] = []
