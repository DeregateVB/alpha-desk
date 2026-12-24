/**
 * How well someone knows an industry, in words, from `from` on. They only name what is
 * there and open nothing. One can be added or deleted at any time, except the first.
 */
interface KnowledgeRank {
  from: number
  name: string
}

export const KNOWLEDGE_RANKS: readonly [KnowledgeRank, ...KnowledgeRank[]] = [
  { from: 0, name: 'New to it' },
  { from: 0.15, name: 'Learning the names' },
  { from: 0.3, name: 'Knows their way around' },
  { from: 0.5, name: 'Specialist' },
  { from: 0.7, name: 'Expert' },
  { from: 0.85, name: 'Authority' },
  { from: 0.95, name: 'Living legend' },
]
