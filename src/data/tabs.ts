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
export type RevealId = 'factory' | 'firstTrade' | 'scout' | 'clients' | 'deals' | 'firstOffice' | 'seating' | 'rooms' | 'teams' | 'firstShares' | 'rivals'

export interface TabDefinition {
  id: string
  label: string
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
  { id: 'overview', label: 'Overview', worlds: FIRM, isOverview: true },
  {
    id: 'depot',
    label: 'Depot',
    worlds: FIRM,
    feature: 'depot',
    from: 'firstShares',
    pages: [
      { id: 'stocks', label: 'By stock' },
      { id: 'traders', label: 'By trader' },
      { id: 'industries', label: 'By industry' },
    ],
  },
  {
    id: 'market',
    label: 'Market',
    worlds: FIRM,
    pages: [
      { id: 'assets', label: 'Stocks & funds' },
      { id: 'gems', label: 'Hidden gems', feature: 'hiddenGems', from: 'scout' },
    ],
  },
  {
    id: 'firm',
    label: 'My Firm',
    worlds: FIRM,
    pages: [
      { id: 'goals', label: 'Goals' },
      { id: 'clients', label: 'Clients', from: 'clients' },
      { id: 'deals', label: 'Deals', feature: 'dealmakers', from: 'deals' },
      { id: 'fund', label: 'My fund', feature: 'hedgeFund', from: 'firstOffice' },
      { id: 'rivals', label: 'Next door', feature: 'rivals', from: 'rivals' },
    ],
  },
  {
    id: 'staff',
    label: 'Staff',
    worlds: FIRM,
    pages: [
      { id: 'team', label: 'Team' },
      { id: 'teams', label: 'Extra teams', feature: 'teams', from: 'teams' },
      { id: 'trades', label: 'Trades' },
      { id: 'hire', label: 'Hire' },
      { id: 'money', label: 'Money' },
    ],
  },
  {
    id: 'automation',
    label: 'Automation',
    worlds: FIRM,
    feature: 'automation',
    from: 'firstTrade',
    pages: [
      { id: 'rules', label: 'Rules' },
      { id: 'add', label: 'Add a rule' },
      { id: 'log', label: 'What they did' },
    ],
  },
  {
    id: 'office',
    label: 'Office & Gear',
    worlds: FIRM,
    pages: [
      { id: 'office', label: 'Office' },
      { id: 'rooms', label: 'Rooms', feature: 'rooms', from: 'rooms' },
      { id: 'gear', label: 'Gear' },
      { id: 'eyes', label: 'Pictures from above', feature: 'eyes', from: 'firstOffice' },
      { id: 'seats', label: 'Who sits together', feature: 'seating', from: 'seating' },
      { id: 'costs', label: 'Costs & bonuses' },
    ],
  },
  { id: 'group', label: 'Overview', worlds: COMPANY, feature: 'ownCompany', from: 'factory', isOverview: true },
  {
    id: 'factory',
    label: 'Production',
    worlds: COMPANY,
    feature: 'ownCompany',
    pages: [
      { id: 'sites', label: 'Sites & lines' },
      { id: 'regions', label: 'Regions & new sites' },
      { id: 'sales', label: 'Products & customers' },
      { id: 'work', label: 'Workers & shipping' },
      { id: 'money', label: 'Money & stock' },
    ],
  },
  {
    id: 'team',
    label: 'Staff',
    worlds: COMPANY,
    feature: 'ownCompany',
    from: 'factory',
    pages: [
      { id: 'people', label: 'Key people' },
      { id: 'plants', label: 'Compare plants' },
      { id: 'workers', label: 'Workers & research' },
    ],
  },
  {
    id: 'subsidiaries',
    label: 'Subsidiaries',
    worlds: COMPANY,
    feature: 'subsidiaries',
    from: 'factory',
    pages: [
      { id: 'own', label: 'Your companies' },
      { id: 'buy', label: 'Take over' },
      { id: 'shares', label: 'Your shares in others' },
    ],
  },
  {
    id: 'materials',
    label: 'Materials',
    worlds: COMPANY,
    feature: 'materials',
    from: 'factory',
    pages: [
      { id: 'needs', label: 'What you need' },
      { id: 'mines', label: 'Mines & farms' },
    ],
  },
  { id: 'companies', label: 'Companies', worlds: EVERYWHERE },
  {
    id: 'news',
    label: 'News',
    worlds: EVERYWHERE,
    pages: [
      { id: 'now', label: 'Now' },
      { id: 'early', label: 'Heard early', feature: 'newsAnalysts', worlds: FIRM },
      { id: 'past', label: 'Earlier' },
    ],
  },
  { id: 'wiki', label: 'Wiki', worlds: EVERYWHERE },
] as const satisfies readonly TabDefinition[]

/** A section of the game, for whatever sends the player there. */
export type TabId = (typeof TABS)[number]['id']

/** The subtabs of one tab. */
export type PageId<Tab extends TabId> =
  Extract<(typeof TABS)[number], { id: Tab }> extends { pages: readonly { id: infer Page }[] } ? Page & string : never

/** An exact place in the game: a tab, and one of its own subtabs if it has some. */
export type Destination = { [Tab in TabId]: { tab: Tab; page?: PageId<Tab> } }[TabId]
