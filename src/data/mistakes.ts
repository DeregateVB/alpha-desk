import { EYE_SOURCES } from './eyes'

/**
 * What a trader can get wrong about an asset, and what they take from it. The keys are the ids
 * of `SIGNALS` and of the traps in `desk.ts`. Without an entry here, nobody learns from it.
 */
export interface MistakeDefinition {
  /** What it is about, for the list of what someone has learned. */
  name: string
  /** What they say to themselves afterwards. */
  lesson: string
}

export const MISTAKES: Readonly<Record<string, MistakeDefinition>> = {
  hype: { name: 'Chasing a rise', lesson: 'A price that went up a lot does not have to go on' },
  rumour: { name: 'False stories', lesson: 'Ask who told the story first' },
  value: { name: 'What a stock is worth', lesson: 'A low price often has a reason' },
  reports: { name: 'The next report', lesson: 'The last report says little about the next one' },
  market: { name: 'The mood of the market', lesson: 'Good times end' },
  chains: { name: 'What follows from what', lesson: 'Dearer oil soon makes transport dearer, and then everything that is shipped' },
  news: { name: 'What news is worth', lesson: 'Most of the news is in the price already' },
  tips: { name: 'Tips of analysts', lesson: 'Listen to what the analysts say' },
  people: { name: 'Who runs a company', lesson: 'Even an analyst can be wrong about people' },
  bankruptcy: { name: 'Companies in trouble', lesson: 'A cheap stock can still become worthless' },
  contracts: { name: 'Contracts of companies', lesson: 'Look at who a company depends on, and at who depends on it' },
  ...Object.fromEntries(EYE_SOURCES.map(({ id, mistake }) => [id, mistake])),
  outlook: { name: 'Outlooks of companies', lesson: 'An outlook is a hope, and hopes can turn' },
  deals: { name: 'Talk of a sale', lesson: 'Not every talk ends in a sale' },
  income: { name: 'Dividends', lesson: 'Look at what a stock pays' },
}
