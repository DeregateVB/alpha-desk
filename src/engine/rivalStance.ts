import { RIVAL_LARGEST_OFFICE } from '../data/config'
import { RIVAL_CROWD_PRESSURE, RIVAL_PRESSURE, RIVAL_STANCES, RIVAL_TIERS, type RivalStanceId } from '../data/rivalStances'
import type { GameState } from '../types/game'
import { FIRM_ID } from './accounts'
import { getCreditRegime, getCrowdingIndex } from './credit'
import { decide, type Leanings } from './decision'
import { getMarket } from './listings'
import { isFeatureOn } from './switches'

/**
 * How a founder reads the times: dear money and crowded holdings speak for care. It is a choice of
 * theirs, so a better founder is more often right. `view` is the game as the rival's firm sees it,
 * so only the rival's own shares count.
 */

export function getRivalPressure(view: GameState): number {
  const { byId } = getMarket(view)
  const crowd = Object.keys(view.accounts[FIRM_ID]?.holdings ?? {}).reduce((most, id) => {
    const def = byId.get(id)
    return def ? Math.max(most, getCrowdingIndex(view, def)) : most
  }, 0)
  return RIVAL_PRESSURE[getCreditRegime(view)] + RIVAL_CROWD_PRESSURE * crowd
}

export function chooseStance(view: GameState, rngState: number, skill: number, nature: Leanings): { rngState: number; stance: RivalStanceId } {
  const pressure = getRivalPressure(view)
  const options = [
    { choice: 'careful' as const, value: pressure - 0.5, scale: 1, leans: { bold: -1 }, isKnown: true },
    { choice: 'bold' as const, value: -pressure - 0.5, scale: 1, leans: { bold: 1 }, isKnown: true },
  ]
  const { rngState: next, picked } = decide(rngState, options, skill, nature)
  return { rngState: next, stance: picked?.choice ?? 'usual' }
}

export const getStance = (id: RivalStanceId | undefined) => RIVAL_STANCES[(isFeatureOn('rivalStance') && id) || 'usual']

/** The highest tier that the firm's worth has reached. */
export const getRivalTier = (worth: number): (typeof RIVAL_TIERS)[number] =>
  RIVAL_TIERS.reduce<(typeof RIVAL_TIERS)[number]>((best, tier) => (worth >= tier.fromWorth ? tier : best), RIVAL_TIERS[0])

export const getLargestOffice = (worth: number): string => (isFeatureOn('rivalStance') ? getRivalTier(worth).office : RIVAL_LARGEST_OFFICE)
