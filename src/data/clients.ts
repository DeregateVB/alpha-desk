import type { ClientType } from '../types/game'

/**
 * People who give the firm money for a while. Each wants something else, so another
 * trader is right for each. One can be deleted at any time: a running job of a deleted
 * kind ends without pay.
 */
export const CLIENT_TYPES: readonly ClientType[] = [
  {
    id: 'neighbour',
    name: 'Neighbour',
    description: 'Lives next door and wants to give your people a chance. Not much money, but patient.',
    money: 15_000,
    days: 120,
    minReputation: 0,
    terms: { minGain: 0 },
    fee: 0.03,
    gainShare: 0.1,
  },
  {
    id: 'saver',
    name: 'Careful saver',
    description: 'Has saved for decades and sleeps badly. Wants a little more than the bank pays.',
    money: 75_000,
    days: 180,
    minReputation: 0,
    terms: { minGain: 0.01, maxLoss: 0.06 },
    fee: 0.015,
    gainShare: 0.05,
  },
  {
    id: 'founder',
    name: 'Young founder',
    description: 'Just sold a company and wants to see it grow. Does not mind a bumpy ride.',
    money: 50_000,
    days: 240,
    minReputation: 0,
    terms: { minGain: 0.05 },
    fee: 0,
    gainShare: 0.3,
  },
  {
    id: 'fan',
    name: 'Fan of one industry',
    description: 'Believes in one industry and nothing else. A specialist does best here.',
    money: 60_000,
    days: 210,
    isSectorOnly: true,
    minReputation: 2,
    terms: { minGain: 0.02 },
    fee: 0.01,
    gainShare: 0.15,
  },
  {
    id: 'skeptic',
    name: 'Sceptic',
    description: 'Says that nobody beats the index fund. Pays well to be proven wrong.',
    money: 75_000,
    days: 240,
    minReputation: 4,
    terms: { minGain: 0, beatMarket: true },
    fee: 0.02,
    gainShare: 0.1,
  },
  {
    id: 'foundation',
    name: 'Local foundation',
    description: 'Pays for school trips from what the money earns. Losses would be in the paper.',
    money: 150_000,
    days: 360,
    minReputation: 10,
    terms: { minGain: 0.03, maxLoss: 0.08 },
    fee: 0.02,
    gainShare: 0.05,
  },
]

export const CLIENT_TYPES_BY_ID: ReadonlyMap<string, ClientType> = new Map(
  CLIENT_TYPES.map((type) => [type.id, type]),
)

/** Made-up family names. */
export const CLIENT_NAMES: readonly string[] = [
  'Aldermoor', 'Brask', 'Corvin', 'Dahlquist', 'Emberley', 'Fenwick', 'Garrow', 'Hollis',
  'Ivarsen', 'Jessop', 'Kestrel', 'Lindqvist', 'Marlowe', 'Nettlefold', 'Oakes', 'Pellegrin',
  'Quill', 'Rosendahl', 'Stavros', 'Thornbury', 'Umber', 'Vandermeer', 'Wexley', 'Zeller',
]
