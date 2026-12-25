import type { EyeLevel, EyeSource } from '../types/game'
import { goalPrice } from './money'

/**
 * What the firm can count from above. A new source is one entry here, and it needs companies
 * that no other one shows as well, and another skill to read it. One can be deleted at any time.
 */
export const EYE_SOURCES: readonly EyeSource[] = [
  {
    id: 'shops',
    name: 'Car parks and queues',
    description: 'Counts the customers in front of shops, showrooms and branches. Shows companies that sell to people.',
    shows: 'endProduct',
    skill: 'macroSense',
    buyReason: 'Pictures show many customers',
    sellReason: 'Pictures show few customers',
    looks: ['Long queues', 'Busy', 'As usual', 'Quiet', 'Nearly empty'],
    mistake: { name: 'Pictures of car parks', lesson: 'A full car park is no profit yet, if the team cannot keep up' },
  },
  {
    id: 'harbours',
    name: 'Lorries and harbours',
    description: 'Counts loaded lorries and ships. Shows companies that sell to other companies, such as mines and makers of parts.',
    shows: 'supplies',
    skill: 'quant',
    buyReason: 'Pictures show full lorries',
    sellReason: 'Pictures show empty lorries',
    looks: ['Lorries wait in line', 'Busy', 'As usual', 'Quiet', 'Hardly a lorry'],
    mistake: { name: 'Pictures of lorries', lesson: 'More orders than a plant can handle turn into trouble' },
  },
]

export const EYE_SOURCES_BY_ID: ReadonlyMap<string, EyeSource> = new Map(EYE_SOURCES.map((source) => [source.id, source]))

/**
 * Cheapest first. The player goes up one at a time. Both are for a young firm: the first comes soon
 * after the first office, the second while saving for the large ones. Larger ones can follow at the end.
 */
export const EYE_LEVELS: readonly [EyeLevel, ...EyeLevel[]] = [
  {
    name: 'Bought pictures',
    description: 'Somebody else owns the satellite and sends what it saw.',
    cost: goalPrice('first', 'medium', 3),
    fields: 1,
    reports: 1,
    upkeepPerMinute: 30,
  },
  {
    name: 'Time on a satellite',
    description: 'Now and then it turns and looks where you want.',
    cost: goalPrice('small', 'long'),
    fields: 2,
    reports: 2,
    upkeepPerMinute: 300,
  },
]
