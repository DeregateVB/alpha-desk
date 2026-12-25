import { hireModel } from '../balance/grades'
import { expect, test } from 'vitest'
import { PERSONAL_ITEMS } from '../src/data/items'
import { KEY_POSTS } from '../src/data/keyPeople'
import { MANAGEMENT_POSTS } from '../src/data/management'
import { OFFICE_TIERS } from '../src/data/offices'
import { ROLES } from '../src/data/roles'
import { SKILL_LINES } from '../src/data/skillLines'
import { SKILL_STEPS, SKILL_TREES } from '../src/data/skillTrees'
import { TRAITS } from '../src/data/traits'
import {
  learnSkill,
  resetSkillBranch,
  setNewLearnAlone,
  setRoleSkillPlan,
  setSkillPlan,
  type ActionResult,
} from '../src/engine/actions'
import { getXpToNextLevel } from '../src/engine/experience'
import { CEO_ROLE } from '../src/engine/management'
import { MANAGER_SLOT } from '../src/engine/keyPeople'
import { BASE_MODIFIERS, getModifiers } from '../src/engine/modifiers'
import { getSalary } from '../src/engine/person'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getBonusViews } from '../src/engine/selectors'
import { canLearn, getNextSteps, getOwnPath, getPaths, getPointsIn, getSkillPoints, getSkillTree } from '../src/engine/skillTree'
import { stackMults } from '../src/engine/stacking'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, Perk, PersonModifiers, StaffMember } from '../src/types/game'
import { runDays } from './helpers'
import saveV4 from './save-v4.json'

const MINA = 'trader-mina-park'
const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const start = (level: number): GameState => {
  // Without the plan that everybody starts with.
  const state = unwrap(setSkillPlan(unwrap(hireModel(createInitialState(1), MINA)), MINA, []))
  return { ...state, staff: state.staff.map((member) => ({ ...member, level })) }
}
const first = (state: GameState): StaffMember => {
  const [member] = state.staff
  if (!member) throw new Error('Nobody here')
  return member
}
const [one, two] = getSkillTree('trader').branches
if (!one || !two) throw new Error('The trader tree needs two branches')

test('every role has a sound tree', () => {
  const posts = [...KEY_POSTS, ...MANAGEMENT_POSTS]
  const jobs = [MANAGER_SLOT, CEO_ROLE, ...posts.map(({ id }) => id)]
  for (const role of [...Object.keys(ROLES), ...jobs]) {
    const { branches } = getSkillTree(role)
    expect(branches.length, role).toBeGreaterThan(1)
    expect(new Set(branches.map(({ id }) => id)).size).toBe(branches.length)
    for (const { steps } of branches) expect(steps.length).toBeGreaterThan(0)
  }
  for (const { id, cost, modifiers, leanings, sees, ...others } of SKILL_STEPS) {
    expect(cost).toBeGreaterThan(0)
    const { firmModifiers, factoryModifiers, companyModifiers } = others
    const effects = { ...modifiers, ...firmModifiers, ...factoryModifiers, ...companyModifiers, ...leanings, ...sees }
    expect(Object.keys(effects).length, id).toBeGreaterThan(0)
  }
})

/** Bonuses of a person that only count in some jobs. All others count for everyone in the office. */
const ONLY_FOR: Readonly<Partial<Record<keyof PersonModifiers, readonly string[]>>> = {
  bookLimitMult: ['trader', 'dealmaker'],
  positionShareMult: ['trader'],
  temptationMult: ['trader', 'deskLeader'],
  slipMult: ['trader'],
  researchMult: ['analyst'],
  newsMult: ['analyst'],
  scoutMult: ['analyst'],
  macroFocusMult: ['trader', 'analyst'],
  sectorFocusMult: ['trader', 'analyst'],
  tickerFocusMult: ['trader', 'analyst'],
  cautionMult: ['riskOfficer'],
  stopDaysMult: ['riskOfficer'],
  cleaningMult: ['officeManager'],
  hostMult: ['officeManager'],
  breakMult: ['officeManager'],
  rentMult: ['officeManager'],
  findDealMult: ['dealmaker'],
  earlyDealMult: ['dealmaker'],
  haggleMult: ['dealmaker'],
  machineMult: ['systemsEngineer'],
  careMult: ['systemsEngineer'],
  testMult: ['systemsEngineer'],
  meetMult: ['clientManager'],
  dealMult: ['clientManager'],
  patienceMult: ['clientManager'],
  inviteMult: ['hrManager'],
  insightMult: ['hrManager', 'hiring'],
  backingMult: ['deskLeader'],
  coachingMult: ['deskLeader', 'analyst', 'riskOfficer', 'hrManager'],
  reviewMult: ['deskLeader', 'analyst', 'riskOfficer'],
  watchMult: ['riskOfficer'],
  crisisMult: ['riskOfficer'],
  bondMult: ['analyst'],
  digMult: ['analyst'],
}
/** What still counts for someone in a company. */
const EVERYWHERE: readonly string[] = ['xpMult', 'salaryMult', 'insightMult']

