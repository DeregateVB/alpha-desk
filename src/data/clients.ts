import { lasts } from './pace'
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
    size: 0.75,
    days: lasts('medium', 0.5),
    minReputation: 0,
    terms: { minGain: 0.03 },
    fee: 0.05,
    gainShare: 0.2,
  },
  {
    id: 'saver',
    name: 'Careful saver',
    description: 'Has saved for decades and sleeps badly. Wants a little more than the bank pays.',
    size: 1.5,
    days: lasts('medium', 0.75),
    minReputation: 0,
    terms: { minGain: 0.1, maxLoss: 0.1 },
    fee: 0.04,
    gainShare: 0.2,
  },
  {
    id: 'founder',
    name: 'Young founder',
    description: 'Just sold a company and wants to see it grow. Does not mind a bumpy ride.',
    size: 1,
    days: lasts('medium'),
    minReputation: 0,
    terms: { minGain: 0.25 },
    fee: 0,
    gainShare: 0.45,
  },
  {
    id: 'fan',
    name: 'Fan of one industry',
    description: 'Believes in one industry and nothing else. A specialist does best here.',
    size: 1.25,
    days: lasts('medium', 0.9),
    isSectorOnly: true,
    minReputation: 2,
    terms: { minGain: 0.18 },
    fee: 0.03,
    gainShare: 0.3,
  },
  {
    id: 'skeptic',
    name: 'Sceptic',
    description: 'Says that nobody beats the index fund. Pays well to be proven wrong, but not for a smaller loss.',
    size: 1.5,
    days: lasts('medium'),
    minReputation: 4,
    terms: { minGain: 0.1, beatMarket: true },
    fee: 0.05,
    gainShare: 0.25,
  },
  {
    id: 'foundation',
    name: 'Local foundation',
    description: 'Pays for school trips from what the money earns. Losses would be in the paper.',
    size: 2.5,
    days: lasts('medium', 1.5),
    minReputation: 10,
    terms: { minGain: 0.2, maxLoss: 0.12 },
    fee: 0.04,
    gainShare: 0.15,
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
  'Ashcombe', 'Bellwether', 'Blackmere', 'Bramford', 'Calloway', 'Carrow', 'Cavendish', 'Colborne',
  'Dunmore', 'Eastlake', 'Elsinore', 'Farrow', 'Fairbairn', 'Glenister', 'Greycourt', 'Hallström',
  'Harcastle', 'Highmoor', 'Holbeck', 'Ilves', 'Karras', 'Kingsley', 'Lachlan', 'Langford',
  'Lorimer', 'Mayhew', 'Merriweather', 'Montclair', 'Northcott', 'Orlov', 'Ormond', 'Pemberton',
  'Pryce', 'Ravenel', 'Redgrave', 'Rookwood', 'Saltmarsh', 'Sedgwick', 'Silverton', 'Sterling',
  'Tennant', 'Tremaine', 'Valcourt', 'Verne', 'Wetherby', 'Winslow', 'Wrenfield', 'Yarrow',
]
