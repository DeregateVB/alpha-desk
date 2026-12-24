import { LOGISTICS_FIRM_FEE, SECTION_AREA } from '../data/config'
import { MINES_BY_ID } from '../data/mines'
import { REGIONS_BY_ID } from '../data/regions'
import { SITE_TIERS_BY_ID } from '../data/sites'
import { SITE_UPGRADES_BY_ID } from '../data/siteUpgrades'
import type { AccountId, GameState, GoalArg } from '../types/game'
import { getApplicants, getCeoCandidates } from './candidates'
import { getCrewOptions, getExtensionCost, getLeastSections, getUpgradeCost } from './construction'
import {
  countAllLines,
  getBranch,
  getMainCompany,
  getOpenSections,
  getRetoolCost,
  getSiteBranch,
  getSiteSlots,
  getSiteTier,
  type MainCompany,
} from './factory'
import type { GoalKindDefinition } from './goalKinds'
import { getKeyHireCost, getKeyPeople } from './keyPeople'
import { CEO_ROLE } from './management'
import { getLinesCost } from './linePrice'
import { getMineCost } from './materials'
import { getPlantName } from './plants'
import { getSlotRole } from './regions'
import { getTakeoverOffer } from './subsidiaries'

/** What the player's company can save for. Each entry can be deleted at any time. */

type Read = (
  state: GameState,
  main: MainCompany,
  args: readonly GoalArg[],
) => { label: string; cost: number } | null

const forCompany = (read: Read): GoalKindDefinition => ({
  read: (state: GameState, accountId: AccountId, args: readonly GoalArg[]) => {
    const main = getMainCompany(state)
    return main?.id === accountId ? read(state, main, args) : null
  },
})

const findSite = ({ factory }: MainCompany, siteId: GoalArg | undefined) =>
  factory.sites.find(({ id }) => id === siteId)

export const COMPANY_GOALS = {
  /** Site tier and region. */
  permit: forCompany((_state, _main, [tierId, regionId]) => {
    const tier = SITE_TIERS_BY_ID.get(String(tierId))
    const region = REGIONS_BY_ID.get(String(regionId))
    return tier && region ? { label: `Permit: ${tier.name.toLowerCase()}, ${region.name}`, cost: tier.permitFee } : null
  }),
  /** Site, number of sections and crews. */
  sections: forCompany((state, main, [siteId, count, crews]) => {
    const site = findSite(main, siteId)
    const crew = getCrewOptions().find((option) => option.crews === crews) ?? getCrewOptions()[0]
    if (!site || typeof count !== 'number' || count < getLeastSections(main, site)) return null
    if (count > getOpenSections(site)) return null
    const extra = crew.crews > 1 ? ` with ${crew.crews} crews` : ''
    return {
      label: `${(count * SECTION_AREA).toLocaleString('en-US')} m² more for ${getPlantName(site)}${extra}`,
      cost: getExtensionCost(state, main, site, count, crew),
    }
  }),
  /** Site and number of lines. Also for space that the permit allows and nobody has built yet. */
  lines: forCompany((_state, main, [siteId, count]) => {
    const site = findSite(main, siteId)
    if (!site || typeof count !== 'number' || count < 1) return null
    if (count > getSiteSlots(main.factory, site, getSiteTier(site).area) - countAllLines(site)) return null
    const { line } = getSiteBranch(main.factory, site)
    return { label: `${count} × ${line.name} for ${getPlantName(site)}`, cost: getLinesCost(main.factory, site, count) }
  }),
  /** Site and upgrade. */
  siteUpgrade: forCompany((state, main, [siteId, upgradeId]) => {
    const site = findSite(main, siteId)
    const upgrade = SITE_UPGRADES_BY_ID.get(String(upgradeId))
    if (!site || !upgrade || site.upgrades.includes(upgrade.id)) return null
    return { label: `${upgrade.name} for ${getPlantName(site)}`, cost: getUpgradeCost(state, main, site, upgrade) }
  }),
  /** Site and product. */
  product: forCompany((_state, main, [siteId, productId]) => {
    const site = findSite(main, siteId)
    if (!site) return null
    const branch = getBranch(main.factory, String(productId))
    if (branch.goodId !== productId || getSiteBranch(main.factory, site).goodId === productId) return null
    return { label: `${getPlantName(site)} makes ${branch.name.toLowerCase()}`, cost: getRetoolCost(site, branch) }
  }),
  /** Job, person and plant. */
  person: forCompany((state, main, [slot, personId, siteId]) => {
    if (getKeyPeople(main.factory).some(({ id }) => id === personId)) return null
    const plantId = typeof siteId === 'number' ? siteId : undefined
    const person = getApplicants(state, String(slot), plantId).find(({ id }) => id === personId)
    return person ? { label: `Hire ${person.name}`, cost: getKeyHireCost(person, getSlotRole(String(slot))) } : null
  }),
  /** Company. */
  takeover: forCompany((state, _main, [companyId]) => {
    const offer = getTakeoverOffer(state, String(companyId))
    return offer ? { label: `Take over ${offer.company.name}`, cost: offer.price } : null
  }),
  /** Company and person. */
  ceo: forCompany((state, main, [companyId, personId]) => {
    const candidate = getCeoCandidates(state).find(({ id }) => id === personId)
    const company = Object.hasOwn(state.companies, String(companyId)) ? state.companies[String(companyId)] : undefined
    if (!candidate || !company?.management || company.ownerId !== main.id) return null
    if (Object.values(state.companies).some(({ management }) => management?.ceo.id === personId)) return null
    return { label: `${candidate.name} as CEO of ${company.name}`, cost: getKeyHireCost(candidate, CEO_ROLE) }
  }),
  /** Kind of mine. */
  minePermit: forCompany((_state, { company }, [typeId]) => {
    const type = MINES_BY_ID.get(String(typeId))
    if (!type || company.claims?.some((claim) => claim.typeId === typeId)) return null
    return { label: `Permit: ${type.name.toLowerCase()}`, cost: type.permitFee }
  }),
  /** Permit. */
  mine: forCompany((state, { company }, [claimId]) => {
    const type = MINES_BY_ID.get(company.claims?.find(({ id }) => id === claimId)?.typeId ?? '')
    return type ? { label: `Build: ${type.name.toLowerCase()}`, cost: getMineCost(state, type) } : null
  }),
  logisticsFirm: forCompany((_state, { factory }) =>
    factory.fleet.trucks > 0 ? { label: 'Found a logistics firm', cost: LOGISTICS_FIRM_FEE } : null,
  ),
} satisfies Record<string, GoalKindDefinition>
