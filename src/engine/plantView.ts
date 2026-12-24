import { MAX_STAFF_LEVEL } from '../data/config'
import { KEY_POSTS } from '../data/keyPeople'
import type { FactoryManager, FactorySite, FactoryState, GameState, KeyPerson, KeyPost } from '../types/game'
import { getKeyCandidates, getVisitor } from './candidates'
import { getPlantLeadership, getSiteTier } from './factory'
import { getKeyHireCost, getKeyPersonIn, getKeyPotential, getKeyResetCost, getKeySalary, getSeats, getStartingSalary, MANAGER_SLOT } from './keyPeople'
import {
  getCompanyDutyHolder,
  getDutyHolder,
  getMainSite,
  getPlantLead,
  getPlantName,
  type DutyHolder,
} from './plants'
import { withOneSkill } from './potential'
import { getRegion, getSlotRole } from './regions'
import {
  getItemsView,
  getSkillTreeView,
  getPotentialView,
  getTraitsView,
  type PotentialView,
  type ItemsView,
  type SkillTreeView,
  type TraitsView,
} from './selectors'
import { canStart } from './startHelp'
import { canLearn } from './skillTree'
import { getHandledLines, getLinesOfLeader } from './handledLines'
import { isFeatureOn, onlyOn } from './switches'
import { getXpToNextLevel } from './experience'
import { getTalents } from './talents'
import { getPersonWork, type PersonWork } from './teamWorth'
import { getBornTraits } from './traits'

/** Derived values for the people of the player's factory. Only reads. */

/** One plant with its team. */
export interface PlantView {
  siteId: number
  name: string
  /** What kind of site it is. */
  siteName: string
  regionName: string
  /** Its people help out in plants without a manager. */
  isMain: boolean
  lines: number
  /** Who runs it. Null if nobody does. */
  lead: HolderView | null
  /** What each worker gets done because of the team. 1 = normal. */
  leadership: number
  /** Lines that it runs well with whoever leads it now. Null while that does not matter. */
  handled: number | null
  /** People who can learn something now. */
  learners: number
  /** The manager first. */
  seats: SeatView[]
}

export interface HolderView {
  name: string
  skill: number
  how: DutyHolder['how']
}

/** A job, with whoever has it and who could. */
export interface SeatView {
  /** Both for the actions. No plant: the job serves the whole company. */
  slot: string
  siteId: number | undefined
  name: string
  description: string
  person: KeyPersonView | null
  /** Who does the work now, also if it is not their job. */
  holder: HolderView | null
  candidates: ManagerView[]
  /** Plants that the person could go to, and who would come back from there. */
  moves: { siteId: number; name: string; exchange: string | null }[]
}

export interface ManagerView {
  manager: FactoryManager
  traits: TraitsView
  potential: PotentialView | null
  /** Market days until they are gone. Null if they wait. */
  leavesInDays: number | null
  hireCost: number
  /** What else to know about them. */
  note?: string | null
  status: 'hired' | 'available' | 'tooExpensive'
}

/** Someone who works here, with what they learned. */
export interface KeyPersonView {
  id: string
  name: string
  skill: number
  level: number
  /** Share of the way to the next level. 1 at the highest. */
  progress: number
  /** What changes because of them, compared with nobody in the job. */
  work: PersonWork
  salaryAnnual: number
  traits: TraitsView
  potential: PotentialView | null
  skillTree: SkillTreeView
  personalItems: ItemsView
}

const MANAGER_POST = {
  id: MANAGER_SLOT,
  name: 'Factory manager',
  description:
    'Decides how fast the plant can grow, and does every job below that nobody has. Jobs on the side are done worse. Only a manager at the plant can agree on big orders. Whoever is replaced takes their experience along.',
}

/** Plants that are built. */
export function getPlantViews(state: GameState, factory: FactoryState, cash: number): PlantView[] {
  const mainId = getMainSite(factory)?.id
  const seats = getSeats(factory)
  return factory.sites
    .filter(({ status }) => status === 'open')
    .map((site) => ({
      siteId: site.id,
      name: getPlantName(site),
      siteName: getSiteTier(site).name,
      regionName: getRegion(site).name,
      isMain: site.id === mainId && site.team.manager !== null,
      lines: site.lines,
      lead: viewHolder(getPlantLead(factory, site)),
      leadership: getPlantLeadership(factory, site),
      handled: isFeatureOn('handledLines') ? getHandledLines(factory, site) : null,
      learners: seats.filter(({ siteId, person }) => siteId === site.id && canLearn(person)).length,
      seats: [
        viewSeat(state, factory, cash, MANAGER_POST, getPlantLead(factory, site), site),
        ...onlyOn('job', KEY_POSTS).filter(({ scope }) => scope === 'plant').map((post) => {
          const [duty] = post.duties
          return viewSeat(state, factory, cash, post, duty ? getDutyHolder(factory, site, duty) : null, site)
        }),
      ],
    }))
}

