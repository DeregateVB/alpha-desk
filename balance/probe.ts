import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { runTick } from '../src/engine/tick'
import { getOfficeTier } from '../src/engine/office'
import { getWorth } from './measures'
import { growFirm, startFirm } from './firmJourney'
import { TEST_PLAYERS } from './testPlayers'
import type { GameState } from '../src/types/game'
const show = (s: GameState) => `${Math.round(getWorth(s))} ${getOfficeTier(s).id} ${s.staff.map((m) => `${m.role}:${m.level}/${Math.max(...Object.values(m.skills)).toFixed(0)}`).join(' ')} fund=${!!s.fund}`
declare const process: { argv: string[] }
const [, , mode, id, seedText, hoursText] = process.argv
const play = TEST_PLAYERS.find((p) => p.id === id)!.play
const seed = Number(seedText)
if (mode === 'fast') growFirm(startFirm(seed), Number(hoursText), play, (s, day) => { if ([1, 2, 5, 10, 15, 50, 100, 200].includes(day / 3600)) console.log('fast', id, seed, day / 3600, 'h', show(s)) })
else {
  let s = startFirm(seed)
  for (let day = 1; day <= Number(hoursText) * 3600; day++) {
    s = play(s)
    for (let i = 0; i < TICKS_PER_DAY; i++) s = runTick(s, TICK_DT)
    if (day % 1800 === 0) console.log('real', id, seed, day / 3600, 'h', show(s))
  }
}
