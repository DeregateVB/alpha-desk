import { HELPER_CARE_SPREAD, HELPER_SPREAD, HELPERS_AT_ONCE } from '../data/config'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import { HELPER_TYPES } from '../data/startup'
import type { GameState, StartupHelper } from '../types/game'
import { getBornPotential, getFirstPotential } from './potential'
import { hashText, nextUniform } from './rng'

/**
 * Who offers to help in the garage and the workshop. Everyone is made up from the seed of
 * the game and a number, so each game has other people, nothing is saved, and nobody runs out.
 */
export function getHelpers({ seed, startup }: Pick<GameState, 'seed' | 'startup'>): StartupHelper[] {
  const taken = new Set(startup?.people.map(({ id }) => id))
  const helpers: StartupHelper[] = []
  for (let index = 0; helpers.length < HELPERS_AT_ONCE; index++) {
    const helper = createHelper(seed, index)
    if (!taken.has(helper.id)) helpers.push(helper)
  }
  return helpers
}

function createHelper(seed: number, index: number): StartupHelper {
  // Also in the id, because what people were born with follows from it.
  const id = `helper-${seed.toString(36)}-${index}`
  let rngState = hashText(id)
  const roll = () => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const pick = (names: readonly string[]) => names[Math.floor(roll() * names.length)] ?? ''
  const vary = (spread: number) => spread * (2 * roll() - 1)

  // One kind after the other, so that those who offer at the same time are all different.
  const types = HELPER_TYPES
  const type = types[(hashText(`helpers-${seed}`) + index) % types.length] ?? types[0]
  const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
  // One of those who are there on the first day is always among the best of their kind.
  const isDecent = index === hashText(`decent-${seed}`) % HELPERS_AT_ONCE
  const [least, most] = type.skill
  const luck = isDecent ? 0.8 + 0.2 * roll() : roll()
  const skill = Math.round(least + (most - least) * luck)
  const isFirst = index < HELPERS_AT_ONCE
  return {
    ...type,
    id,
    name,
    skill,
    potential: isFirst ? getFirstPotential({ id, skill }) : getBornPotential({ id, skill }),
    speed: type.speed * (1 + vary(HELPER_SPREAD)),
    care: type.care + Math.round(vary(HELPER_CARE_SPREAD)),
    share: Math.round(type.share * (1 + vary(HELPER_SPREAD)) * 100) / 100,
  }
}
