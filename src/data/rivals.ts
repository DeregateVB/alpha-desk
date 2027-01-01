import type { RivalEvent, RivalEventKind } from '../types/game'

/** Words of the rival firms. Anything here can be changed or deleted at any time. */

/** `{}` is the last name of the founder. */
export const RIVAL_NAMES: readonly string[] = [
  '{} & Partners',
  '{} Capital',
  '{} Trading',
  'House {}',
  '{} & Daughters',
  '{} Brothers',
  'North Star {}',
  '{} Street Traders',
]

/** The story of a rival firm, in words. */
export const RIVAL_EVENTS: Readonly<Record<RivalEventKind, { text: (event: RivalEvent) => string; tone: 'up' | 'down' | 'mixed' }>> = {
  opened: { text: ({ name }) => `${name} opens a firm next door`, tone: 'mixed' },
  joined: { text: ({ name }) => `${name} starts there`, tone: 'up' },
  replaced: { text: ({ name, other }) => `${name} takes the seat of ${other ?? 'somebody'}, who has to go`, tone: 'mixed' },
  letGo: { text: ({ name }) => `${name} has to go`, tone: 'down' },
  left: { text: ({ name }) => `${name} comes to you`, tone: 'down' },
  stayed: { text: ({ name }) => `You asked ${name}, who stays there`, tone: 'mixed' },
  course: { text: ({ name, other }) => `${name} is sent on a course: ${other ?? 'something new'}`, tone: 'up' },
  moved: { text: ({ name }) => `They move into a larger office: ${name}`, tone: 'up' },
  gear: { text: ({ name }) => `They buy for the office: ${name}`, tone: 'mixed' },
  careful: { text: () => 'They hold more cash and buy less for a while', tone: 'mixed' },
  eased: { text: () => 'They are back to their usual ways', tone: 'mixed' },
  emboldened: { text: () => 'They feel bold and spend more freely', tone: 'mixed' },
  star: { text: ({ name }) => `${name} has become a star`, tone: 'up' },
}
