/** What the player reads about how a trader works. Only words: the curves decide. */
export interface TraderStyle {
  /** From this skill on, on the current assignment. */
  minSkill: number
  name: string
  description: string
}

/** Lowest first. Add or delete steps freely. Keep the words true to `skillCurves.ts`. */
export const TRADER_STYLES: readonly [TraderStyle, ...TraderStyle[]] = [
  { minSkill: 0, name: 'Video Expert', description: 'Watched one video and feels like a genius. Runs after whatever just went up.' },
  { minSkill: 8, name: 'First Semester', description: 'Knows the words, but not what they mean. Often chases a rise or panics after a fall.' },
  { minSkill: 16, name: 'Chart Reader', description: 'Finds some good trades, but still falls for hype.' },
  { minSkill: 25, name: 'Junior', description: 'Thinks before most trades. Hype still works on them now and then.' },
  { minSkill: 35, name: 'Market Hand', description: 'Has seen a few bad days and learned from them. Falls for hype now and then.' },
  { minSkill: 45, name: 'Professional', description: 'Sees most chances, and knows quite well what they do not know.' },
  { minSkill: 57, name: 'Sharp Eye', description: 'Notices what others read past, and rarely falls for hype.' },
  { minSkill: 69, name: 'Strategist', description: 'Thinks a few steps ahead, judges prices closely and misses little.' },
  { minSkill: 80, name: 'Ace', description: 'Is rarely wrong about what matters, and knows when to go big.' },
  { minSkill: 90, name: 'Market Wizard', description: 'Sees almost every chance and is hardly ever fooled. Others ask what they are doing.' },
]
