import type {
  AccountState,
  AssetId,
  DeskPosition,
  DeskState,
  GameState,
  Holding,
} from '../types/game'

/**
 * Which shares of an account a trader looks after. The shares themselves are
 * normal holdings, so dividends, net worth and everything else need not know.
 */

type HasPositions = { desk: Pick<DeskState, 'positions'> }

/** Taking fractions apart leaves crumbs. Anything smaller is not a share. */
export const SHARE_ROUNDING = 1e-9

export const createDeskState = (): DeskState => ({ positions: [], trades: [] })

export const getPositions = (state: HasPositions, traderId: string): DeskPosition[] =>
  state.desk.positions.filter((position) => position.traderId === traderId)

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

/** Hands all shares of a trader to the player. */
export const releasePositions = (state: GameState, traderId: string): GameState => ({
  ...state,
  desk: {
    ...state.desk,
    positions: state.desk.positions.filter((position) => position.traderId !== traderId),
  },
})
