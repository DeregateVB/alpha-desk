import { KEY_POSTS } from './keyPeople'
import { MANAGEMENT_POSTS } from './management'
import { ROLES } from './roles'

/**
 * Groups of jobs for perks, items and lines that several of them can have. They follow
 * from the lists of jobs, so a new job is in the right groups without a change here.
 */

const idsOf = (posts: readonly { id: string }[]): readonly string[] => posts.map(({ id }) => id)

/** Jobs in the office, where output and burnout count. */
export const OFFICE_JOBS: readonly string[] = Object.keys(ROLES)
/** They run whole plants, a leader all those of a region. */
export const LEADING_JOBS: readonly string[] = ['manager', 'leader']
/** The people who run the player's factory. */
export const FACTORY_JOBS: readonly string[] = [...LEADING_JOBS, ...idsOf(KEY_POSTS)]
/** The people who run a subsidiary. */
export const COMPANY_JOBS: readonly string[] = ['ceo', ...idsOf(MANAGEMENT_POSTS)]
