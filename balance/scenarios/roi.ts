import { MASTER_LEVEL } from '../../src/data/config'
import { PROMOTIONS } from '../../src/data/promotions'
import { INTERNS } from '../../src/data/traders'
import { promoteStaff, setRuleStewardOn } from '../../src/engine/actions'
import { createStaffMember } from '../../src/engine/staffMember'
import { hashText } from '../../src/engine/rng'
import type { GameState, StaffMember, StaffRole } from '../../src/types/game'
import { beats } from '../checks'
import { gain, returnPerYear, worth, worstFall } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import { createAt } from '../stations'
import { getTestPlayer } from '../testPlayers'
import type { Scenario, Variant } from '../types'
import { teamGain, teamHandled, withTeam } from './extraTeam'

/**
 * Long checks of what seniority is worth. Too slow for every merge, so they are only played by
 * name, best with `--checkpoint`. See `docs/tools.md`, "Long runs in pieces".
 */

const OFFICERS: readonly StaffRole[] = ['riskOfficer', 'officeManager', 'hrManager', 'deskLeader']
/** Far past 99 in both: what a very old hand has. */
const MASTER = { skill: 200, level: 260 }
const USUAL = { skill: MASTER_LEVEL, level: MASTER_LEVEL }
const RANKS = [
  { id: 'at-99', name: 'at 99', ...USUAL },
  { id: 'master', name: 'masters', ...MASTER },
]
const HOURS = 100
const { play } = getTestPlayer('min-maxer')

const officer = (role: StaffRole, { skill, level }: { skill: number; level: number }): StaffMember => ({
  ...createTestPerson(role, skill),
  level,
})

const masterOfficers: Scenario = {
  id: 'roi-officers',
  question: 'What are master officers worth next to ones at 99?',
  setup: `Firm after ${HOURS} hours. Its risk officer, office manager, HR manager and desk leader are swapped for ones at skill 99 or ${MASTER.skill} (level ${MASTER.level}), who draw no wage.`,
  years: 14,
  games: 8,
  variants: RANKS.map((rank): Variant => ({
    id: rank.id,
    label: `Officers ${rank.name}`,
    create: (seed) => {
      const state = createAt(HOURS)(seed)
      const staff = state.staff.filter(({ role }) => !OFFICERS.includes(role))
      return withStaff({ ...state, staff }, ...OFFICERS.map((role) => officer(role, rank)))
    },
    player: play,
  })),
  measures: [worth, gain, worstFall],
  checks: [],
}

/** The chief hires during three hours before the game starts, at the rank that is tested. */
const chiefFirm = ({ skill, level }: (typeof RANKS)[number]) => (seed: number): GameState => {
  const state = createAt(HOURS)(seed)
  const made = withTeam({ ...state, teams: { ...state.teams, rngState: hashText(`teams-${seed}`) } }, skill, 3 * 3600)
  const chiefId = made.teams.list[0]?.chiefId
  return { ...made, staff: made.staff.map((member) => (member.id === chiefId ? { ...member, level } : member)) }
}

const masterChiefs: Scenario = {
  id: 'roi-chiefs',
  question: 'What is a master chief worth next to one at 99?',
  setup: `Firm after ${HOURS} hours with an extra team. Its chief has skill 99 or ${MASTER.skill}, and hired its people. The price of the place is not counted.`,
  years: 4,
  games: 12,
  variants: RANKS.map((rank): Variant => ({
    id: rank.id,
    label: `Chief ${rank.name}`,
    create: chiefFirm(rank),
    player: play,
  })),
  measures: [teamGain, teamHandled, gain],
  checks: [],
}

/** One intern who has just reached a gate: exactly its level, skill and good trades. */
const atGate = (to: string | null, gate: (typeof PROMOTIONS)[number]) => (seed: number): GameState => {
  const model = INTERNS[0]!
  const intern = createStaffMember(model)
  const skills = Object.fromEntries(Object.keys(intern.skills).map((key) => [key, gate.min]))
  const good = gate.goodTrades ?? 0
  const member = { ...intern, level: gate.level, skills, record: { ...intern.record, closedTrades: good, goodTrades: good } }
  const state = withStaff(createGame(seed, 30_000), member)
  return to ? unwrap(promoteStaff(state, member.id, to)) : state
}

const gateVariants = PROMOTIONS.flatMap((gate): Variant[] => [
  { id: `${gate.to}-intern`, label: `At the ${gate.to} gate, still an intern`, create: atGate(null, gate) },
  { id: gate.to, label: `At the ${gate.to} gate, promoted`, create: atGate(gate.to, gate) },
])
const gateVariant = (id: string): Variant => gateVariants.find((variant) => variant.id === id)!

const promotionGates: Scenario = {
  id: 'roi-gates',
  question: 'Does a promotion pay for its wage from the day its gate opens?',
  setup: 'One person with $30,000 at exactly the level and skill of each gate, as an intern or promoted. The wage rises with the promotion.',
  years: 3,
  games: 24,
  variants: gateVariants,
  measures: [gain, returnPerYear, worstFall],
  checks: PROMOTIONS.map(({ to }) => beats(gateVariant(to), gateVariant(`${to}-intern`), gain, 0, `A ${to} earns more than the intern would have`)),
}

/** A firm whose systems engineer runs house rules, or may not. Nobody else can change a rule. */
const withSteward = ({ skill, level }: (typeof RANKS)[number], on: boolean) => (seed: number): GameState => {
  const state = createAt(50)(seed)
  const others = { ...state, staff: state.staff.filter(({ role }) => role !== 'systemsEngineer') }
  const made = withStaff(others, { ...createTestPerson('systemsEngineer', skill), level })
  return unwrap(setRuleStewardOn({ ...made, automation: { ...made.automation, rules: [] } }, on))
}
const STEWARDS = [
  { id: 'beginner', name: 'beginner', skill: 15, level: 1 },
  { id: 'master', name: 'master', ...MASTER },
]

const ruleStewards: Scenario = {
  id: 'roi-rules',
  question: 'What are house rules worth that staff run by themselves?',
  setup: 'Firm after 50 hours without any rule. Its systems engineer draws no wage, is a beginner (skill 15) or a master (skill 200), and may run rules or not.',
  years: 8,
  games: 10,
  variants: STEWARDS.flatMap((rank) =>
    [false, true].map((on): Variant => ({ id: `${rank.id}-${on ? 'on' : 'off'}`, label: `A ${rank.name}, ${on ? 'runs rules' : 'no rules'}`, create: withSteward(rank, on) })),
  ),
  measures: [worth, gain, worstFall],
  checks: [],
}

export const ROI_SCENARIOS: readonly Scenario[] = [masterOfficers, masterChiefs, promotionGates, ruleStewards]