test('no skill, item or perk has an effect that its job cannot use', () => {
  const inOffice = Object.keys(ROLES)
  const allJobs = Object.keys(SKILL_TREES)
  const owners: [Perk, readonly string[]][] = [
    ...allJobs.flatMap((job) => getSkillTree(job).branches.flatMap(({ steps }) => steps.map((step): [Perk, string[]] => [step, [job]]))),
    ...SKILL_LINES.flatMap(({ steps, roles }) => steps.map((step): [Perk, readonly string[]] => [{ ...step, kind: 'line' }, roles])),
    ...PERSONAL_ITEMS.map((item): [Perk, readonly string[]] => [item, item.roles ?? inOffice]),
    ...TRAITS.map((trait): [Perk, readonly string[]] => [trait, trait.roles ?? allJobs]),
  ]
  const useless = owners.flatMap(([{ id, modifiers, firmModifiers, factoryModifiers, companyModifiers }, jobs]) =>
    jobs.flatMap((job) => {
      const office = inOffice.includes(job)
      const inCompany = job === CEO_ROLE || MANAGEMENT_POSTS.some((post) => post.id === job)
      const wrong = (Object.keys(modifiers) as (keyof PersonModifiers)[]).filter((key) => {
        const jobsFor = ONLY_FOR[key]
        return (jobsFor && !jobsFor.includes(job)) || (!office && !EVERYWHERE.includes(key))
      })
      if (firmModifiers && !office) wrong.push('firmModifiers' as never)
      if (factoryModifiers && (office || inCompany)) wrong.push('factoryModifiers' as never)
      if (companyModifiers && !inCompany) wrong.push('companyModifiers' as never)
      return wrong.map((key) => `${id} for ${job}: ${key}`)
    }),
  )
  expect(useless).toEqual([])
})

test('every bonus of the firm has a name that the player sees', () => {
  expect(getBonusViews(BASE_MODIFIERS)).toHaveLength(Object.keys(BASE_MODIFIERS).length)
})

test('a step that moved to another job gives its points back on load', () => {
  const [member] = getJobSeekers(createInitialState(1)).filter(({ person }) => person.role === 'officeManager')
  const staff = [{ ...createStaffMember(member!.person), perks: ['hr-reads-the-room', 'office-spotless'] }]
  const saved = JSON.parse(JSON.stringify({ ...createInitialState(1), staff }))
  expect(first(migrateSave(saved)!).perks).toEqual(['office-spotless'])
})

test('steps cost points and are learned in order', () => {
  expect(learnSkill(start(1), MINA, one.id).ok).toBe(false)
  const state = unwrap(learnSkill(start(3), MINA, one.id))
  expect(first(state).perks).toEqual([one.steps[0]?.id])
  expect(getSkillPoints(first(state))).toEqual({ free: 1, total: 2 })
  // The second step costs two points.
  expect(learnSkill(state, MINA, one.id).ok).toBe(false)
  expect(learnSkill(state, MINA, 'no-such-branch').ok).toBe(false)
})

test('a plan spends points when they come, one branch after the other', () => {
  const planned = unwrap(setSkillPlan(start(1), MINA, [two.id, one.id]))
  // Enough experience for level 2 at once.
  const state = runDays({ ...planned, staff: [{ ...first(planned), xp: getXpToNextLevel(1) - 0.5 }] }, 2)
  expect(first(state).level).toBe(2)
  expect(first(state).perks).toEqual([two.steps[0]?.id])

  const veteran = first(unwrap(setSkillPlan(start(10), MINA, [two.id, one.id])))
  const ordinary = getOwnPath(first(planned), two).filter(({ isMastery }) => !isMastery).map(({ id }) => id)
  // The mastery waits until both branches have all their ordinary steps.
  expect(veteran.perks.slice(0, ordinary.length)).toEqual(ordinary)
  expect(getPointsIn(veteran, one)).toBeGreaterThan(0)
})

test('a plan for a role also counts for people hired later', () => {
  let state = unwrap(setRoleSkillPlan(start(2), 'trader', [one.id]))
  expect(first(state).perks).toHaveLength(1)
  state = { ...state, office: { ...state.office, tierId: OFFICE_TIERS.at(-1)?.id ?? '' } }
  state = unwrap(hireModel(state, 'trader-tomas-reyes'))
  state = unwrap(hireModel(state, 'analyst-omar-haddad'))
  expect(state.staff.map(({ skillPlan }) => skillPlan)).toEqual([
    [one.id],
    [one.id],
    [],
  ])
})

