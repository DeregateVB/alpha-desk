import { hireModel } from '../balance/grades'
import { describe, expect, it } from 'vitest'
import { JOURNAL_LENGTH, NEEDS_SHOWN, BRIEFING_HIGHLIGHTS, BRIEFING_MIN_DAYS } from '../src/data/config'
import type { WorldId } from '../src/data/tabs'
import { closeBriefing, fireStaff, foundCompany } from '../src/engine/actions'
import { offerBriefing } from '../src/engine/briefing'
import { getBriefingView } from '../src/engine/briefingView'
import { getNeeds } from '../src/engine/needs'
import { record } from '../src/engine/journal'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffRecord } from '../src/types/game'
import saveV4 from './save-v4.json'
import { runDays } from './helpers'

const must = (result: { ok: true; state: GameState } | { ok: false; error: string }): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const open = (state: GameState): GameState => ({
  ...state,
  briefing: { ...state.briefing, isOpen: true },
})
const view = (state: GameState, world: WorldId = 'firm') => {
  const result = getBriefingView(open(state), world)
  if (!result) throw new Error('No briefing')
  return result
}

const game = createInitialState(3)
const trader = getJobSeekers(game).find(({ person }) => person.role === 'trader')?.person
if (!trader) throw new Error('No trader to hire')
const rich: GameState = {
  ...game,
  accounts: { ...game.accounts, firm: { ...game.accounts.firm, cash: 1_000_000 } },
}
const withTrader = must(closeBriefing(must(hireModel(rich, trader.id))))
const withRecord = (state: GameState, changes: Partial<StaffRecord>): GameState => ({
  ...state,
  staff: state.staff.map((member) => ({ ...member, record: { ...member.record, ...changes } })),
})

describe('when it opens', () => {
  it('waits until enough happened, and starts again once it is closed', () => {
    expect(offerBriefing(runDays(game, BRIEFING_MIN_DAYS - 1)).briefing.isOpen).toBe(false)
    const back = offerBriefing(runDays(game, BRIEFING_MIN_DAYS))
    expect(getBriefingView(back, 'firm')?.days).toBe(BRIEFING_MIN_DAYS)
    const read = must(closeBriefing(back))
    expect(getBriefingView(read, 'firm')).toBeNull()
    expect(offerBriefing(read).briefing.isOpen).toBe(false)
  })

  it('does not open after a short look at something else', () => {
    const later = runDays(game, BRIEFING_MIN_DAYS)
    expect(offerBriefing(later, later.tick).briefing.isOpen).toBe(false)
  })

  it('starts now in an old save, and survives broken data', () => {
    const old = migrateSave(saveV4)
    expect(old?.briefing.look.tick).toBe(old?.tick)
    const broken = { ...game, briefing: { isOpen: 'yes', look: { tick: -5, figures: { firm: 'x' }, people: 3 } } }
    expect(migrateSave(JSON.parse(JSON.stringify(broken)))?.briefing).toEqual({
      isOpen: false,
      look: { tick: 0, figures: {}, people: {} },
    })
  })
})

