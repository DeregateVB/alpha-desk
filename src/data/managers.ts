import type { PersonGrade } from '../types/game'

/**
 * How good the factory managers are who can be hired. Who they are is made up anew in each
 * game (`candidates.ts`). The wage of a better one rises far slower than what they save in a
 * large factory, but is too much for a small one. Never rename an id, because saves use it.
 */
export const MANAGER_GRADES: readonly PersonGrade[] = [
  { id: 'manager-tilda', skill: 6, salaryAnnual: 50_000 },
  { id: 'manager-omar', skill: 18, salaryAnnual: 80_000 },
  { id: 'manager-greta', skill: 32, salaryAnnual: 140_000 },
  { id: 'manager-raul', skill: 50, salaryAnnual: 260_000 },
  { id: 'manager-ines', skill: 70, salaryAnnual: 450_000 },
  { id: 'manager-viktor', skill: 92, salaryAnnual: 800_000 },
]
