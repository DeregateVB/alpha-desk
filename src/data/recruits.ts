/**
 * New people looking for a job. They are made up when they arrive, so anything
 * here can be changed or deleted at any time without touching a save.
 */

export const FIRST_NAMES: readonly string[] = [
  'Alva', 'Bastian', 'Carmen', 'Dario', 'Elif', 'Femi', 'Greta', 'Hugo', 'Imani', 'Jonas',
  'Keiko', 'Leandro', 'Maren', 'Nils', 'Oksana', 'Pavel', 'Rania', 'Soren', 'Talia', 'Umar',
  'Vera', 'Wanda', 'Xenia', 'Yusuf', 'Zofia',
]

export const LAST_NAMES: readonly string[] = [
  'Abara', 'Brandt', 'Castell', 'Dufresne', 'Ekholm', 'Falk', 'Grigore', 'Hartwig', 'Ivers',
  'Jansky', 'Kowal', 'Lindqvist', 'Moreau', 'Nakata', 'Okoye', 'Petrov', 'Quist', 'Rahimi',
  'Salgado', 'Thorne', 'Ulrich', 'Varga', 'Whitlock', 'Yilmaz', 'Zeller',
]

/** How many are looking for a job at once. */
export const RECRUIT_POOL_SIZE = 4
/** Market days until a free place in the pool is filled. */
export const RECRUIT_ARRIVAL_DAYS = 30
/** Market days until someone finds another job, drawn evenly between the two. */
export const RECRUIT_STAY_DAYS = { min: 180, max: 360 } as const

/** Skills on arrival, drawn evenly between the two. */
export const RECRUIT_PRIMARY_SKILL = { min: 24, max: 50 } as const
export const RECRUIT_OTHER_SKILL = { min: 10, max: 30 } as const

/**
 * How far the best skill can still grow. The top must stay within what the levels
 * can bring, or the potential would be a promise nobody can keep.
 */
export const RECRUIT_GROWTH = { min: 6, max: 54 } as const
/** Above 1, little room to grow is common and a lot of it is rare. */
export const RECRUIT_GROWTH_RARITY = 1.5

/**
 * The price follows from the skill that everyone can see, so it never gives the
 * potential away. `base` is paid at skill 0, and `perSkill` is added at skill 50.
 */
export const RECRUIT_HIRE_COST = { base: 300, perSkill: 1_800, exponent: 4 } as const
export const RECRUIT_SALARY = { base: 4, perSkill: 13, exponent: 3.5 } as const
