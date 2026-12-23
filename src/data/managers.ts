import type { FactoryManager } from '../types/game'

/**
 * Factory managers who can be hired. The wage of a better one rises far slower than
 * what they save in a large factory, but is too much for a small one. Once managers
 * grow and have skill trees, they become a role in `roles.ts`. People who are gone
 * from this list keep their job in a save.
 */
export const MANAGER_CANDIDATES: readonly FactoryManager[] = [
  { id: 'manager-tilda', name: 'Tilda Brock', skill: 6, salaryAnnual: 50_000 },
  { id: 'manager-omar', name: 'Omar Feld', skill: 18, salaryAnnual: 80_000 },
  { id: 'manager-greta', name: 'Greta Lindqvist', skill: 32, salaryAnnual: 140_000 },
  { id: 'manager-raul', name: 'Raul Montero', skill: 50, salaryAnnual: 260_000 },
  { id: 'manager-ines', name: 'Ines Okafor', skill: 70, salaryAnnual: 450_000 },
  { id: 'manager-viktor', name: 'Viktor Hale', skill: 92, salaryAnnual: 800_000 },
]
