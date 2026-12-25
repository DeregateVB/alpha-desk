import type { FeatureId } from './features'

/**
 * The two worlds of the game and the tabs in them. The trading firm and the company never
 * share money, so the player looks at one of them at a time and sees only what belongs to
 * it. This is the only list: a new tab is one entry here and its screen in
 * `components/screens.tsx`.
 */

interface WorldDefinition {
  id: string
  label: string
  /** Hidden while this is switched off. */
  feature?: FeatureId
}

/** The first one is where the game opens. */
export const WORLDS = [
  { id: 'firm', label: 'Trading Firm' },
  { id: 'company', label: 'My Company', feature: 'ownCompany' },
] as const satisfies readonly WorldDefinition[]

export type WorldId = (typeof WORLDS)[number]['id']

/**
 * What makes a tab or subtab appear, so that a new player only sees what they can use.
 * `REVEALS` in `engine/worlds.ts` says when.
 */
export type RevealId = 'factory' | 'firstTrade' | 'scout' | 'clients' | 'deals' | 'firstOffice' | 'seating' | 'rooms' | 'teams' | 'firstTeam' | 'firstShares' | 'rivals'

export interface TabDefinition {
  id: string
  label: string
  /** What it is for, in a few words. The search shows it. */
  about: string
  /** Where it shows up. What belongs to nobody, such as the news, is in every world. */
  worlds: readonly WorldId[]
  /** Hidden while this is switched off. */
  feature?: FeatureId
  /** Hidden until the player can use it. Missing: there from the start. */
  from?: RevealId
  /** The subtabs in it, in the order of the screen. The first one is where it opens. */
  pages?: readonly PageDefinition[]
  /** Shows everything of its world at a glance. Other tabs then keep only short lines of it. */
  isOverview?: true
}

export interface PageDefinition {
  id: string
  label: string
  /** What it is for, in a few words. */
  about: string
  /** Hidden while this is switched off. */
  feature?: FeatureId
  /** Hidden until the player can use it. Missing: there from the start. */
  from?: RevealId
  /** Only in these worlds. Missing: wherever its tab is. */
  worlds?: readonly WorldId[]
}

const FIRM = ['firm'] as const
const COMPANY = ['company'] as const
const EVERYWHERE: readonly WorldId[] = WORLDS.map(({ id }) => id)

