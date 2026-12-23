/** What the player reads about how a trader works. Only words: the curves decide. */
export interface TraderStyle {
  /** From this skill on, on the current assignment. */
  minSkill: number
  name: string
  description: string
}

/** Lowest first. Add or delete steps freely. Keep the words true to `skillCurves.ts`. */
export const TRADER_STYLES: readonly [TraderStyle, ...TraderStyle[]] = [
  { minSkill: 0, name: 'Gambler', description: 'Runs after whatever just went up and misses most chances.' },
  { minSkill: 10, name: 'Rookie', description: 'Often chases a rise or panics after a fall.' },
  { minSkill: 20, name: 'Learner', description: 'Finds some good trades, but still falls for hype.' },
  { minSkill: 30, name: 'Solid', description: 'Falls for hype now and then. Right about as often as wrong.' },
  { minSkill: 50, name: 'Professional', description: 'Sees most chances and rarely falls for hype.' },
  { minSkill: 70, name: 'Expert', description: 'Judges prices closely and misses little.' },
  { minSkill: 90, name: 'Master', description: 'Sees almost every chance and is immune to hype.' },
]
