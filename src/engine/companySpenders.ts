import { OFFICER_CASH_SHARE } from '../data/config'
import { REGIONS } from '../data/regions'
import type { GameState } from '../types/game'
import { getMainCompany } from './factory'
import { getCompanyDutyHolder, getMainSite } from './plants'
import { getRegionState, HOME_REGION } from './regions'
import { canDo } from './staffTasks'

/** Someone who may use the company's money without asking, and the most they use at once. */
export interface Spender {
  key: string
  name: string
  purpose: string
  /** Of the cash that nobody saves for. */
  share: number
}

/** A limit and never a target: everyone decides each time whether something is worth it. */
export function getCompanySpenders(state: GameState): Spender[] {
  const main = getMainCompany(state)
  if (!main) return []
  const { factory } = main
  const spenders = REGIONS.flatMap((region): Spender[] => {
    const isHome = region.id === HOME_REGION.id
    const now = getRegionState(factory, region)
    const person = isHome ? getMainSite(factory)?.team.manager : now?.leader
    if (!person) return []
    const { id, name } = person
    const builds = canDo(person, isHome ? 'growHome' : 'orderLines') ? (now?.spending ?? 0) : 0
    return [
      { key: `build:${id}`, name, purpose: 'lines and buildings', share: builds },
      { key: `hire:${id}`, name, purpose: 'new people', share: !isHome && canDo(person, 'fillJobs') ? OFFICER_CASH_SHARE : 0 },
    ]
  })
  const shipper = factory.fleet.limit > 0 ? getCompanyDutyHolder(factory, 'logistics') : null
  if (shipper) spenders.push({ key: 'trucks', name: shipper.person.name, purpose: 'own trucks', share: OFFICER_CASH_SHARE })
  return spenders.filter(({ share }) => share > 0)
}
