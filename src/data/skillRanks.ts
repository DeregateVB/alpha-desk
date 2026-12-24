/**
 * What somebody with this skill is called, for every job without names of its own. Traders have
 * theirs in `traderStyles.ts`. Only words, so entries can be added or deleted at any time.
 */
export interface SkillRank {
  minSkill: number
  name: string
}

/** Lowest first. */
export const SKILL_RANKS: readonly [SkillRank, ...SkillRank[]] = [
  { minSkill: 0, name: 'Newcomer' },
  { minSkill: 10, name: 'Apprentice' },
  { minSkill: 20, name: 'Helping Hand' },
  { minSkill: 30, name: 'Journeyman' },
  { minSkill: 40, name: 'Regular' },
  { minSkill: 50, name: 'Specialist' },
  { minSkill: 60, name: 'Expert' },
  { minSkill: 72, name: 'Ace' },
  { minSkill: 84, name: 'Master' },
  { minSkill: 94, name: 'Living Legend' },
]

export const getSkillRank = (skill: number): SkillRank =>
  SKILL_RANKS.findLast(({ minSkill }) => skill >= minSkill) ?? SKILL_RANKS[0]
