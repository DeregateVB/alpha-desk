import { ROLES } from '../../data/roles'
import type { GameState, RuleTarget, StaffAssignment } from '../../types/game'
import { getAssignments } from '../focus'
import { getAssetLabel, getMarket } from '../listings'

/** What somebody or a rule can be put on, as choices of a form. */

export const ROLE_OPTIONS = Object.values(ROLES).map(({ id, plural }) => ({ id, plural }))

export interface AssignmentOption<Target = StaffAssignment> {
  key: string
  label: string
  assignment: Target
}

export interface AssetOptionGroup<Target = StaffAssignment> {
  label: string
  options: readonly AssignmentOption<Target>[]
}

export type RuleTargetGroups = readonly AssetOptionGroup<RuleTarget>[]

/** Built once for each version of the listings, like `getMarket`. */
const assignmentOptions = new WeakMap<GameState['listings'], readonly AssetOptionGroup[]>()

/** Everything a person can be assigned to. The key identifies it in a form. */
export function getAssignmentOptions(state: GameState): readonly AssetOptionGroup[] {
  const known = assignmentOptions.get(state.listings)
  if (known) return known
  const groups = new Map<string, AssignmentOption[]>()
  for (const assignment of getAssignments(state)) {
    const label = getAssignmentGroup(state, assignment)
    const option = {
      key: getAssignmentKey(assignment),
      label: getOptionLabel(state, assignment),
      assignment,
    }
    groups.set(label, [...(groups.get(label) ?? []), option])
  }
  const options = [...groups].map(([label, entries]) => ({ label, options: entries }))
  assignmentOptions.set(state.listings, options)
  return options
}

function getAssignmentGroup(state: GameState, assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'Everything'
    case 'sector':
      return 'A whole industry'
    case 'ticker':
      return getMarket(state).byId.get(assignment.assetId)?.sector ?? 'Other'
  }
}

/** Tickers alone say little in a long list. */
function getOptionLabel(state: GameState, assignment: StaffAssignment): string {
  if (assignment.scope !== 'ticker') return getAssignmentLabel(state, assignment)
  const { ticker, name } = getAssetLabel(state, assignment.assetId)
  return `${ticker}, ${name}`
}

/** Finds the choice again that a form gives back. */
export const findAssetOption = <Target,>(
  groups: readonly AssetOptionGroup<Target>[],
  key: string,
): AssignmentOption<Target> | undefined =>
  groups.flatMap(({ options }) => options).find((option) => option.key === key)

export function getAssignmentKey(assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'macro'
    case 'sector':
      return `sector:${assignment.sector}`
    case 'ticker':
      return `ticker:${assignment.assetId}`
  }
}

export function getAssignmentLabel(state: GameState, assignment: StaffAssignment): string {
  switch (assignment.scope) {
    case 'macro':
      return 'Whole portfolio'
    case 'sector':
      return assignment.sector
    case 'ticker':
      return getAssetLabel(state, assignment.assetId).ticker
  }
}
