import {
  DAYS_PER_YEAR,
  EXTRA_MONEY_DAYS,
  KNOW_HOW_COST,
  KNOW_HOW_LOSS,
  KNOW_HOW_SAVING,
  QUALITY_STRENGTH,
  RESEARCH_HORIZON_YEARS,
  SHOW_OFF_APPEAL,
  TICKS_PER_DAY,
} from '../data/config'
import { MONEY_WELL_SPENT } from '../data/skillCurves'
import type { CompanyState, ExtraMoneyState, GameState } from '../types/game'
import { decide, readCurve } from './decision'
import { getAppeal } from './quality'
import { getResearchCost } from './research'
import { onlyOn } from './switches'
import { canDo } from './staffTasks'

/**
 * Money that the owner gives a subsidiary on top of what it needs. It is saved up, and
 * now and then the CEO picks something to use it for. Skill counts twice: a weak CEO
 * gets less for the same money, and may pick something that only looks good.
 */

export const createExtraMoney = (share = 0): ExtraMoneyState => ({
  share,
  fund: 0,
  knowHow: 0,
  lastUse: null,
})

export const getExtraMoney = ({ management }: CompanyState): ExtraMoneyState | undefined =>
  management?.extraMoney

/** What the owner gives per year. */
export const getExtraAnnual = (company: CompanyState): number =>
  (getExtraMoney(company)?.share ?? 0) * company.revenueAnnual

const getPlainCosts = ({ revenueAnnual, netMargin }: CompanyState): number =>
  revenueAnnual * (1 - netMargin)

/** What trained workers save per year. The more they know, the less another course adds. */
export function getKnowHowSaving(
  company: CompanyState,
  knowHow = getExtraMoney(company)?.knowHow ?? 0,
): number {
  if (!(knowHow > 0)) return 0
  const costs = getPlainCosts(company)
  return costs * KNOW_HOW_SAVING * (knowHow / (knowHow + KNOW_HOW_COST * costs))
}

export const getExtraMoneyCosts = (company: CompanyState): number =>
  getExtraAnnual(company) - getKnowHowSaving(company)

/** As a buyer sees it. Without this, training people just to sell them would be free money. */
export function withoutExtraMoney(company: CompanyState): CompanyState {
  if (!company.management?.extraMoney) return company
  const { extraMoney: _gone, ...management } = company.management
  return { ...company, management }
}

// What the CEO can do with it ------------------------------------------------------------

interface ExtraUse {
  id: string
  label: string
  /** What `money` is worth when it is used for this. Null: it makes no sense here. */
  getValue: (state: GameState, company: CompanyState, money: number, skill: number) => number | null
  apply: (company: CompanyState, extra: ExtraMoneyState, money: number) => CompanyState
  /** What it wrongly seems to be worth on top, as a share of the money. */
  appeal?: number
}

const withExtra = (company: CompanyState, extraMoney: ExtraMoneyState): CompanyState =>
  company.management
    ? { ...company, management: { ...company.management, extraMoney } }
    : company

/** Append to add something. Any of them can be deleted at any time. */
export const EXTRA_USES: readonly ExtraUse[] = [
  {
    id: 'training',
    label: 'Courses for the workers',
    getValue: (_state, company, money) => {
      const knowHow = getExtraMoney(company)?.knowHow ?? 0
      const saving = getKnowHowSaving(company, knowHow + money) - getKnowHowSaving(company, knowHow)
      return saving / KNOW_HOW_LOSS
    },
    apply: (company, extra, money) => withExtra(company, { ...extra, knowHow: extra.knowHow + money }),
  },
  {
    id: 'research',
    label: 'Research',
    getValue: ({ goods }, company, money, skill) => {
      if (!company.departments.research) return null
      const profit = Math.max(0, company.netMargin) * company.revenueAnnual
      const values = company.lines.map((line) => {
        const cost = getResearchCost(goods, company, line, skill)
        const gain = QUALITY_STRENGTH * (getAppeal(line.technology + 1) - getAppeal(line.technology))
        return cost > 0 ? (money / cost) * gain * line.share * profit * RESEARCH_HORIZON_YEARS : 0
      })
      return Math.max(0, ...values)
    },
    apply: (company, extra, money) => {
      const { research } = company.departments
      if (!research) return company
      const departments = { ...company.departments, research: { ...research, fund: research.fund + money } }
      return withExtra({ ...company, departments }, extra)
    },
  },
  {
    id: 'show',
    label: 'A grand new head office',
    getValue: () => 0,
    apply: withExtra,
    appeal: SHOW_OFF_APPEAL,
  },
]

export const getUseLabel = (id: string): string =>
  EXTRA_USES.find((use) => use.id === id)?.label ?? id

/** One market day: money comes in, know-how fades, and now and then the CEO spends it all. */
export function runExtraMoney(state: GameState, before: CompanyState): CompanyState {
  const { management } = before
  const saved = management?.extraMoney
  if (!management || !saved) return before
  const extra: ExtraMoneyState = {
    ...saved,
    fund: saved.fund + getExtraAnnual(before) / DAYS_PER_YEAR,
    knowHow: saved.knowHow * (1 - KNOW_HOW_LOSS / DAYS_PER_YEAR),
  }
  const company = withExtra(before, extra)
  const day = state.tick / TICKS_PER_DAY
  if (extra.fund <= 0 || day % EXTRA_MONEY_DAYS !== 0 || !canDo(management.ceo, 'spendExtra')) return company

  const { skill } = management.ceo
  const useful = extra.fund * readCurve(MONEY_WELL_SPENT, skill)
  const options = onlyOn('extraUse', EXTRA_USES).flatMap((use) => {
    const value = use.getValue(state, company, useful, skill)
    const temptation = (use.appeal ?? 0) * extra.fund
    return value === null ? [] : [{ choice: use, value, scale: extra.fund, temptation }]
  })
  const { rngState, picked } = decide(management.rngState, options, skill)
  const lucky = { ...company, management: { ...management, rngState } }
  if (!picked) return withExtra(lucky, extra)
  const { choice } = picked
  const lastUse = { useId: choice.id, amount: extra.fund }
  return choice.apply(lucky, { ...extra, fund: 0, lastUse }, useful)
}
