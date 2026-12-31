/**
 * Where companies have their head office, and where people of the firm know their way around.
 * It is one market for the whole Earth, and a region is no market of its own. Append freely.
 * With a new entry some companies and people have another home, but no save breaks.
 */
export interface HomeRegion {
  id: string
  name: string
}

export const HOME_REGIONS: readonly [HomeRegion, ...HomeRegion[]] = [
  { id: 'ny', name: 'New York' },
  { id: 'london', name: 'London' },
  { id: 'frankfurt', name: 'Frankfurt' },
  { id: 'hong_kong', name: 'Hong Kong' },
  { id: 'tokyo', name: 'Tokyo' },
  { id: 'sao_paulo', name: 'São Paulo' },
]