describe('what it says', () => {
  it('compares the firm with the last briefing', () => {
    const { firm } = game.accounts
    const richer = { ...game, accounts: { ...game.accounts, firm: { ...firm, cash: firm.cash + 500 } } }
    expect(view(richer).figures).toMatchObject([{ id: 'firm', change: 500 }])
  })

  it('names who earned money, and asks about a trader who lost some', () => {
    const good = view(withRecord(withTrader, { grossAlpha: 900, tradingCosts: 100 }))
    expect(good.people).toMatchObject([{ name: trader.name, earned: 800 }])
    const needs = (state: GameState) => getNeeds(state, 'firm')
    expect(needs(withRecord(withTrader, { grossAlpha: 900, tradingCosts: 100 }))).toEqual([])
    const bad = view(withRecord(withTrader, { grossAlpha: -50_000 }))
    expect(bad.people).toMatchObject([{ earned: -50_000 }])
    expect(needs(withRecord(withTrader, { grossAlpha: -50_000 }))).toMatchObject([{ id: 'losses', place: { tab: 'staff' } }])
  })

  it('starts at zero for someone who left and came back', () => {
    const veteran = must(closeBriefing(withRecord(withTrader, { grossAlpha: 70_000 })))
    const later = { ...veteran, tick: veteran.tick + 1 }
    const back = must(hireModel(must(fireStaff(later, trader.id)), trader.id))
    expect(view(back).people).toEqual([])
  })

  it('tells only what is new and concerns the player, the most important first', () => {
    const old = record(game, { kind: 'burnedOut', subjectId: 'a', label: 'Old' })
    let state: GameState = { ...old, tick: old.tick + 1 }
    state = record(state, { kind: 'report', subjectId: 'strong', label: 'Strong report', targetId: 'nobody-holds-this' })
    for (const id of ['b', 'c', 'd', 'e', 'f', 'g']) {
      state = record(state, { kind: 'burnedOut', subjectId: id, label: id })
    }
    state = record(state, { kind: 'stakeLost', subjectId: 'x', label: 'X went bankrupt' })
    const { highlights } = view(state)
    // Own people have their own room, so six of them leave the lost stake its place.
    expect(highlights.filter(({ isOwnPeople }) => isOwnPeople)).toHaveLength(BRIEFING_HIGHLIGHTS)
    expect(highlights).toHaveLength(BRIEFING_HIGHLIGHTS + 1)
    expect(highlights[0]?.text).toBe('X went bankrupt')
    expect(highlights.some(({ text }) => text.includes('Old') || text.includes('report'))).toBe(false)
  })

  it('still knows after hours of news from everywhere what happened to the player', () => {
    let state = record({ ...game, tick: game.tick + 1 }, { kind: 'burnedOut', subjectId: 'a', label: 'Alva' })
    for (let i = 0; i < JOURNAL_LENGTH * 3; i++) {
      state = record(state, { kind: 'report', subjectId: 'strong', label: 'Strong report', targetId: `stock-${i}` })
    }
    expect(state.journal.filter(({ kind }) => kind === 'report')).toHaveLength(JOURNAL_LENGTH)
    expect(view(state).highlights.map(({ text }) => text)).toContain('Alva burned out')
    const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
    expect(loaded?.journal).toEqual(state.journal)
  })

  it('says when the fund had to close', () => {
    const closed = record({ ...game, tick: game.tick + 1 }, { kind: 'fundClosed', subjectId: 'fund', label: 'Test Fund closed' })
    expect(view(closed).highlights).toMatchObject([{ text: 'Test Fund closed', tone: 'down' }])
  })

  it('speaks about one world', () => {
    const founded = must(foundCompany(withTrader, 'clothing', 'Brightline'))
    const permit = record({ ...founded, tick: founded.tick + 1 }, { kind: 'permitGranted', subjectId: 'x', label: 'A permit' })
    const both: GameState = { ...permit, staff: permit.staff.map((member) => ({ ...member, resting: true, burnout: 0 })) }
    const company = view(both, 'company')
    expect(company.figures.map(({ id }) => id)).toEqual(['company'])
    expect(company.people).toEqual([])
    expect(getNeeds(both, 'company')).toEqual([])
    expect(getNeeds(both, 'firm')).toHaveLength(1)
    expect(company.highlights.map(({ text }) => text)).toContain('A permit')
    const firm = view(both)
    expect(firm.figures.map(({ id }) => id)).toEqual(['firm'])
    expect(firm.highlights.map(({ text }) => text)).not.toContain('A permit')
  })

  it('drops a decision once it is made', () => {
    const rested = {
      ...withTrader,
      staff: withTrader.staff.map((member) => ({ ...member, resting: true, burnout: 0 })),
    }
    expect(getNeeds(rested, 'firm')).toMatchObject([{ id: 'rested' }])
    expect(getNeeds(withTrader, 'firm')).toEqual([])
  })

  it('never asks for too much at once', () => {
    const { firm } = withTrader.accounts
    const trouble: GameState = {
      ...withRecord(withTrader, { grossAlpha: -90_000 }),
      accounts: { firm: { ...firm, upkeep: { ...firm.upkeep, unpaid: 10 } } },
    }
    const busy = {
      ...trouble,
      staff: trouble.staff.map((member) => ({ ...member, resting: true, burnout: 0, level: 9 })),
    }
    const needs = getNeeds(busy, 'firm')
    expect(needs?.length).toBeLessThanOrEqual(NEEDS_SHOWN)
    expect(needs?.[0]?.id).toBe('unpaid')
  })
})
