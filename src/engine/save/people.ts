import { MAX_SKILL, MIN_SKILL } from '../../data/config'
import { PERKS_BY_ID } from '../../data/perks'
import { ROLES } from '../../data/roles'
import { WISHES_BY_ID } from '../../data/wishes'
import type { GameState, Learner, Mind, SkillPlan, StaffPotential } from '../../types/game'
import { createMind } from '../minds'
import { cleanPlan, getSkillTree, getUsualPlan } from '../skillTree'
import { STEP_IDS } from './migrations'
import { complete, toNumber, toRecord, toShare } from './raw'
import type { RawRecord } from './raw'

/** What every person has, wherever they work. */

/** People from before potentials existed keep growing without a limit. */
export function hydratePotential(raw: unknown): StaffPotential | null {
  const { limit, guessAt } = toRecord(raw)
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return null
  return {
    limit: Math.min(MAX_SKILL, Math.max(MIN_SKILL, limit)),
    guessAt: toShare(guessAt, 0.5),
  }
}

/** A step that has moved to the tree of another job gives its points back, so it must not count either. */
export const fitsTree = (id: string, role: string): boolean =>
  !STEP_IDS.has(id) || getSkillTree(role).branches.some(({ steps }) => steps.some((step) => step.id === id))

export const hydratePerks = (raw: unknown): string[] =>
  [...new Set(Array.isArray(raw) ? raw : [])].filter(
    (id): id is string => typeof id === 'string' && PERKS_BY_ID.has(id),
  )

/** Empty when the player wants to decide. Missing for people from before everyone had a plan. */
export const readPlan = (raw: unknown, person: Pick<Learner, 'role' | 'line'>): SkillPlan =>
  Array.isArray(raw) ? cleanPlan(raw, person) : getUsualPlan(person)

export function hydrateSkillPlans(raw: unknown): GameState['skillPlans'] {
  const saved = toRecord(raw)
  const plans: GameState['skillPlans'] = {}
  for (const { id } of Object.values(ROLES)) {
    const raw = saved[id]
    if (!Array.isArray(raw)) continue
    const plan = cleanPlan(raw, { role: id })
    // An empty one is a choice too. One whose branches are all gone is not.
    if (plan.length > 0 || raw.length === 0) plans[id] = plan
  }
  return plans
}

export function hydrateMind({ wishId, trust }: RawRecord): Mind {
  const fresh = createMind()
  return complete<Mind>({
    wishId: typeof wishId === 'string' && WISHES_BY_ID.has(wishId) ? wishId : null,
    trust: Math.min(1, toNumber(trust, fresh.trust, 0)),
  })
}