/** Jobs that one person does for all plants. */
export const getCompanySeats = (state: GameState, factory: FactoryState, cash: number): SeatView[] =>
  onlyOn('job', KEY_POSTS).filter(({ scope }) => scope === 'company').map((post) => {
    const [duty] = post.duties
    return viewSeat(state, factory, cash, post, duty ? getCompanyDutyHolder(factory, duty) : null)
  })

export function viewSeat(
  state: GameState,
  factory: FactoryState,
  cash: number,
  { id: slot, name, description }: Pick<KeyPost, 'id' | 'name' | 'description'>,
  holder: DutyHolder | null,
  site?: FactorySite,
): SeatView {
  const person = getKeyPersonIn(factory, slot, site?.id) ?? null
  const visitor = getVisitor(state, slot)
  const others = factory.sites.filter(({ id, status }) => status === 'open' && id !== site?.id)
  return {
    slot,
    siteId: site?.id,
    name,
    description,
    person: person && {
      ...viewKeyPerson(state, person, cash),
      work: getPersonWork(state, slot, site?.id) ?? { worthAnnual: 0, effects: [] },
    },
    holder: viewHolder(holder),
    candidates: [
      ...getTalents(factory, slot).map((talent) => ({
        ...viewCandidate(state, talent, slot, factory, person, cash),
        note: talent.foundBy
          ? `A talent from your workers, found by ${talent.foundBy}`
          : 'Has been with you since the workshop',
      })),
      ...getKeyCandidates(state, slot, site?.id).map((candidate) =>
        viewCandidate(state, candidate, slot, factory, person, cash),
      ),
      ...(visitor ? [viewCandidate(state, visitor.person, slot, factory, person, cash, visitor.leavesInDays)] : []),
    ],
    moves:
      site && person
        ? others.map((other) => ({
            siteId: other.id,
            name: getPlantName(other),
            exchange: getKeyPersonIn(factory, slot, other.id)?.name ?? null,
          }))
        : [],
  }
}

const viewHolder = (holder: DutyHolder | null): HolderView | null =>
  holder && { name: holder.person.name, skill: holder.skill, how: holder.how }

const viewKeyPerson = (state: GameState, person: KeyPerson, cash: number): Omit<KeyPersonView, 'work'> => ({
  salaryAnnual: getKeySalary(person),
  id: person.id,
  name: person.name,
  skill: person.skill,
  level: person.level,
  progress: person.level < MAX_STAFF_LEVEL ? person.xp / getXpToNextLevel(person.level) : 1,
  traits: getTraitsView(state, person),
  potential: getPotentialView(state, person.id, withOneSkill(person)),
  skillTree: getSkillTreeView(person, cash, (branch) => getKeyResetCost(person, branch)),
  personalItems: getItemsView(person),
})

/** A candidate, or how they are by now if they were hired. */
function viewCandidate(
  state: GameState,
  profile: FactoryManager,
  slot: string,
  factory: FactoryState,
  current: KeyPerson | null,
  cash: number,
  leavesInDays: number | null = null,
): ManagerView {
  const role = getSlotRole(slot)
  const hireCost = getKeyHireCost(profile, role)
  const canPay = slot === MANAGER_SLOT ? canStart(factory, 'manager', hireCost, cash) : cash >= hireCost
  const traits = getTraitsView(state, { id: profile.id, role, traits: getBornTraits({ ...profile, role }) })
  const isHired = current?.id === profile.id
  const person = isHired ? current : { ...profile, potential: getKeyPotential(profile) }
  return {
    manager: isHired
      ? { ...current, salaryAnnual: getKeySalary(current) }
      : { ...profile, salaryAnnual: getStartingSalary(profile, role) },
    traits,
    potential: getPotentialView(state, person.id, withOneSkill(person)),
    leavesInDays,
    hireCost,
    status: isHired ? 'hired' : canPay ? 'available' : 'tooExpensive',
    // Everyone new starts at the first level, so replacing somebody costs their experience.
    note:
      slot === MANAGER_SLOT && isFeatureOn('handledLines')
        ? `Runs up to ${Math.floor(getLinesOfLeader(1, profile.skill))} lines well at first`
        : null,
  }
}