test('the player spends the points, until people should learn alone', () => {
  const planOf = (state: GameState) => first(unwrap(hireModel(state, MINA))).skillPlan
  const fresh = createInitialState(1)
  const usual = [one.id, two.id]
  expect(planOf(fresh)).toEqual([])
  const alone = unwrap(setNewLearnAlone(fresh, true))
  expect(planOf(alone)).toEqual(usual)
  // The plan for a role comes first, whatever the others do.
  expect(planOf(unwrap(setRoleSkillPlan(alone, 'trader', [two.id])))).toEqual([two.id])
  expect(migrateSave(JSON.parse(JSON.stringify(alone)))?.newLearnAlone).toBe(true)

  expect(canLearn(first(start(3)))).toBe(true)
  expect(canLearn(first(unwrap(setSkillPlan(start(3), MINA, usual))))).toBe(false)
})

test('an older save keeps only plans that somebody picked', () => {
  const planAfter = (plan: string[], more: object = {}) => {
    const saved = JSON.parse(JSON.stringify(unwrap(setSkillPlan(start(5), MINA, plan))))
    return first(migrateSave({ ...saved, ...more, saveVersion: 7 })!)
  }
  const usual = [one.id, two.id]
  expect(planAfter(usual).skillPlan).toEqual([])
  expect(planAfter(usual).perks.length).toBeGreaterThan(0)
  expect(planAfter([two.id]).skillPlan).toEqual([two.id])
  expect(planAfter(usual, { skillPlans: { trader: usual } }).skillPlan).toEqual(usual)
})

test('a reset costs a lot, gives the points back and stops the plan', () => {
  const state = unwrap(setSkillPlan(start(4), MINA, [one.id]))
  const { cash } = state.accounts.firm
  const reset = unwrap(resetSkillBranch(state, MINA, one.id))
  expect(cash - reset.accounts.firm.cash).toBeCloseTo(3 * 30 * first(state).salaryPerMinute)
  expect(first(reset)).toMatchObject({ perks: [], skillPlan: [] })
  expect(getSkillPoints(first(reset)).free).toBe(3)
  expect(resetSkillBranch(reset, MINA, one.id).ok).toBe(false)

  const { firm } = state.accounts
  const poor = { ...state, accounts: { ...state.accounts, firm: { ...firm, cash: 1 } } }
  expect(resetSkillBranch(poor, MINA, one.id).ok).toBe(false)
})

test('firm bonuses of a perk count only while the person works', () => {
  const step = SKILL_STEPS.find(({ firmModifiers }) => firmModifiers?.feeMult)
  if (!step) throw new Error('No step lowers fees')
  const state = start(1)
  const expert = { ...first(state), perks: [step.id] }
  const fee = (member: StaffMember) => getModifiers({ ...state, staff: [member] }).feeMult
  const both = stackMults([fee(first(state)), step.firmModifiers?.feeMult ?? 0])
  expect(fee(expert)).toBeCloseTo(both)
  expect(fee({ ...expert, resting: true })).toBe(1)
})

test('saves keep trees and plans, and lose steps that are gone', () => {
  const state = unwrap(setRoleSkillPlan(start(4), 'trader', [one.id]))
  const reload = (s: GameState) => migrateSave(JSON.parse(JSON.stringify(s)))
  const loaded = reload(state)
  expect(loaded && first(loaded)).toEqual(first(state))
  expect(loaded?.skillPlans.trader).toEqual([one.id])

  const broken = { ...first(state), perks: ['gone'], skillPlan: ['gone', two.id] }
  const mended = reload({ ...state, staff: [broken] })
  expect(mended && first(mended)).toMatchObject({ perks: [], skillPlan: [two.id] })
  expect(mended && getSkillPoints(first(mended)).free).toBe(3)
  expect(mended && getSalary(first(mended))).toBe(broken.salaryPerMinute)
})

test('people in old saves get the points of their level', () => {
  for (const member of migrateSave(saveV4)?.staff ?? []) {
    expect(getSkillPoints(member).free).toBe(member.level - 1)
  }
})

test('at a fork a person learns only one of the ways', () => {
  const branches = Object.values(SKILL_TREES).flatMap((tree) => tree.branches)
  for (const branch of [...branches, ...SKILL_LINES]) {
    // Every way costs the same, so that points never depend on the choice.
    const prices = getPaths(branch).map((path) => path.reduce((sum, { cost }) => sum + cost, 0))
    expect(new Set(prices).size, branch.id).toBe(1)
  }
  let state = start(20)
  while (getNextSteps(first(state), one).length === 1) state = unwrap(learnSkill(state, MINA, one.id))
  const [way, other] = getNextSteps(first(state), one)
  if (!way || !other) throw new Error('The first branch needs a fork')
  const taught = unwrap(learnSkill(state, MINA, one.id, other.id))
  expect(first(taught).perks).toContain(other.id)
  expect(learnSkill(taught, MINA, one.id, way.id).ok).toBe(false)
  const next = unwrap(learnSkill(taught, MINA, one.id))
  expect(first(next).perks).not.toContain(way.id)
  // Alone, a person always takes the same way.
  expect(getOwnPath(first(state), one)).toEqual(getOwnPath(first(state), one))
})