/** In the order of the screen. The first tab of a world is the one it opens with. */
export const TABS = [
  { id: 'overview', label: 'Overview', about: 'What needs you, what happened, and the most important numbers', worlds: FIRM, isOverview: true },
  {
    id: 'depot',
    label: 'Depot',
    about: 'All shares that you own now, and how they did',
    worlds: FIRM,
    feature: 'depot',
    from: 'firstShares',
    pages: [
      { id: 'stocks', label: 'By stock', about: 'Every stock with its gain, and who holds it' },
      { id: 'traders', label: 'By trader', about: 'What each trader holds' },
      { id: 'teams', label: 'By team', about: 'Which team owns what', feature: 'teams', from: 'firstTeam' },
      { id: 'industries', label: 'By industry', about: 'How your money is spread' },
    ],
  },
  {
    id: 'market',
    label: 'Market',
    about: 'Everything that can be traded',
    worlds: FIRM,
    pages: [
      { id: 'assets', label: 'Stocks & funds', about: 'Prices, why they moved, and what your traders think' },
      { id: 'gems', label: 'Hidden gems', about: 'Small companies that your analysts found, and which of them your traders bought', feature: 'hiddenGems', from: 'scout' },
    ],
  },
  {
    id: 'firm',
    label: 'My Firm',
    about: 'How far your firm has come, and how else it earns money',
    worlds: FIRM,
    pages: [
      { id: 'goals', label: 'Goals', about: 'Your stage, milestones and reputation' },
      { id: 'clients', label: 'Clients', about: 'People who give one of your traders money for a while', from: 'clients' },
      { id: 'deals', label: 'Deals', about: 'Large packages of shares that a dealmaker finds', feature: 'dealmakers', from: 'deals' },
      { id: 'fund', label: 'My fund', about: 'Your hedge fund: money of investors, for a fee', feature: 'hedgeFund', from: 'firstOffice' },
      { id: 'rivals', label: 'Next door', about: 'The other small firm, its people and how it does', feature: 'rivals', from: 'rivals' },
    ],
  },
  {
    id: 'staff',
    label: 'Staff',
    about: 'Everyone who works for you',
    worlds: FIRM,
    pages: [
      { id: 'team', label: 'Team', about: 'Each person: work, skills, courses, items and stats' },
      { id: 'teams', label: 'Extra teams', about: 'Teams that a chief runs alone, and which team does best', feature: 'teams', from: 'teams' },
      { id: 'trades', label: 'Trades', about: 'Who bought or sold what, and why' },
      { id: 'hire', label: 'Hire', about: 'Candidates, filters and the trial seat' },
      { id: 'money', label: 'Money', about: 'Salaries, bonuses and the cash reserve' },
    ],
  },
  {
    id: 'automation',
    label: 'Automation',
    about: 'Rules that trade by themselves',
    worlds: FIRM,
    feature: 'automation',
    from: 'firstTrade',
    pages: [
      { id: 'rules', label: 'Rules', about: 'The rules that run, with their settings and results' },
      { id: 'add', label: 'Add a rule', about: 'All kinds of rules to pick from' },
      { id: 'log', label: 'What they did', about: 'Every trade of your rules' },
    ],
  },
  {
    id: 'office',
    label: 'Office & Gear',
    about: 'Where your people work, and what helps them',
    worlds: FIRM,
    pages: [
      { id: 'office', label: 'Office', about: 'Your building, the next one, and how clean it is' },
      { id: 'rooms', label: 'Rooms', about: 'What the rooms of a large building are used for', feature: 'rooms', from: 'rooms' },
      { id: 'gear', label: 'Gear', about: 'Computers, desks and more, with their levels' },
      { id: 'eyes', label: 'Pictures from above', about: 'Pictures of car parks and harbours, for your traders', feature: 'eyes', from: 'firstOffice' },
      { id: 'seats', label: 'Who sits together', about: 'Who learns from whom', feature: 'seating', from: 'seating' },
      { id: 'costs', label: 'Costs & bonuses', about: 'What you pay per minute, and where each bonus comes from' },
    ],
  },
  { id: 'group', label: 'Overview', about: 'What needs you, what happened, and the most important numbers', worlds: COMPANY, feature: 'ownCompany', from: 'factory', isOverview: true },
  {
    id: 'factory',
    label: 'Production',
    about: 'Your plants, what they make and who buys it',
    worlds: COMPANY,
    feature: 'ownCompany',
    pages: [
      { id: 'sites', label: 'Sites & lines', about: 'Each plant with its lines' },
      { id: 'regions', label: 'Regions & new sites', about: 'Where you sell, and where you could build' },
      { id: 'sales', label: 'Products & customers', about: 'Prices, quality, brand and orders' },
      { id: 'work', label: 'Workers & shipping', about: 'Working conditions, and how goods reach customers' },
      { id: 'money', label: 'Money & stock', about: 'Income, costs, loans and what is in stock' },
    ],
  },
  {
    id: 'team',
    label: 'Staff',
    about: 'People who run your plants and your company',
    worlds: COMPANY,
    feature: 'ownCompany',
    from: 'factory',
    pages: [
      { id: 'people', label: 'Key people', about: 'Each job, and who has it' },
      { id: 'plants', label: 'Compare plants', about: 'The same numbers of each plant, side by side' },
      { id: 'workers', label: 'Workers & research', about: 'How many you need, training and research' },
    ],
  },
  {
    id: 'subsidiaries',
    label: 'Subsidiaries',
    about: 'Other companies that belong to yours',
    worlds: COMPANY,
    feature: 'subsidiaries',
    from: 'factory',
    pages: [
      { id: 'own', label: 'Your companies', about: 'Each with its CEO and results' },
      { id: 'buy', label: 'Take over', about: 'Companies that you could buy' },
      { id: 'shares', label: 'Your shares in others', about: 'Parts of companies that you hold' },
    ],
  },
  {
    id: 'materials',
    label: 'Materials',
    about: 'What your plants use up',
    worlds: COMPANY,
    feature: 'materials',
    from: 'factory',
    pages: [
      { id: 'needs', label: 'What you need', about: 'Where it comes from, prices and contracts' },
      { id: 'mines', label: 'Mines & farms', about: 'Sources of your own' },
    ],
  },
  { id: 'companies', label: 'Companies', about: 'Look up any company: products, boss, contracts, history', worlds: EVERYWHERE },
  {
    id: 'news',
    label: 'News',
    about: 'What moves the market',
    worlds: EVERYWHERE,
    pages: [
      { id: 'now', label: 'Now', about: 'News that count right now' },
      { id: 'early', label: 'Heard early', about: 'Stories that your analysts heard first', feature: 'newsAnalysts', worlds: FIRM },
      { id: 'past', label: 'Earlier', about: 'Everything that happened before' },
    ],
  },
  { id: 'wiki', label: 'Wiki', about: 'Explains everything in the game', worlds: EVERYWHERE },
] as const satisfies readonly TabDefinition[]

/** A section of the game, for whatever sends the player there. */
export type TabId = (typeof TABS)[number]['id']

/** The subtabs of one tab. */
export type PageId<Tab extends TabId> =
  Extract<(typeof TABS)[number], { id: Tab }> extends { pages: readonly { id: infer Page }[] } ? Page & string : never

/** An exact place in the game: a tab, and one of its own subtabs if it has some. */
export type Destination = { [Tab in TabId]: { tab: Tab; page?: PageId<Tab> } }[TabId]
