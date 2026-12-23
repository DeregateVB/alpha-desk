import { STARTING_CASH } from '../../src/data/config'
import { INTERNS } from '../../src/data/traders'
import { hireStaff } from '../../src/engine/actions'
import { beats, isReached } from '../checks'
import { daysInDebt, reachStage, teamSize, worth } from '../measures'
import { buyGear, hirePeople, planSkills, saveForOffice, serveClients, withHabits } from '../players'
import { createGame, unwrap } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const createVariant = (internId: string, id: string, label: string, player: Player): Variant => ({
  id: `${internId}-${id}`,
  label,
  create: (seed) => unwrap(hireStaff(createGame(seed, STARTING_CASH), internId)),
  player,
})

const alone = INTERNS.map(({ id, name }) => createVariant(id, 'alone', `${name} alone`, planSkills))
const growing = INTERNS.map(({ id, name }) =>
  createVariant(
    id,
    'grows',
    `${name}, then more people`,
    withHabits(planSkills, hirePeople(0.1), serveClients(0), saveForOffice(0.2), buyGear(0.05)),
  ),
)
const smallFirm = reachStage('small-firm')

export const interns: Scenario = {
  id: 'interns',
  question: 'Can a firm grow from one intern, whichever the player picks?',
  setup: 'A new game with $20,000 and one intern. Nobody buys anything by hand.',
  years: 4,
  games: 12,
  variants: [...alone, ...growing],
  measures: [worth, teamSize, daysInDebt, smallFirm],
  checks: [
    ...growing.map((variant) => isReached(variant, smallFirm, 0.75, `${variant.label}: becomes a small firm`)),
    ...growing.flatMap((variant, i) => {
      const single = alone[i]
      return single ? [beats(variant, single, worth, 0, `${variant.label}: a team beats one intern`)] : []
    }),
  ],
}
