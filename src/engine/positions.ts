import type {
  AccountState,
  AssetId,
  DeskPosition,
  DeskState,
  GameState,
  Holding,
  StaffMember,
} from '../types/game'

/**
 * Which shares of an account a trader looks after. The shares themselves are
 * normal holdings, so dividends, net worth and everything else need not know.
 */

type HasPositions = { desk: Pick<DeskState, 'positions'> }

/** Taking fractions apart leaves crumbs. Anything smaller is not a share. */
export const SHARE_ROUNDING = 1e-9

export const createDeskState = (): DeskState => ({ looks: {}, runs: {}, positions: [], sold: {}, turnedDown: {}, quiet: {}, trades: [] })

/**
 * Open trades of a trader with the money they work with now. Someone on loan to a client
 * leaves their trades for the firm as they are, and looks after them again once they are back.
 */
export const getPositions = (
  state: HasPositions,
  { id, accountId }: Pick<StaffMember, 'id' | 'accountId'>,
): DeskPosition[] =>
  state.desk.positions.filter((p) => p.traderId === id && p.accountId === accountId)

/** The player's own part of a holding: what no trader looks after. */
export function getFreeHolding(
  state: HasPositions,
  account: AccountState,
  assetId: AssetId,
): Holding | undefined {
  const held = account.holdings[assetId]
  if (!held) return undefined
  let { shares, costBasis } = held
  let isShared = false
  for (const position of state.desk.positions) {
    if (position.accountId !== account.id || position.assetId !== assetId) continue
    shares -= position.shares
    costBasis -= position.costBasis
    isShared = true
  }
  if (!isShared) return held
  return shares > SHARE_ROUNDING ? { shares, costBasis: Math.max(0, costBasis) } : undefined
}

/** Cash paid for all shares of a holding, with the clumsy orders that only the trades know of. */
export function getPaid(state: HasPositions, account: AccountState, assetId: AssetId): number {
  const own = state.desk.positions.filter((p) => p.accountId === account.id && p.assetId === assetId)
  return own.reduce((sum, { costBasis }) => sum + costBasis, getFreeHolding(state, account, assetId)?.costBasis ?? 0)
}

/** Hands all shares of a trader to the player, and ends what they were thinking about. */
export const releasePositions = (state: GameState, traderId: string): GameState => ({
  ...state,
  desk: {
    ...state.desk,
    looks: Object.fromEntries(Object.entries(state.desk.looks).filter(([id]) => id !== traderId)),
    ...(state.desk.sideLooks && { sideLooks: Object.fromEntries(Object.entries(state.desk.sideLooks).filter(([id]) => id !== traderId)) }),
    positions: state.desk.positions.filter((position) => position.traderId !== traderId),
    sold: Object.fromEntries(Object.entries(state.desk.sold).filter(([id]) => id !== traderId)),
    turnedDown: Object.fromEntries(Object.entries(state.desk.turnedDown).filter(([id]) => id !== traderId)),
    quiet: Object.fromEntries(Object.entries(state.desk.quiet).filter(([id]) => id !== traderId)),
  },
})
