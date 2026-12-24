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

export interface TabDefinition {
  id: string
  label: string
  /** Where it shows up. What belongs to nobody, such as the news, is in every world. */
  worlds: readonly WorldId[]
  /** Hidden while this is switched off. */
  feature?: FeatureId
  /** Hidden until the player's company has its first factory. */
  needsFactory?: true
  /** The subtabs in it, in the order of the screen. The first one is where it opens. */
  pages?: readonly { id: string; label: string }[]
}

const FIRM = ['firm'] as const
const COMPANY = ['company'] as const
const EVERYWHERE: readonly WorldId[] = WORLDS.map(({ id }) => id)

/** In the order of the screen. The first tab of a world is the one it opens with. */
export const TABS = [
  { id: 'market', label: 'Market & ETFs', worlds: FIRM },
  {
    id: 'firm',
    label: 'My Firm',
    worlds: FIRM,
    pages: [
      { id: 'goals', label: 'Goals' },
      { id: 'clients', label: 'Clients' },
    ],
  },
  { id: 'gems', label: 'Hidden Gems', worlds: FIRM, feature: 'hiddenGems' },
  { id: 'fund', label: 'My Fund', worlds: FIRM, feature: 'hedgeFund' },
  {
    id: 'staff',
    label: 'Staff',
    worlds: FIRM,
    pages: [
      { id: 'team', label: 'Team' },
      { id: 'trades', label: 'Trades' },
      { id: 'hire', label: 'Hire' },
      { id: 'money', label: 'Money' },
    ],
  },
  { id: 'automation', label: 'Automation', worlds: FIRM, feature: 'automation' },
  { id: 'office', label: 'Office & Gear', worlds: FIRM },
  { id: 'factory', label: 'Production', worlds: COMPANY, feature: 'ownCompany' },
  { id: 'team', label: 'Staff', worlds: COMPANY, feature: 'ownCompany', needsFactory: true },
  { id: 'subsidiaries', label: 'Subsidiaries', worlds: COMPANY, feature: 'subsidiaries', needsFactory: true },
  { id: 'materials', label: 'Materials', worlds: COMPANY, feature: 'materials', needsFactory: true },
  { id: 'companies', label: 'Companies', worlds: EVERYWHERE },
  { id: 'news', label: 'News', worlds: EVERYWHERE },
  { id: 'wiki', label: 'Wiki', worlds: EVERYWHERE },
] as const satisfies readonly TabDefinition[]

/** A section of the game, for whatever sends the player there. */
export type TabId = (typeof TABS)[number]['id']

/** The subtabs of one tab. */
export type PageId<Tab extends TabId> =
  Extract<(typeof TABS)[number], { id: Tab }> extends { pages: readonly { id: infer Page }[] } ? Page : never

/** An exact place in the game: a tab, and one of its own subtabs if it has some. */
export type Destination = { [Tab in TabId]: { tab: Tab; page?: PageId<Tab> } }[TabId]
