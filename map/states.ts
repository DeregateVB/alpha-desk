import type { Phase, PointState } from './types'

/** The words, colours and signs of every state. The sign keeps them apart without colours. */
export const STATES: Readonly<Record<PointState, { label: string; sign: string; text: string; box: string }>> = {
  game: { label: 'In the game', sign: '●', text: 'text-up', box: 'border-up' },
  building: { label: 'Being built', sign: '◐', text: 'text-amber', box: 'border-amber' },
  planned: { label: 'Planned', sign: '○', text: 'text-[#7cb7ff]', box: 'border-[#7cb7ff]' },
  idea: { label: 'Only an idea', sign: '◇', text: 'text-[#c9a6ff]', box: 'border-[#c9a6ff]' },
}

export const STATE_IDS = Object.keys(STATES) as PointState[]

/** In the order of a long game. */
export const PHASES: Readonly<Record<Phase, { label: string; goal: string }>> = {
  early: { label: 'First hours', goal: 'Simple automation that works from the start, and a few choices that matter.' },
  middle: { label: 'After that', goal: 'Smarter people and more rules. You decide about directions, not about single steps.' },
  late: { label: 'Much later', goal: 'Everything runs alone, and the fun is in tuning it.' },
}

export const PHASE_IDS = Object.keys(PHASES) as Phase[]

export const REVIEW_KINDS = {
  click: 'Clicks without a reason',
  watch: 'You only watch',
} as const
