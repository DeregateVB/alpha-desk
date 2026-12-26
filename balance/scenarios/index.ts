import { regulars } from './regulars'
import type { Scenario } from '../types'
import { branches, materialBranches, partBranches } from './branches'
import { bornTraits } from './bornTraits'
import { afk } from './afk'
import { bigOrders } from './bigOrders'
import { seating } from './seating'
import { garage } from './garage'
import { groupVisits } from './groupVisits'
import { companyPace } from './companyPace'
import { courses, coursesTeam } from './courses'
import { breaks } from './breaks'
import { richFirm } from './richFirm'
import { brands } from './brands'
import { career } from './career'
import { ceoTraits } from './ceoTraits'
import { clientManager } from './clientManager'
import { dealmaker } from './dealmaker'
import { systemsEngineer } from './systemsEngineer'
import { clients } from './clients'
import { companyEventChoices, firmEventChoices } from './eventChoices'
import { events } from './events'
import { extraMoney } from './extraMoney'
import { factory } from './factory'
import { factoryItems } from './factoryItems'
import { factoryTraits } from './factoryTraits'
import { factoryTrees } from './factoryTrees'
import { siteUpgrades } from './siteUpgrades'
import { firstHours } from './firstHours'
import { firmStart } from './firmStart'
import { focus } from './focus'
import { funds } from './funds'
import { hedgeFund } from './hedgeFund'
import { hiddenGems } from './hiddenGems'
import { gearKinds } from './gearKinds'
import { houseRules } from './houseRules'
import { ruleTuning } from './ruleTuning'
import { analysts } from './analysts'
import { deskLeader } from './deskLeader'
import { trials } from './trials'
import { extraTeam } from './extraTeam'
import { rivalFirm } from './rivalFirm'
import { lifeGoals } from './lifeGoals'
import { hrManager } from './hrManager'
import { hrTime } from './hrTime'
import { industries } from './industries'
import { interns } from './interns'
import { keyPeople } from './keyPeople'
import { logistics } from './logistics'
import { skillLines } from './skillLines'
import { knowledge } from './knowledge'
import { industryExperts } from './industryExperts'
import { memories } from './memories'
import { levels } from './levels'
import { marketShare } from './marketShare'
import { longGame } from './longGame'
import { minesScenario } from './mines'
import { moneyHandled } from './moneyHandled'
import { newsTips } from './newsTips'
import { officeTiers } from './offices'
import { officeTime } from './officeTime'
import { officeTrees } from './officeTrees'
import { officeManager, riskSeat } from './officeSeats'
import { pace } from './pace'
import { traderTypes } from './traderTypes'
import { traderBuilds } from './traderBuilds'
import { traderNature } from './traderNature'
import { ownStock } from './ownStock'
import { pictures } from './pictures'
import { personalItems } from './personalItems'
import { leaderWishes } from './leaderWishes'
import { plantGrowth } from './plantGrowth'
import { plantTeams } from './plantTeams'
import { regionLeaders } from './regionLeaders'
import { recovery } from './recovery'
import { riskAttention } from './riskAttention'
import { riskOfficer } from './riskOfficer'
import { skill } from './skill'
import { skillTrees } from './skillTrees'
import { richStrategies, strategies } from './strategies'
import { subsidiaries } from './subsidiaries'
import { talents } from './talents'
import { takeovers } from './takeovers'
import { unattended } from './unattended'
import { wages } from './wages'
import { without } from './without'

/** Every question the tool can answer. Nothing else names a scenario. */
export const SCENARIOS: readonly Scenario[] = [
  firstHours,
  skill,
  moneyHandled,
  skillTrees,
  skillLines,
  bornTraits,
  personalItems,
  wages,
  events,
  firmEventChoices,
  companyEventChoices,
  officeTiers,
  officeTrees,
  officeTime,
  riskOfficer,
  riskAttention,
  gearKinds,
  houseRules,
  ruleTuning,
  officeManager,
  hrManager,
  trials,
  hrTime,
  deskLeader,
  regulars,
  extraTeam,
  rivalFirm,
  lifeGoals,
  analysts,
  riskSeat,
  interns,
  firmStart,
  career,
  clients,
  clientManager,
  dealmaker,
  systemsEngineer,
  recovery,
  factory,
  keyPeople,
  plantTeams,
  bigOrders,
  seating,
  groupVisits,
  talents,
  regionLeaders,
  leaderWishes,
  plantGrowth,
  factoryTrees,
  factoryItems,
  factoryTraits,
  siteUpgrades,
  logistics,
  brands,
  branches,
  partBranches,
  materialBranches,
  subsidiaries,
  ceoTraits,
  extraMoney,
  takeovers,
  minesScenario,
  pace,
  breaks,
  courses,
  coursesTeam,
  richFirm,
  traderTypes,
  traderBuilds,
  traderNature,
  ownStock,
  industries,
  garage,
  companyPace,
  focus,
  knowledge,
  industryExperts,
  memories,
  funds,
  hedgeFund,
  hiddenGems,
  newsTips,
  levels,
  strategies,
  richStrategies,
  afk,
  unattended,
  longGame,
  marketShare,
  pictures,
  without,
]
