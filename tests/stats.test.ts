import { expect, test } from 'vitest'
import { ASSET_SECTORS } from '../src/data/assets'
import { INSIGHT_FULL_DAYS, MAX_STAFF_LEVEL } from '../src/data/config'
import { PERSONAL_ITEMS } from '../src/data/items'
import { ROLES } from '../src/data/roles'
import { SKILL_LINES } from '../src/data/skillLines'
import { TRAITS } from '../src/data/traits'
import { getPersonModifiers } from '../src/engine/person'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { getSkillTree } from '../src/engine/skillTree'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { getStatsView, previewStep, type StatsView } from '../src/engine/stats'
import { SITUATIONS } from '../src/data/situations'
import type { GameState, SituationId, StaffMember, StaffRole } from '../src/types/game'

const start = createInitialState(3)

/** One person of a role in an empty office. */
function withOne(role: StaffRole, change: Partial<StaffMember> = {}): GameState {
  const found = STAFF_CANDIDATES.find((person) => person.role === role)
  if (!found) throw new Error(`Nobody works as ${role}`)
  const member = { ...createStaffMember(found), level: MAX_STAFF_LEVEL, traits: [], now: Object.keys(SITUATIONS) as SituationId[], ...change }
  // Every moment is there, so that parts which wait for one count.
  return { ...start, staff: [member], insight: { ...start.insight, days: { [member.id]: INSIGHT_FULL_DAYS } } }
}

function show(state: GameState): StatsView {
  const view = getStatsView(state, state.staff[0]!.id)
  if (!view) throw new Error('No stats')
  return view
}

const read = (state: GameState, id: string) => show(state).stats.find((stat) => stat.id === id)!

const roles = Object.keys(ROLES) as StaffRole[]

test.each(roles)('every skill, item and perk of a %s changes a stat and is named as its source', (role) => {
  const learned = [
    ...getSkillTree(role).branches.flatMap(({ steps }) => steps),
    ...SKILL_LINES.filter((line) => (line.roles as readonly string[]).includes(role)).flatMap(({ steps }) => steps),
    ...PERSONAL_ITEMS.filter((item) => !item.roles || (item.roles as readonly string[]).includes(role)),
  ].map(({ id, name }) => ({ name, change: { perks: [id] } }))
  const born = TRAITS.filter((trait) => !trait.roles || (trait.roles as readonly string[]).includes(role)).map(
    ({ id, name }) => ({ name, change: { traits: [id] } }),
  )
  const silent = [...learned, ...born].filter(({ name, change }) => {
    // Working on a sector, because some effects only count there or only elsewhere.
    const views = (['macro', 'sector', 'ticker'] as const).map((scope) => {
      const assetId = Object.keys(start.assets)[0]!
      const assignment =
        scope === 'macro' ? { scope } : scope === 'sector' ? { scope, sector: ASSET_SECTORS[0]! } : { scope, assetId }
      return show(withOne(role, { ...change, assignment }))
    })
    return !views.some(({ stats }) => stats.some(({ sources }) => sources.some(({ label }) => label === name)))
  })
  expect(silent.map(({ name }) => name)).toEqual([])
})

test('the start and all sources add up to the value', () => {
  const [step] = getSkillTree('trader').branches.flatMap(({ steps }) => steps)
  const state = withOne('trader', { perks: [step!.id, 'trader-cool-head'], morale: 0.6, burnout: 0.4 })
  for (const { value, start: first, sources, id } of show(state).stats) {
    expect(first + sources.reduce((sum, { change }) => sum + change, 0), id).toBeCloseTo(value, 8)
  }
})

test('falling for hype follows the bonus that the desk uses', () => {
  const without = withOne('trader')
  const perks = ['trader-cool-head']
  const share = getPersonModifiers({ perks }).temptationMult
  expect(share).toBeLessThan(1)
  expect(read(withOne('trader', { perks }), 'hype').value).toBeCloseTo(read(without, 'hype').value * share, 8)
})

test('a perk that is still hidden changes nothing on the page', () => {
  const hidden = TRAITS.filter(({ roles: only, modifiers, isSecret }) =>
    isSecret && (!only || (only as readonly string[]).includes('trader')) && Object.keys(modifiers).length > 0)
  expect(hidden.length).toBeGreaterThan(0)
  for (const { id } of hidden) {
    const stranger = { ...withOne('trader', { traits: [id] }), insight: { ...start.insight, days: {} } }
    const plain = { ...withOne('trader'), insight: { ...start.insight, days: {} } }
    expect(show(stranger)).toEqual(show(plain))
  }
})

test('the skill tree shows what the page says once the step is learned', () => {
  const state = withOne('trader')
  const changes = previewStep((s, more) => getStatsView(s, state.staff[0]!.id, more), state, 'trader-cool-head')
  const hype = changes.find(({ stat }) => stat.id === 'hype')!
  expect(hype.from).toBe(read(state, 'hype').value)
  expect(hype.stat.value).toBe(read(withOne('trader', { perks: ['trader-cool-head'] }), 'hype').value)
  expect(hype.stat.value).toBeLessThan(hype.from)
})
