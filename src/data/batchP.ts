// Batch P catalog: raw materials and house rules. Append or delete an entry freely: an unknown id disappears from saves.
import type { PersonalItem, SkillLine, Trait } from '../types/game'
import { mastery, step } from './skillTrees'

export const BATCH_P_TRAITS: readonly Trait[] = [
  { id: 'nose-for-oil', kind: 'trait', rarity: 'uncommon', theme: 'taste', name: 'Nose for Oil', description: 'Grew up next to a refinery, and asks about barrels first.', roles: ['trader'], modifiers: {}, leanings: { goods: 0.8 }, sees: { chains: 12 } },
  { id: 'paper-person', kind: 'trait', rarity: 'common', theme: 'taste', name: 'Paper Person', description: 'Trades companies, not mud. Raw materials bore them.', roles: ['trader'], modifiers: { studyMult: 1.06 }, leanings: { goods: -0.8 }, sees: { chains: -6 } },
  { id: 'field-boots', kind: 'trait', rarity: 'rare', theme: 'taste', name: 'Field Boots', description: 'Knows mines and fields from their own visits.', roles: ['trader'], modifiers: { studyMult: 1.08 }, leanings: { goods: 0.5 }, sees: { chains: 20, news: -4 } },
  { id: 'doubts-every-rule', kind: 'trait', rarity: 'uncommon', theme: 'focus', name: 'Doubts Every Rule', description: 'Looks twice before a rule may trade, and takes their time for it.', roles: ['systemsEngineer'], modifiers: { careMult: 1.18, testMult: 0.92 } },
  { id: 'rule-collector', kind: 'trait', rarity: 'common', theme: 'focus', name: 'Rule Collector', description: 'Always has one more rule to try, and little patience to check it.', roles: ['systemsEngineer'], modifiers: { careMult: 0.92, testMult: 1.18 } },
]

export const BATCH_P_ITEMS: readonly PersonalItem[] = [
  { id: 'jar-of-crude', kind: 'item', rarity: 'common', name: 'Jar of Crude', description: 'From the first delivery that paid.', roles: ['trader'], feat: 'deliveries', goal: 3, modifiers: { studyMult: 1.05 }, sees: { chains: 4 } },
  { id: 'assay-kit', kind: 'item', rarity: 'uncommon', name: 'Assay Kit', description: 'Tells good ore from a good story.', roles: ['trader'], feat: 'deliveries', goal: 10, modifiers: { studyMult: 1.08 }, sees: { chains: 7 } },
  { id: 'harbour-ledger', kind: 'item', rarity: 'rare', name: 'Harbour Ledger', description: 'Who shipped what, and when it got dear.', roles: ['trader'], feat: 'deliveries', goal: 30, modifiers: { studyMult: 1.1, temptationMult: 0.88 }, sees: { chains: 12 } },
  { id: 'red-pen', kind: 'item', rarity: 'common', name: 'Red Pen', description: 'For crossing out rules that do harm.', roles: ['systemsEngineer'], feat: 'ruleWins', goal: 8, modifiers: { careMult: 1.08 } },
  { id: 'rule-book', kind: 'item', rarity: 'uncommon', name: 'Well-Thumbed Rule Book', description: 'Full of notes in the margin.', roles: ['systemsEngineer'], feat: 'ruleWins', goal: 30, modifiers: { careMult: 1.12, testMult: 1.08 } },
  { id: 'glass-stop-button', kind: 'item', rarity: 'rare', name: 'Stop Button under Glass', description: 'Pressed once, at the right moment.', roles: ['systemsEngineer'], feat: 'ruleWins', goal: 100, modifiers: { careMult: 1.22, testMult: 1.1 } },
]

export const BATCH_P_LINES: readonly SkillLine[] = [
  {
    id: 'line-raw-goods',
    name: 'Raw Goods',
    rarity: 'uncommon',
    roles: ['trader'],
    description: 'Follows oil, metal and grain to whoever needs them.',
    steps: [
      step(1, { id: 'line-raw-goods-1', name: 'Raw Goods I', description: 'Follows oil, metal and grain to whoever needs them.', modifiers: { studyMult: 1.03 }, sees: { chains: 4 } }),
      step(2, { id: 'line-raw-goods-2', name: 'Raw Goods II', description: 'A firmer hand at it.', modifiers: { studyMult: 1.03 }, leanings: { goods: 0.4 }, sees: { chains: 5 } }),
      mastery({ id: 'line-raw-goods-3', name: 'Raw Goods III', description: 'Nobody does it better.', modifiers: { studyMult: 1.05 }, sees: { chains: 8 } }),
    ],
  },
  {
    id: 'line-house-rules',
    name: 'House Rules',
    rarity: 'uncommon',
    roles: ['systemsEngineer'],
    description: 'Knows which rule a desk needs, and when it has to go.',
    steps: [
      step(1, { id: 'line-house-rules-1', name: 'House Rules I', description: 'Knows which rule a desk needs, and when it has to go.', modifiers: { careMult: 1.05, testMult: 1.03 } }),
      step(2, { id: 'line-house-rules-2', name: 'House Rules II', description: 'A firmer hand at it.', modifiers: { careMult: 1.06 } }),
      mastery({ id: 'line-house-rules-3', name: 'House Rules III', description: 'Nobody does it better.', modifiers: { careMult: 1.06, testMult: 1.04 } }),
    ],
  },
]
