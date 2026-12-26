import {
  GOAL_BIG_WIN,
  GOAL_FIELD_SLOWER, GOAL_FIELD_LIKED,
  GOAL_FIELD_START_DAYS,
  GOAL_MONEY_DAYS,
  GOAL_MONEY_STRETCH,
  GOAL_RIVAL_REACH,
  GOAL_STREAK,
  GOAL_STREAK_LUCK,
  GOAL_STUDENT_LEVELS,
  GOAL_TEAM_GAIN,
  GOAL_TOGETHER_DAYS,
  KNOWLEDGE_DAYS,
  MAX_STAFF_LEVEL,
  STUDY_SAVINGS,
  TEAM_STAR_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { ASSET_SECTORS } from '../data/assets'
import { COURSES, COURSES_BY_ID } from '../data/courses'
import { KNOWLEDGE_RANKS } from '../data/knowledge'
import { LIFE_GOALS_BY_ID } from '../data/lifeGoals'
import { ROLES } from '../data/roles'
import type { DeskTrade, GameState, LifeGoal, LifeGoalId, StaffMember, StaffSkill, Team } from '../types/game'
import { getCourseGain, getCourseProblem, startCourse } from './courses'
import { canTeach, cleanLessons, getTeaching } from './experience'
import { getDepth, getFavourite } from './experts'
import { getMarket } from './listings'
import { getNature } from './person'
import { createRolls } from './rng'
import { canDo } from './staffTasks'
import { isFeatureOn, onlyOn } from './switches'
import { getBestSkill, getChiefCharacter, getTeamPeople, getTeamProfit, getTeamWorth } from './teams'

/**
 * Who would want what from life, and how it is counted. `lifeGoalStage.ts` asks every kind in the
 * same way, so another goal is one entry here and one in `src/data/lifeGoals.ts`.
 */

export interface Seeker {
  state: GameState
  member: StaffMember
  /** The extra team that they lead. */
  team?: Team
  /** How many goals they have reached, as what the next one is multiplied by. */
  growth: number
}

export interface Wanted extends Pick<LifeGoal, 'about' | 'aboutName' | 'start' | 'value' | 'target' | 'why'> {
  /** How much it suits them, from 0 to 1. */
  suits: number
  /** Instead of the usual patience, in market days. */
  days?: number
}

/** How it stands now. */
export interface Standing {
  value: number
  target?: number
  isReached?: boolean
  /** Why it is over without a fault of theirs, such as a colleague who left. */
  isGone?: boolean
}

interface LifeGoalKind {
  /** Null if it makes no sense for them now. */
  find: (seeker: Seeker) => Wanted | null
  /** `sales` are their own of the last day, the oldest first. */
  look: (seeker: Seeker, goal: LifeGoal, sales: readonly DeskTrade[]) => Standing
  /** What they do about it at once, by themselves. */
  begin?: (state: GameState, member: StaffMember, goal: LifeGoal) => GameState
  /** What comes with it. */
  finish?: (state: GameState, member: StaffMember, goal: LifeGoal) => GameState
}

const getEarned = ({ record }: StaffMember): number => record.grossAlpha - record.tradingCosts

/** What somebody brought in a market day lately. Null while nobody knows. */
function getPace(state: GameState, { id }: StaffMember): number | null {
  const recent = state.staffReports.people[id]?.recent
  return recent && recent.days >= 1 ? recent.brought / recent.days : null
}

const getWagePerDay = ({ salaryPerMinute }: StaffMember): number => salaryPerMinute / 60

const changeMember = (state: GameState, id: string, change: (member: StaffMember) => StaffMember): GameState => ({
  ...state,
  staff: state.staff.map((member) => (member.id === id ? change(member) : member)),
})

const getShare = (days: number): number => days / (days + KNOWLEDGE_DAYS)

const getDaysFor = (share: number): number => (KNOWLEDGE_DAYS * share) / (1 - share)

/** From here on, somebody knows more than most. */
const FIRST_RANK = 0.5

/** The course that they would get most out of for their money, the cheapest first. */
function findCourse(member: StaffMember): { id: string; name: string; cost: number; skill: StaffSkill } | null {
  for (const course of onlyOn('course', COURSES)) {
    const skill = findSkill(member, course.id)
    if (skill) return { id: course.id, name: course.name, cost: course.cost, skill }
  }
  return null
}

function findSkill(member: StaffMember, courseId: string): StaffSkill | null {
  const course = COURSES_BY_ID.get(courseId)
  if (!course) return null
  const weights = ROLES[member.role].scopeWeights[member.assignment.scope]
  const worth = (skill: StaffSkill) => getCourseGain(member.skills[skill] ?? 0, course) * (weights[skill] ?? 0)
  const [best] = ROLES[member.role].skills
    .filter((skill) => getCourseProblem(member, course, skill) === null)
    .sort((a, b) => worth(b) - worth(a))
  return best ?? null
}

const isProfit = ({ profit }: DeskTrade): boolean => profit !== null && profit > 0

/** The gain of a trade on what it cost. */
const getReturn = ({ profit, total }: DeskTrade): number => (profit === null || total <= profit ? 0 : profit / (total - profit))

/** Since when nobody has left the team. */
const getLastLoss = (team: Team): number => team.log.find(({ kind }) => kind === 'left' || kind === 'replaced')?.tick ?? 0

export const LIFE_GOAL_KINDS: Readonly<Record<LifeGoalId, LifeGoalKind>> = {
  expert: {
    find: ({ state, member }) => {
      if (!isFeatureOn('fieldKnowledge') || !isFeatureOn('ownFocus')) return null
      const taste = createRolls(`dream-${member.id}`)
      // Who has a favourite by nature usually dreams of it, but not always.
      const liked = isFeatureOn('industryExperts') && getDepth(member) >= 0 ? getFavourite(member) : null
      const [best] = ASSET_SECTORS.map((sector) => {
        const share = getShare(state.knowledge[member.id]?.[sector] ?? 0)
        const next = KNOWLEDGE_RANKS.find(({ from }) => from >= FIRST_RANK && from > share)
        return { sector, share, target: next?.from, likes: taste() + (sector === liked ? GOAL_FIELD_LIKED : 0) }
      })
        // Some industries hold a single fund, and nobody dreams of that.
        .filter(({ sector, target }) => target && getMarket(state).assets.filter((def) => def.sector === sector).length > 1)
        .sort((a, b) => b.share + b.likes - a.share - a.likes)
      if (!best?.target) return null
      const { sector, share, target } = best
      const why = share > 0.1 ? 'I know my way around there already' : 'It has always interested me'
      return { about: sector, aboutName: sector, start: share, value: share, target, why, suits: 0.5 + 0.4 * share, days: GOAL_FIELD_START_DAYS + GOAL_FIELD_SLOWER * (getDaysFor(target) - getDaysFor(share)) }
    },
    look: ({ state, member }, { about }) => {
      const value = getShare(state.knowledge[member.id]?.[about ?? ''] ?? 0)
      return { value }
    },
  },
  bigWin: {
    find: ({ member, growth }) => {
      const { hold = 0 } = getNature(member)
      return {
        about: null, aboutName: null, start: 0, value: 0,
        target: GOAL_BIG_WIN * Math.sqrt(growth),
        why: hold > 0 ? 'Good things take time' : 'Nobody remembers the small ones',
        suits: 0.45 + 0.5 * hold,
      }
    },
    look: (_seeker, { value }, sales) => ({ value: Math.max(value, ...sales.map(getReturn)) }),
  },
  streak: {
    find: ({ member, growth }) => {
      const { closedTrades, goodTrades } = member.record
      const likely = Math.min(0.98, (goodTrades + 1) / (closedTrades + 2))
      const hard = Math.log(GOAL_STREAK_LUCK) / Math.log(likely)
      const target = Math.round(Math.min(GOAL_STREAK.max, Math.max(GOAL_STREAK.min, hard) * Math.sqrt(growth)))
      const isUnlucky = closedTrades > 0 && likely < 0.5
      return {
        about: null, aboutName: null, start: 0, value: 0, target,
        why: isUnlucky ? 'I want to show that I can do it' : 'I hate to lose',
        suits: 0.3 + 0.3 * likely,
      }
    },
    look: (_seeker, { value, target }, sales) => {
      let run = value
      for (const sale of sales) if (run < target) run = isProfit(sale) ? run + 1 : 0
      return { value: run }
    },
  },
  earn: {
    find: ({ state, member, growth }) => {
      const pace = Math.max(getPace(state, member) ?? 0, getWagePerDay(member))
      if (pace <= 0) return null
      return {
        about: null, aboutName: null, start: getEarned(member), value: 0,
        target: pace * GOAL_MONEY_DAYS * GOAL_MONEY_STRETCH * growth,
        why: getEarned(member) > member.record.salary ? 'I know that there is more in me' : 'I want to be worth my wage',
        suits: 0.45,
        days: GOAL_MONEY_DAYS * growth * 2,
      }
    },
    look: ({ member }, { start }) => ({ value: Math.max(0, getEarned(member) - start) }),
  },
  rival: {
    find: ({ state, member }) => {
      const mine = getPace(state, member)
      if (mine === null) return null
      const ahead = state.staff
        .filter((other) => other.id !== member.id && other.accountId === member.accountId && canDo(other, 'trade'))
        .map((other) => ({ other, pace: getPace(state, other) ?? 0 }))
        .filter(({ pace }) => pace > Math.max(0, mine) && pace <= GOAL_RIVAL_REACH * Math.max(mine, getWagePerDay(member)))
        .sort((a, b) => a.pace - b.pace)[0]?.other
      if (!ahead) return null
      return {
        about: ahead.id, aboutName: ahead.name,
        // How far they are behind now, so that both start at nothing.
        start: getEarned(member) - getEarned(ahead), value: 0, target: 0,
        why: `${ahead.name} did better than me lately`,
        suits: 0.6,
      }
    },
    look: ({ state, member, }, { about, start, endsTick }) => {
      const rival = state.staff.find(({ id }) => id === about)
      if (!rival || rival.accountId !== member.accountId) return { value: 0, isGone: true }
      const value = getEarned(member) - getEarned(rival) - start
      // It is a race: only the end counts.
      return { value, isReached: state.tick >= endsTick && value > 0 }
    },
  },
  mentor: {
    find: ({ state, member, growth }) => {
      if (getTeaching(member) === 0 || member.studentId) return null
      const taught = new Set(state.staff.map(({ studentId }) => studentId))
      const student = state.staff
        .filter((other) => other.accountId === member.accountId && !taught.has(other.id) && canTeach(member, other))
        .sort((a, b) => a.level - b.level)[0]
      if (!student) return null
      const target = Math.min(member.level, MAX_STAFF_LEVEL, student.level + Math.max(1, Math.round(GOAL_STUDENT_LEVELS * Math.sqrt(growth))))
      if (target <= student.level) return null
      return {
        about: student.id, aboutName: student.name, start: student.level, value: student.level, target,
        why: 'Somebody once did the same for me',
        suits: 0.65,
      }
    },
    begin: (state, member, { about }) => ({
      ...state,
      staff: cleanLessons(state.staff.map((m) => (m.id === member.id ? { ...m, studentId: about } : m))),
    }),
    look: ({ state }, { about }) => {
      const student = state.staff.find(({ id }) => id === about)
      return student ? { value: student.level } : { value: 0, isGone: true }
    },
  },
  study: {
    find: ({ member }) => {
      const course = isFeatureOn('courses') && !member.study ? findCourse(member) : null
      const days = course ? course.cost / Math.max(1e-9, getWagePerDay(member) * STUDY_SAVINGS) : Infinity
      const patience = LIFE_GOALS_BY_ID.get('study')?.patience ?? 0
      // Nobody saves for something that they could never pay.
      if (!course || days * 1.5 > patience) return null
      return {
        about: course.id, aboutName: course.name, start: member.record.salary, value: 0, target: course.cost,
        why: 'There is so much that I do not know yet',
        suits: 0.6,
      }
    },
    look: ({ member }, { about, start, target }) => {
      const isPaid = about !== null && (member.study?.courseId === about || member.courses?.includes(about) === true)
      const value = Math.min(target, STUDY_SAVINGS * (member.record.salary - start))
      // With another course going on, they wait until it is over.
      return isPaid ? { value: target, isReached: true } : { value, isReached: value >= target && !member.study }
    },
    finish: (state, member, { about }) => {
      const course = about === null ? undefined : COURSES_BY_ID.get(about)
      const skill = course && findSkill(member, course.id)
      return course && skill ? changeMember(state, member.id, (m) => startCourse(state, m, course, skill)) : state
    },
  },
  raiseStar: {
    find: ({ state, member, team }) => {
      if (!team) return null
      const best = getBestTalent(state, team)
      return {
        about: null, aboutName: null, start: team.starIds.length, value: best, target: TEAM_STAR_SKILL,
        why: 'Anybody can hire a star',
        suits: 0.5 + 0.5 * (getChiefCharacter(member).young ?? 0),
      }
    },
    look: ({ state, team }, { start }) =>
      team ? { value: getBestTalent(state, team), isReached: team.starIds.length > start } : { value: 0, isGone: true },
  },
  record: {
    find: ({ state, member, team, growth }) => {
      if (!team) return null
      const profit = getTeamProfit(state, team)
      const target = Math.max(team.bestProfit, 0) + Math.max(1, getTeamWorth(state, team)) * GOAL_TEAM_GAIN * growth
      return {
        about: null, aboutName: null, start: Math.min(0, profit), value: profit, target,
        why: 'Your main team should hear about us',
        suits: 0.5 + 0.5 * (getChiefCharacter(member).bold ?? 0),
      }
    },
    look: ({ state, team }) => (team ? { value: getTeamProfit(state, team) } : { value: 0, isGone: true }),
  },
  together: {
    find: ({ state, member, team, growth }) =>
      team && getTeamPeople(state, team).length > 1
        ? {
            about: null, aboutName: null, start: state.tick, value: 0, target: Math.round(GOAL_TOGETHER_DAYS * growth),
            why: 'A team is more than its best people',
            suits: 0.5 + 0.5 * (getChiefCharacter(member).loyal ?? 0),
          }
        : null,
    look: ({ state, team }, { start }) =>
      team ? { value: (state.tick - Math.max(start, getLastLoss(team))) / TICKS_PER_DAY } : { value: 0, isGone: true },
  },
}

/** The best skill of somebody in the team who is no star yet. */
const getBestTalent = (state: GameState, team: Team): number =>
  Math.max(0, ...getTeamPeople(state, team).filter(({ id }) => id !== team.chiefId && !team.starIds.includes(id)).map(getBestSkill))
