import { expect, test } from 'vitest'
import { runRobot } from '../balance/robot'

/** The long version is `npm run balance -- --robot`. */
test.each(['', 'firm-050h-1', 'firm-200h-1'])('no rule breaks while a robot presses every button: %s', { tags: 'slow' }, (stationId) => {
  const { wrong } = runRobot({ stationId, seed: 2, minutes: 0.5, pace: 6 })
  // Loading tidies up what somebody who left has left behind.
  expect(Object.values(wrong).map(({ first }) => first).filter((text) => !text.includes('loading changes'))).toEqual([])
})
