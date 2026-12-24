import { OFFICER_CASH_SHARE } from '../data/config'
import { REGIONS } from '../data/regions'
import type { GameState } from '../types/game'
import { getMainCompany } from './factory'
import { getCompanyDutyHolder, getMainSite } from './plants'
import { getRegionState, HOME_REGION } from './regions'
import type { Spender } from './savingsView'
import { canDo } from './staffTasks'

/** `share` is a part of the cash that nobody saves for. */
type Plan = Omit<Spender, 'atMost'> & { share: number }

/** A limit and never a target: everyone decides each time whether something is worth it. */
export function getCompanySpenders(state: GameState, free: number): Spender[] {
  const main = getMainCompany(state)
  if (!main) return []
  const { factory } = main
  const spenders = REGIONS.flatMap((region): Plan[] => {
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
  return spenders.filter(({ share }) => share > 0).map(({ share, ...who }) => ({ ...who, atMost: share * free }))
}
