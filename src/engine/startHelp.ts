import type { FactoryState } from '../types/game'
import { countAllLines, getPlannedArea } from './factory'
import { hasManager } from './plants'

/**
 * What no factory can earn a dollar without. The bank adds what the cash cannot pay of the first
 * one of each, so a company that spent everything too early is never stuck for good.
 */
const STILL_MISSING = {
  building: ({ sites }) => sites.every((site) => getPlannedArea(site) === 0),
  line: ({ sites }) => sites.every((site) => countAllLines(site) === 0),
  manager: (factory) => !hasManager(factory),
} satisfies Record<string, (factory: FactoryState) => boolean>

export type StartNeed = keyof typeof STILL_MISSING

/** What the bank adds to the loan for this. 0 = the company has to pay by itself. */
export const getStartHelp = (factory: FactoryState, need: StartNeed, cost: number, cash: number): number =>
  STILL_MISSING[need](factory) ? Math.max(0, cost - Math.max(0, cash)) : 0

/** The company can pay, or the bank does. */
export const canStart = (factory: FactoryState, need: StartNeed, cost: number, cash: number): boolean =>
  cost <= cash + getStartHelp(factory, need, cost, cash)
