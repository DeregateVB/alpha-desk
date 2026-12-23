import type { CompanyId, CompanyState } from '../types/game'

/**
 * Who a company belongs to. Every company works the same way, so a takeover only
 * changes its owner, and everything else about it stays.
 */

/** Owner of the companies that the player runs in detail. Not a company id. */
export const PLAYER_ID = 'player'

type Companies = Readonly<Record<CompanyId, CompanyState>>

/**
 * `main`: the player decides everything. `subsidiary`: it belongs to one of the
 * player's companies, so the player only picks its CEO. `other`: everyone else,
 * including what rivals own.
 */
export type Control = 'main' | 'subsidiary' | 'other'

export function getControl(companies: Companies, id: CompanyId): Control {
  const owners = getOwners(companies, id)
  if (owners.at(-1) !== PLAYER_ID) return 'other'
  return owners.length === 1 ? 'main' : 'subsidiary'
}

/** The owner, then the owner's owner, and so on up. Stops at a circle. */
function getOwners(companies: Companies, id: CompanyId): string[] {
  const owners: string[] = []
  let next = getOwnerId(companies, id)
  while (next !== null && next !== id && !owners.includes(next)) {
    owners.push(next)
    next = getOwnerId(companies, next)
  }
  return owners
}

const getOwnerId = (companies: Companies, id: string): string | null =>
  Object.hasOwn(companies, id) ? (companies[id]?.ownerId ?? null) : null

/** Undefined when it makes no sense, such as a company that would own its own owner. */
export function changeOwner<T extends Companies>(
  companies: T,
  id: CompanyId,
  ownerId: string | null,
): Record<CompanyId, CompanyState> | undefined {
  const company = Object.hasOwn(companies, id) ? companies[id] : undefined
  if (!company || ownerId === id) return undefined
  if (ownerId !== null && ownerId !== PLAYER_ID) {
    if (!Object.hasOwn(companies, ownerId)) return undefined
    if (getOwners(companies, ownerId).includes(id)) return undefined
  }
  return { ...companies, [id]: { ...company, ownerId } }
}

/** For saves: a company with an unknown owner, or one in a circle, becomes independent. */
export function dropBrokenOwners(companies: Companies): Record<CompanyId, CompanyState> {
  let result: Record<CompanyId, CompanyState> = {}
  for (const [id, company] of Object.entries(companies)) {
    result[id] = { ...company, ownerId: null }
  }
  for (const [id, { ownerId }] of Object.entries(companies)) {
    if (ownerId !== null) result = changeOwner(result, id, ownerId) ?? result
  }
  return result
}
