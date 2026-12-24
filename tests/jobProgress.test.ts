import { expect, test } from 'vitest'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { getAccount, getClientAccountId, setAccount } from '../src/engine/accounts'
import { acceptClient } from '../src/engine/actions'
import { catchUp } from '../src/engine/firmPath'
import { getJobProgress } from '../src/engine/jobProgress'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'

const MONEY = 30_000

/** A trader who works for a founder, with some of the time over and some money made or lost. */
function onJob(time: number, result: number): GameState {
  const person = STAFF_CANDIDATES.find(({ role }) => role === 'trader')
  if (!person) throw new Error('No trader')
  const fresh = createInitialState(5)
  const member = createStaffMember(person)
  const staff = [{ ...member, record: { ...member.record, closedTrades: 30, goodTrades: 20 } }]
  const firm = catchUp({ ...setAccount(fresh, { ...fresh.accounts.firm, cash: 100_000 }), staff })
  const offer = { id: 7, typeId: 'founder', name: 'Brask', money: MONEY, sector: null, leavesTick: 1e9 }
  const accepted = acceptClient({ ...firm, clients: { ...firm.clients, offers: [offer] } }, 7, person.id)
  if (!accepted.ok) throw new Error(accepted.error)
  const { state } = accepted
  const account = getAccount(state, getClientAccountId(7))
  const [job] = state.clients.jobs
  if (!account || !job) throw new Error('No job')
  const tick = job.startTick + time * (job.endsTick - job.startTick)
  return { ...setAccount(state, { ...account, cash: MONEY + result }), tick }
}

const read = (state: GameState) => {
  const [job] = state.clients.jobs
  const progress = job && getJobProgress(state, job)
  if (!progress) throw new Error('No progress')
  return progress
}

test('the parts of the result add up, and a gain brings the goal closer', () => {
  const start = read(onJob(0.5, 0))
  const later = read(onJob(0.5, 300))
  expect(later.result).toBeCloseTo(300)
  expect(later.openResult + later.closedResult).toBeCloseTo(later.result)
  expect(later.time).toBeCloseTo(0.5)
  expect(start.missing).toBeGreaterThan(0)
  expect(later.missing).toBeCloseTo((start.missing ?? 0) - 300)
})

test('it says where this leads only once some time is over', () => {
  expect(read(onJob(0.05, 600)).paceGain).toBeNull()
  expect(read(onJob(0.5, 600)).paceGain).toBeCloseTo(0.04)
})

test('what somebody at rest or tired does is explained', () => {
  const state = onJob(0.5, 0)
  const staff = state.staff.map((member) => ({ ...member, resting: true, burnout: 0.9 }))
  const ids = read({ ...state, staff }).notes.map(({ id }) => id)
  expect(ids).toContain('rest')
  expect(ids).toContain('burnout')
})

test('a trader who left leaves nothing to tell', () => {
  const state = onJob(0.5, 0)
  const [job] = state.clients.jobs
  expect(job && getJobProgress({ ...state, staff: [] }, job)).toBeNull()
})
