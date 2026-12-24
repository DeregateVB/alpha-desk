import type { VisitTaskId } from '../types/game'
import { VISIT_COSTS, VISIT_GROWTH, VISIT_RESEARCH } from './config'

/**
 * How heads of a subsidiary help another company of the group. To add a kind, append its
 * task here and in `STAFF_TASKS`, say in `groupVisitStage.ts` what it is worth, and read
 * it with `getVisitHelp`.
 */
export interface VisitKind {
  /** What changes, in the words of the player, and whether it goes up or down. */
  what: string
  sign: 1 | -1
  /** How much the best visitor changes, as a share. */
  most: number
}

export const VISIT_KINDS: Readonly<Record<VisitTaskId, VisitKind>> = {
  costTrick: { what: 'Costs', sign: -1, most: VISIT_COSTS },
  lendTeam: { what: 'Growth it can take', sign: 1, most: VISIT_GROWTH },
  shareKnowHow: { what: 'Speed of research', sign: 1, most: VISIT_RESEARCH },
}
