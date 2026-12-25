import type { BossPost, BossReason } from '../types/game'

/**
 * The jobs below the CEO of a listed company. To add one, append it with a duty that nobody
 * else has. Whatever asks `getBossSkill` for that duty then depends on it. A job can be deleted
 * at any time: the CEO does it on the side.
 */
export const BOSS_POSTS: readonly BossPost[] = [
  {
    id: 'finance',
    name: 'Head of finance',
    description: 'Keeps costs down. A bad one wastes a part of the profit.',
    duty: 'costs',
  },
  {
    id: 'operations',
    name: 'Head of operations',
    description: 'Lets the company grow without trouble, and gets goods to customers on time.',
    duty: 'growth',
  },
  {
    id: 'sales',
    name: 'Head of sales',
    description: 'Wins customers from rivals.',
    duty: 'sales',
  },
  {
    id: 'research',
    name: 'Head of research',
    description: 'Reaches the next quality level with less money.',
    duty: 'research',
  },
]

export const CEO_POST = 'ceo'

/** Why a job changed hands, for the page of the company. Each is what really decided it. */
export const BOSS_REASONS: Readonly<Record<BossReason, string>> = {
  found: 'The job was open',
  better: 'Seemed clearly better',
  famous: 'Had a big name',
  friend: 'They know each other from before',
  fresh: 'It was time for somebody new',
  losses: 'The company lost money',
  strain: 'The company grew faster than its team could handle',
  shrinking: 'Sales were falling',
  left: 'Got a better job',
}

/** Between the first and the last name, so that few people share all of it. */
export const MIDDLE_INITIALS = 'ABCDEFGHJKLMNOPRSTVW'
