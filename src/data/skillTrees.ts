import { lastsTicks } from './pace'
import { MASTERY_COST } from './config'
import type { StaffRole, SkillBranch, SkillTree, SkillStep } from '../types/game'

/**
 * What people can learn with their skill points. The skill level says how well
 * someone works, and the tree decides how they work.
 *
 * A branch is learned from top to bottom. A `fork` is a place where a person takes one
 * of several steps. To add content, append a step, another way in a fork or a branch. All can also be deleted: whoever had learned a step gets the points
 * back. Never reuse the id of a step or branch for something else.
 *
 * Keep every choice open: a branch should be the best one in some situation and
 * not in others. `npm run balance -- skill-trees` checks this for traders, and
 * `factory-trees` for the people who run a factory.
 */
export const step = (cost: number, perk: Omit<SkillStep, 'kind' | 'cost'>): SkillStep => ({
  kind: 'skill',
  cost,
  ...perk,
})

/**
 * The last step of a branch, for someone who has done this for a long time. A plan
 * learns the ordinary steps of all its branches first.
 */
export const mastery = (perk: Omit<SkillStep, 'kind' | 'cost' | 'isMastery'>): SkillStep => ({
  ...step(MASTERY_COST, perk),
  isMastery: true,
})

/** Steps of which a person can learn only one. The first point of a branch where it takes a side. */
export const fork = (
  cost: number,
  choice: string,
  ...perks: readonly Omit<SkillStep, 'kind' | 'cost' | 'choice'>[]
): SkillStep[] => perks.map((perk) => ({ ...step(cost, perk), choice }))

/** Pays off with a lot of money to invest. */
const BIG_BOOK: SkillBranch = {
  id: 'trader-big-book',
  name: 'Big book',
  description: 'Handles more money, for a higher wage. Best once a firm has more cash than its traders can handle.',
  steps: [
    step(1, {
      id: 'trader-larger-book',
      name: 'Larger book',
      description: 'Handles more money well.',
      modifiers: { bookLimitMult: 1.25 },
    }),
    step(2, {
      id: 'trader-conviction',
      name: 'Conviction',
      description: 'Puts more into each idea. Good calls and mistakes both count for more.',
      modifiers: { bookLimitMult: 1.2, positionShareMult: 1.3 },
    }),
    ...fork(
      3,
      'trader-book-way',
      {
        id: 'trader-star',
        name: 'Star trader',
        description: 'Runs a huge book, and wants to be paid for it.',
        modifiers: { bookLimitMult: 1.6, salaryMult: 1.4 },
      },
      {
        id: 'trader-few-but-right',
        name: 'Few, but right',
        description: 'Would rather be right with less money than busy with more.',
        modifiers: { outputMult: 1.12, bookLimitMult: 0.9 },
      },
    ),
    mastery({
      id: 'trader-house-account',
      name: 'House account',
      description: 'Moves the money of a whole department, and is hardly ever home.',
      modifiers: { bookLimitMult: 1.8, burnoutRateMult: 1.2 },
    }),
  ],
}

/** Pays off for beginners, who fall for hype, and for a small firm. */
const DISCIPLINE: SkillBranch = {
  id: 'trader-discipline',
  name: 'Discipline',
  description: 'Fewer mistakes and steadier results. Best for beginners. A top trader already sees through hype.',
  steps: [
    step(1, {
      id: 'trader-cool-head',
      name: 'Cool head',
      description: 'Falls less for stocks that everyone talks about.',
      modifiers: { temptationMult: 0.75 },
    }),
    step(2, {
      id: 'trader-spread-risk',
      name: 'Spread the risk',
      description: 'Puts less into each idea, and sleeps better.',
      modifiers: { positionShareMult: 0.85, burnoutRateMult: 0.9 },
    }),
    ...fork(
      3,
      'trader-discipline-way',
      {
        id: 'trader-by-the-rules',
        name: 'Plays by the rules',
        description: 'Hardly ever chases a rise or panics, but stays away from big sums.',
        modifiers: { temptationMult: 0.6, bookLimitMult: 0.8 },
      },
      {
        id: 'trader-diary',
        name: 'Trading diary',
        description: 'Writes down every mistake, and learns from it.',
        modifiers: { temptationMult: 0.85, xpMult: 1.3 },
      },
    ),
    mastery({
      id: 'trader-iron-nerves',
      name: 'Iron nerves',
      description: 'Nothing on a screen gets this person excited any more, big sums included.',
      modifiers: { temptationMult: 0.5, burnoutRateMult: 0.8, bookLimitMult: 0.85 },
    }),
  ],
}

/** Pays off on a sector or a single asset. */
const SPECIALIST: SkillBranch = {
  id: 'trader-specialist',
  name: 'Specialist',
  description: 'Knows one corner of the market very well. Best on a sector or ticker, and worse on the whole portfolio.',
  steps: [
    step(1, {
      id: 'trader-home-turf',
      name: 'Home turf',
      description: 'Better on a narrow assignment, worse on a wide one.',
      modifiers: { macroFocusMult: 0.95, sectorFocusMult: 1.1, tickerFocusMult: 1.1 },
    }),
    step(2, {
      id: 'trader-good-contacts',
      name: 'Good contacts',
      description: 'Hears more about a few companies, and less about all others.',
      modifiers: { macroFocusMult: 0.92, sectorFocusMult: 1.18, tickerFocusMult: 1.12 },
    }),
    ...fork(
      3,
      'trader-specialist-way',
      {
        id: 'trader-authority',
        name: 'Authority',
        description: 'The first name people think of in this field.',
        modifiers: { macroFocusMult: 0.9, sectorFocusMult: 1.2, tickerFocusMult: 1.2, salaryMult: 1.15 },
      },
      {
        id: 'trader-one-company',
        name: 'One company',
        description: 'Knows every shop, every boss and every rumour of a single company.',
        modifiers: { macroFocusMult: 0.85, sectorFocusMult: 0.95, tickerFocusMult: 1.45 },
      },
    ),
    mastery({
      id: 'trader-oracle',
      name: 'Oracle',
      description: 'Knows what a company will do before its board does. Lost anywhere else.',
      modifiers: { macroFocusMult: 0.85, sectorFocusMult: 1.25, tickerFocusMult: 1.25 },
    }),
  ],
}

/** Pays off with traders on the same assets. */
const DEEP_RESEARCH: SkillBranch = {
  id: 'analyst-deep-research',
  name: 'Deep research',
  description: 'Better help for traders who cover the same assets.',
  steps: [
    step(1, {
      id: 'analyst-field-visits',
      name: 'Field visits',
      description: 'Better research, but travel is tiring.',
      modifiers: { researchMult: 1.12, burnoutRateMult: 1.1 },
    }),
    step(2, {
      id: 'analyst-own-models',
      name: 'Own models',
      description: 'Sees what the usual models miss.',
      modifiers: { researchMult: 1.18 },
    }),
    ...fork(
      3,
      'analyst-research-way',
      {
        id: 'analyst-star',
        name: 'Star analyst',
        description: 'The best research on the street, at a price.',
        modifiers: { researchMult: 1.25, salaryMult: 1.25 },
      },
      {
        id: 'analyst-quiet-expert',
        name: 'Quiet expert',
        description: 'Not famous, not expensive, and always at the desk.',
        modifiers: { researchMult: 1.12, salaryMult: 0.85, burnoutRateMult: 0.85 },
      },
    ),
    mastery({
      id: 'analyst-life-work',
      name: "Life's work",
      description: 'Wrote the book that everyone else learns from, and lives at the desk.',
      modifiers: { researchMult: 1.35, burnoutRateMult: 1.2 },
    }),
  ],
}

/** Pays off with one or two traders who stay for a long time. */
const RIGHT_HAND: SkillBranch = {
  id: 'analyst-right-hand',
  name: 'Right hand',
  description: 'Gets more out of knowing a trader, and teaches while helping.',
  steps: [
    step(1, {
      id: 'analyst-second-chair',
      name: 'Second chair',
      description: 'Sits where the orders are made, and listens.',
      modifiers: { bondMult: 1.5, coachingMult: 1.2 },
    }),
    step(2, {
      id: 'analyst-half-sentences',
      name: 'Half sentences',
      description: 'The other one finishes them.',
      modifiers: { bondMult: 1.6, researchMult: 1.05 },
    }),
    ...fork(
      3,
      'analyst-hand-way',
      {
        id: 'analyst-one-partner',
        name: 'One partner',
        description: 'Picks somebody good, and stays with them.',
        modifiers: { bondMult: 1.8, digMult: 0.8 },
        leanings: { stars: 0.6, digging: -0.2 },
      },
      {
        id: 'analyst-rounds',
        name: 'Morning rounds',
        description: 'Stops at every desk with coffee and a question.',
        modifiers: { reviewMult: 1.4, coachingMult: 1.5, burnoutRateMult: 1.1 },
        leanings: { stars: -0.4 },
      },
    ),
    mastery({
      id: 'analyst-old-friends',
      name: 'Old friends',
      description: 'They have seen every kind of market from the same two chairs.',
      modifiers: { bondMult: 2, coachingMult: 1.4, salaryMult: 1.1 },
    }),
  ],
}

/** Pays off in a large or young team. */
const MENTOR: SkillBranch = {
  id: 'analyst-mentor',
  name: 'Mentor',
  description: 'Makes the whole team learn faster and tire less.',
  steps: [
    step(1, {
      id: 'analyst-open-door',
      name: 'Open door',
      description: 'Always has time for a question.',
      modifiers: {},
      firmModifiers: { traderXpMult: 1.1, analystXpMult: 1.1 },
    }),
    step(2, {
      id: 'analyst-team-spirit',
      name: 'Team spirit',
      description: 'Everyone in the firm lasts longer, but the own work suffers a little.',
      modifiers: { outputMult: 0.95 },
      firmModifiers: { burnoutRateMult: 0.88 },
    }),
    ...fork(
      3,
      'analyst-mentor-way',
      {
        id: 'analyst-academy',
        name: 'Academy',
        description: 'Runs courses for the whole firm. That takes time away from research.',
        modifiers: { outputMult: 0.9 },
        firmModifiers: { traderXpMult: 1.3, analystXpMult: 1.3, burnoutRateMult: 0.9 },
      },
      {
        id: 'analyst-good-listener',
        name: 'Good listener',
        description: 'People who come in with a problem leave with a smile.',
        modifiers: { outputMult: 0.95 },
        firmModifiers: { moraleOffset: 0.04, burnoutRateMult: 0.9 },
      },
    ),
    mastery({
      id: 'analyst-old-master',
      name: 'Old master',
      description: 'Half the street once learned here. Little time is left for own research.',
      modifiers: { outputMult: 0.9 },
      firmModifiers: { traderXpMult: 1.35, analystXpMult: 1.35, moraleOffset: 0.02 },
    }),
  ],
}

/** Pays off for a firm that trades a lot or relies on automation rules. */
const SYSTEMS: SkillBranch = {
  id: 'analyst-systems',
  name: 'Systems',
  description: 'Cheaper orders, faster rules and earlier warnings.',
  steps: [
    step(1, {
      id: 'analyst-order-routing',
      name: 'Order routing',
      description: 'Finds the cheapest way to place every order of the firm.',
      modifiers: {},
      firmModifiers: { feeMult: 0.92, slippageMult: 0.92 },
    }),
    step(2, {
      id: 'analyst-early-warning',
      name: 'Early warning',
      description: 'Sees the next market shift sooner.',
      modifiers: {},
      firmModifiers: { macroLeadTimeTicks: lastsTicks('short', 0.5) },
    }),
    ...fork(
      3,
      'analyst-systems-way',
      {
        id: 'analyst-control-room',
        name: 'Control room',
        description: 'Keeps an eye on all rules day and night, which is exhausting.',
        modifiers: { burnoutRateMult: 1.15 },
        firmModifiers: { automationTickSpeedMult: 1.4, feeMult: 0.9, slippageMult: 0.9 },
      },
      {
        id: 'analyst-weather-station',
        name: 'Weather station',
        description: 'Watches the whole economy, so that nobody is surprised.',
        modifiers: { salaryMult: 1.1 },
        firmModifiers: { macroLeadTimeTicks: lastsTicks('short', 1.2) },
      },
    ),
    mastery({
      id: 'analyst-machine-room',
      name: 'Machine room',
      description: 'Everything runs by itself, as long as someone never sleeps.',
      modifiers: { burnoutRateMult: 1.2 },
      firmModifiers: { automationTickSpeedMult: 1.5, feeMult: 0.85, slippageMult: 0.85 },
    }),
  ],
}

/** Pays off for beginners at the desk, and for whoever cannot afford a large loss. */
const SAFETY_NET: SkillBranch = {
  id: 'risk-safety-net',
  name: 'Safety net',
  description: 'Steps in sooner and for longer.',
  steps: [
    step(1, {
      id: 'risk-early-exit',
      name: 'Early exit',
      description: 'Worries about large positions sooner.',
      modifiers: { cautionMult: 1.25 },
    }),
    step(2, {
      id: 'risk-long-memory',
      name: 'Long memory',
      description: 'What was closed stays closed for longer.',
      modifiers: { stopDaysMult: 1.5 },
    }),
    ...fork(
      3,
      'risk-net-way',
      {
        id: 'risk-no-exceptions',
        name: 'No exceptions',
        description: 'Nobody gets a large wild position past this desk.',
        modifiers: { cautionMult: 1.5, watchMult: 1.2, burnoutRateMult: 1.1 },
        leanings: { strict: 0.4 },
      },
      {
        id: 'risk-talk-first',
        name: 'Talk first',
        description: 'Asks what the plan was. Traders learn from that.',
        modifiers: { cautionMult: 1.2 },
        firmModifiers: { traderXpMult: 1.15 },
      },
    ),
    mastery({
      id: 'risk-fortress',
      name: 'Fortress',
      description: 'Nothing gets through. Now and then that includes a good idea.',
      modifiers: { cautionMult: 1.6, stopDaysMult: 1.3 },
    }),
  ],
}

/** Pays off with good traders, who should be left alone most of the time. */
const SHARP_EYE: SkillBranch = {
  id: 'risk-sharp-eye',
  name: 'Sharp eye',
  description: 'Steps in only when it really matters. Losses can get larger.',
  steps: [
    step(1, {
      id: 'risk-light-touch',
      name: 'Light touch',
      description: 'Trusts the traders more.',
      modifiers: { cautionMult: 0.8 },
      leanings: { strict: -0.2 },
    }),
    step(2, {
      id: 'risk-second-look',
      name: 'Second look',
      description: 'Judges every position better, and lifts a stop sooner.',
      modifiers: { outputMult: 1.1, stopDaysMult: 0.7 },
    }),
    ...fork(
      3,
      'risk-eye-way',
      {
        id: 'risk-chief',
        name: 'Chief of risk',
        description: 'Rarely wrong, and wants to be paid for it.',
        modifiers: { outputMult: 1.15, salaryMult: 1.3 },
      },
      {
        id: 'risk-trust',
        name: 'Trust',
        description: 'Traders sleep better when nobody looks over their shoulder.',
        modifiers: { cautionMult: 0.8 },
        firmModifiers: { moraleOffset: 0.02, burnoutRateMult: 0.93 },
      },
    ),
    mastery({
      id: 'risk-sixth-sense',
      name: 'Sixth sense',
      description: 'Feels trouble in the numbers, and trusts everyone a little more than is safe.',
      modifiers: { outputMult: 1.2, cautionMult: 0.85 },
    }),
  ],
}

/** Pays off in a large office. */
const CLEAN_HOUSE: SkillBranch = {
  id: 'office-clean-house',
  name: 'Clean house',
  description: 'Cleaners get more done, so fewer are needed.',
  steps: [
    step(1, {
      id: 'office-good-tools',
      name: 'Good tools',
      description: 'Buys machines that clean faster.',
      modifiers: { cleaningMult: 1.2 },
    }),
    step(2, {
      id: 'office-night-shift',
      name: 'Night shift',
      description: 'Cleaners work when nobody is in the way. Someone has to let them in.',
      modifiers: { cleaningMult: 1.3, burnoutRateMult: 1.1 },
    }),
    ...fork(
      3,
      'office-clean-way',
      {
        id: 'office-facility-pro',
        name: 'Facility pro',
        description: 'Runs the building like a clock, at a price.',
        modifiers: { cleaningMult: 1.3, salaryMult: 1.2 },
        firmModifiers: { burnoutRateMult: 0.96 },
      },
      {
        id: 'office-everyone-helps',
        name: 'Everyone helps',
        description: 'A cleaning plan for all. It saves money, and nobody likes it.',
        modifiers: { cleaningMult: 1.7 },
        firmModifiers: { moraleOffset: -0.015 },
      },
    ),
    mastery({
      id: 'office-spotless',
      name: 'Spotless',
      description: 'You could eat from the floor. Nobody dares to.',
      modifiers: { cleaningMult: 1.6 },
      firmModifiers: { moraleOffset: -0.01 },
    }),
  ],
}

/** Pays off where there is little to clean. */
const GOOD_HOST: SkillBranch = {
  id: 'office-good-host',
  name: 'Good host',
  description: 'Looks after the people instead of the rooms.',
  steps: [
    step(1, {
      id: 'office-real-coffee',
      name: 'Real coffee',
      description: 'A small thing that everyone notices.',
      modifiers: { hostMult: 1.15 },
      firmModifiers: { moraleOffset: 0.02 },
    }),
    step(2, {
      id: 'office-quiet-room',
      name: 'Quiet room',
      description: 'A place to breathe. The cleaners get less attention.',
      modifiers: { cleaningMult: 0.9 },
      firmModifiers: { burnoutRateMult: 0.93 },
    }),
    ...fork(
      3,
      'office-host-way',
      {
        id: 'office-heart',
        name: 'Heart of the firm',
        description: 'Everyone comes here with their worries, which takes its toll.',
        modifiers: { salaryMult: 1.2, burnoutRateMult: 1.2, hostMult: 1.4 },
        firmModifiers: { moraleOffset: 0.04, burnoutRateMult: 0.92 },
      },
      {
        id: 'office-fixed-hours',
        name: 'Fixed hours',
        description: 'Switches off the lights at six. Work has to wait.',
        modifiers: { burnoutRateMult: 0.8 },
        firmModifiers: { burnoutRateMult: 0.84 },
      },
    ),
    mastery({
      id: 'office-second-home',
      name: 'Second home',
      description: 'People come here to feel better, whatever the floor looks like.',
      modifiers: { cleaningMult: 0.8, salaryMult: 1.15 },
      firmModifiers: { moraleOffset: 0.04, burnoutRateMult: 0.88 },
    }),
  ],
}

/** The desk is never empty. */
const CONDUCTOR: SkillBranch = {
  id: 'office-conductor',
  name: 'Conductor',
  description: 'Everyone comes and goes at the right moment. It feels a bit like a railway station.',
  steps: [
    step(1, {
      id: 'office-stopwatch',
      name: 'Stopwatch',
      description: 'Knows how long a coffee takes.',
      modifiers: { breakMult: 1.2 },
    }),
    step(2, {
      id: 'office-short-ways',
      name: 'Short ways',
      description: 'The kitchen is next to the desks now. So is the noise.',
      modifiers: { breakMult: 1.25, hostMult: 1.1 },
      firmModifiers: { moraleOffset: -0.005 },
    }),
    ...fork(
      3,
      'office-conductor-way',
      {
        id: 'office-drummer',
        name: 'Drummer',
        description: 'Sets the beat, and the room follows. Nobody can do it forever.',
        modifiers: { hostMult: 1.5, burnoutRateMult: 1.15 },
        leanings: { output: 0.3 },
      },
      {
        id: 'office-power-nap',
        name: 'Power naps',
        description: 'Ten minutes on the sofa, and back to work.',
        modifiers: { breakMult: 1.5, cleaningMult: 0.9 },
      },
    ),
    mastery({
      id: 'office-orchestra',
      name: 'One orchestra',
      description: 'Everyone knows when it is their turn. Nobody has seen the notes.',
      modifiers: { hostMult: 1.4, breakMult: 1.4, salaryMult: 1.15 },
    }),
  ],
}

/** Money first, and the people notice it. */
const PENNY_PINCHER: SkillBranch = {
  id: 'office-penny-pincher',
  name: 'Penny-pincher',
  description: 'The office costs less. It also feels like it.',
  steps: [
    step(1, {
      id: 'office-both-sides',
      name: 'Prints on both sides',
      description: 'Paper has two of them, after all.',
      modifiers: { rentMult: 0.94 },
    }),
    step(2, {
      id: 'office-old-landlord',
      name: 'Knows the landlord',
      description: 'They went to school together. He still owes them something.',
      modifiers: { rentMult: 0.9 },
    }),
    step(3, {
      id: 'office-cold-rooms',
      name: 'Heating at sixteen',
      description: 'A pullover costs less than gas.',
      modifiers: { rentMult: 0.82 },
      firmModifiers: { moraleOffset: -0.015 },
    }),
    mastery({
      id: 'office-hard-bargain',
      name: 'Hard bargain',
      description: 'The landlord cried a little, and signed.',
      modifiers: { rentMult: 0.7, hostMult: 0.8 },
      firmModifiers: { moraleOffset: -0.015 },
    }),
  ],
}

/** For whoever wants the best people in town, and more of them. */
const HEADHUNTER: SkillBranch = {
  id: 'hr-headhunter',
  name: 'Headhunter',
  description: 'Meets more people before inviting one. The own team notices it.',
  steps: [
    step(1, {
      id: 'hr-coffee-chats',
      name: 'Coffee with strangers',
      description: 'Everybody is a candidate. They just do not know it yet.',
      modifiers: { inviteMult: 1.2 },
    }),
    step(2, {
      id: 'hr-every-party',
      name: 'At every party',
      description: 'Leaves with ten new numbers, and comes in late the next morning.',
      modifiers: { inviteMult: 1.25, burnoutRateMult: 1.08 },
    }),
    ...fork(
      3,
      'hr-hunter-way',
      {
        id: 'hr-poacher',
        name: 'Poacher',
        description: 'Knows who is unhappy elsewhere. The own team wonders who is next.',
        modifiers: { inviteMult: 1.45 },
        firmModifiers: { moraleOffset: -0.01 },
      },
      {
        id: 'hr-campus',
        name: 'Friend of the professors',
        description: 'Hears first who was the best of the class, and who only says so.',
        modifiers: { inviteMult: 1.15, insightMult: 1.25 },
      },
    ),
    mastery({
      id: 'hr-everyones-number',
      name: 'Has everyone\'s number',
      description: 'One evening of calls, and the whole city knows that you are hiring.',
      modifiers: { inviteMult: 1.6, coachingMult: 0.8 },
    }),
  ],
}

/** Pays off while the player looks for new people. */
const SHARP_QUESTIONS: SkillBranch = {
  id: 'hr-sharp-questions',
  name: 'Sharp questions',
  description: 'More comes out of each talk.',
  steps: [
    step(1, {
      id: 'hr-second-question',
      name: 'Second question',
      description: 'The first answer was practised. The second one was not.',
      modifiers: { insightMult: 1.2 },
    }),
    step(2, {
      id: 'hr-old-bosses',
      name: 'Calls old bosses',
      description: 'Knows people in every firm in town, and calls them all.',
      modifiers: { insightMult: 1.3, burnoutRateMult: 1.1 },
    }),
    step(3, {
      id: 'hr-open-book',
      name: 'Open book',
      description: 'People leave the room and wonder why they said all that. The team is a bit careful now.',
      modifiers: { insightMult: 1.5 },
      firmModifiers: { moraleOffset: -0.01 },
    }),
    mastery({
      id: 'hr-reads-the-room',
      name: 'Reads the room',
      description: 'Knows what someone is like before they sit down. That is hard to switch off.',
      modifiers: { insightMult: 1.6, burnoutRateMult: 1.15 },
    }),
  ],
}

/** Pays off once the team is complete. */
const OPEN_DOOR: SkillBranch = {
  id: 'hr-open-door',
  name: 'Open door',
  description: 'Looks after the people who are here already.',
  steps: [
    step(1, {
      id: 'hr-birthday-list',
      name: 'Birthday list',
      description: 'Nobody is forgotten.',
      modifiers: { coachingMult: 1.1 },
      firmModifiers: { moraleOffset: 0.01 },
    }),
    step(2, {
      id: 'hr-first-aid',
      name: 'First aid talk',
      description: 'Sees who is tired before they do. That leaves less time for candidates.',
      modifiers: { insightMult: 0.9 },
      firmModifiers: { burnoutRateMult: 0.94 },
    }),
    step(3, {
      id: 'hr-good-place',
      name: 'A good place to work',
      description: 'People learn from each other, and stay longer in the evening than anyone asked for.',
      modifiers: { salaryMult: 1.2, insightMult: 0.9, coachingMult: 1.15 },
      firmModifiers: { traderXpMult: 1.08, analystXpMult: 1.08, moraleOffset: 0.02 },
    }),
    mastery({
      id: 'hr-one-big-family',
      name: 'One big family',
      description: 'The team looks after itself. Nobody likes to ask family the hard questions.',
      modifiers: { insightMult: 0.8, salaryMult: 1.15, coachingMult: 1.2 },
      firmModifiers: { moraleOffset: 0.03, burnoutRateMult: 0.92 },
    }),
  ],
}

/** Nearly everything for a few. */
const BACKS_WINNERS: SkillBranch = {
  id: 'desk-backs-winners',
  name: 'Backs winners',
  description: 'More money for whoever gets the attention. Traders without it have to do with less.',
  steps: [
    step(1, {
      id: 'desk-good-word',
      name: 'A good word',
      description: 'One call, and there is more to work with.',
      modifiers: { backingMult: 1.15 },
    }),
    step(2, {
      id: 'desk-star-table',
      name: 'Table for the stars',
      description: 'Lunch is always with the best. The others eat at their desks.',
      modifiers: { backingMult: 1.3, coachingMult: 0.85 },
      leanings: { stars: 0.3 },
    }),
    ...fork(
      3,
      'desk-winner-way',
      {
        id: 'desk-big-stage',
        name: 'The big stage',
        description: 'Builds the whole desk around a few names.',
        modifiers: { backingMult: 1.5, coachingMult: 0.8 },
        leanings: { stars: 0.4 },
      },
      {
        id: 'desk-sees-through',
        name: 'Sees through luck',
        description: 'A lucky week does not count. Neither does an unlucky one.',
        modifiers: { outputMult: 1.1, temptationMult: 0.5 },
      },
    ),
    mastery({
      id: 'desk-king-maker',
      name: 'Kingmaker',
      description: 'Half the famous traders in town owe their name to this person, who also wants to be paid like it.',
      modifiers: { backingMult: 1.6, salaryMult: 1.3 },
    }),
  ],
}

/** Less money now, better people later. */
const ONE_TEAM: SkillBranch = {
  id: 'desk-one-team',
  name: 'One team',
  description: 'Traders learn more from the attention they get, and it goes round. That costs some of the money it would move.',
  steps: [
    step(1, {
      id: 'desk-morning-round',
      name: 'Morning round',
      description: 'Everyone says what they plan, and why.',
      modifiers: { coachingMult: 1.3 },
    }),
    step(2, {
      id: 'desk-open-books',
      name: 'Open books',
      description: 'Every closed trade is on the wall, the bad ones too.',
      modifiers: { coachingMult: 1.35, backingMult: 0.95 },
      leanings: { stars: -0.3 },
    }),
    ...fork(
      3,
      'desk-team-way',
      {
        id: 'desk-school',
        name: 'A school of its own',
        description: 'People come here to become good, and go home late.',
        modifiers: { coachingMult: 1.6, backingMult: 0.85 },
      },
      {
        id: 'desk-one-for-all',
        name: 'One for all',
        description: 'Whoever has a bad day is not alone with it.',
        modifiers: { coachingMult: 1.1 },
        firmModifiers: { moraleOffset: 0.02, burnoutRateMult: 0.94 },
        leanings: { stars: -0.3 },
      },
    ),
    mastery({
      id: 'desk-legacy',
      name: 'Legacy',
      description: 'Talks more about the people than about the money.',
      modifiers: { coachingMult: 1.9, backingMult: 0.9 },
    }),
  ],
}

/** Money never stays where it does nothing. */
const ALWAYS_THERE: SkillBranch = {
  id: 'desk-always-there',
  name: 'Always there',
  description: 'Looks at the desk far more often, so attention never goes cold and nobody who is away keeps the money for long. Hard to keep up.',
  steps: [
    step(1, {
      id: 'desk-walks-around',
      name: 'Walks around',
      description: 'Hears more on the way to the coffee machine than in any meeting.',
      modifiers: { reviewMult: 1.4 },
    }),
    step(2, {
      id: 'desk-second-wind',
      name: 'Second wind',
      description: 'Knows what to say to someone tired. It never takes more than a minute.',
      modifiers: { reviewMult: 1.25, momentMult: 1.4 },
    }),
    ...fork(
      3,
      'desk-watch-way',
      {
        id: 'desk-every-minute',
        name: 'Every minute counts',
        description: 'Decides, and decides again. Now and then because of nothing.',
        modifiers: { reviewMult: 1.9, temptationMult: 1.3, burnoutRateMult: 1.1 },
      },
      {
        id: 'desk-steady-hand',
        name: 'Steady hand',
        description: 'Is there early, and still thinks first.',
        modifiers: { reviewMult: 1.2, temptationMult: 0.7, outputMult: 1.05 },
      },
    ),
    mastery({
      id: 'desk-everywhere',
      name: 'Everywhere at once',
      description: 'People have stopped asking how.',
      modifiers: { reviewMult: 2, momentMult: 1.5, burnoutRateMult: 1.15 },
    }),
  ],
}

/** Pays off while there are customers left to win. */
const EXPANSION: SkillBranch = {
  id: 'manager-expansion',
  name: 'Expansion',
  description: 'Wins customers faster and keeps up with them. Best while the company is small next to its market.',
  steps: [
    step(1, {
      id: 'manager-ready-to-grow',
      name: 'Ready to grow',
      description: 'New people and lines cause less trouble, and builders finish on time.',
      modifiers: {},
      factoryModifiers: { growthMult: 1.2, buildTimeMult: 0.8 },
    }),
    step(2, {
      id: 'manager-good-name',
      name: 'Good name',
      description: 'Happy customers tell more people.',
      modifiers: {},
      factoryModifiers: { wordOfMouthMult: 1.25 },
    }),
    ...fork(
      3,
      'manager-expansion-way',
      {
        id: 'manager-empire',
        name: 'Empire builder',
        description: 'Thinks big, and wants to be paid like it.',
        modifiers: { salaryMult: 1.4 },
        factoryModifiers: { growthMult: 1.25, wordOfMouthMult: 1.3, buildTimeMult: 0.7 },
      },
      {
        id: 'manager-steady-growth',
        name: 'Steady growth',
        description: 'One new thing after the other, and each of them well.',
        modifiers: {},
        factoryModifiers: { growthMult: 1.45, wordOfMouthMult: 1.05 },
      },
    ),
    mastery({
      id: 'manager-household-name',
      name: 'Household name',
      description: 'Everyone in the country knows this company, and it has to live up to its name.',
      modifiers: { salaryMult: 1.3 },
      factoryModifiers: { growthMult: 1.35, wordOfMouthMult: 1.4, siteUpkeepMult: 1.05 },
    }),
  ],
}

/** Pays off without other key people. */
const ALL_ROUNDER: SkillBranch = {
  id: 'manager-all-rounder',
  name: 'All-rounder',
  description: 'Better at every job that nobody else has. Best in a small company, and worth nothing once all jobs are filled.',
  steps: [
    step(1, {
      id: 'manager-hands-on',
      name: 'Hands on',
      description: 'Knows every corner of the factory.',
      modifiers: {},
      factoryModifiers: { sideJobMult: 1.15 },
    }),
    step(2, {
      id: 'manager-many-hats',
      name: 'Many hats',
      description: 'Does two jobs before lunch.',
      modifiers: {},
      factoryModifiers: { sideJobMult: 1.2 },
    }),
    ...fork(
      3,
      'manager-all-rounder-way',
      {
        id: 'manager-does-it-all',
        name: 'Does it all',
        description: 'Runs everything alone, and has less time for new customers.',
        modifiers: {},
        factoryModifiers: { sideJobMult: 1.25, wordOfMouthMult: 0.9 },
      },
      {
        id: 'manager-good-deputy',
        name: 'Good deputy',
        description: 'Helps out wherever someone is missing, without looking away from the workers.',
        modifiers: { salaryMult: 1.1 },
        factoryModifiers: { sideJobMult: 1.12, workMult: 1.02 },
      },
    ),
    mastery({
      id: 'manager-legend',
      name: 'Factory legend',
      description: 'Could build every product alone, and sometimes does.',
      modifiers: {},
      factoryModifiers: { sideJobMult: 1.35, growthMult: 0.95 },
    }),
  ],
}

/** Pays off with large sites and well-paid people. */
const LEAN_OFFICE: SkillBranch = {
  id: 'manager-lean-office',
  name: 'Lean office',
  description: 'Cuts what sites and key people cost. Best in a large company that has little left to win.',
  steps: [
    step(1, {
      id: 'manager-tidy-halls',
      name: 'Tidy halls',
      description: 'Nothing is heated or lit for nobody.',
      modifiers: {},
      factoryModifiers: { siteUpkeepMult: 0.88 },
    }),
    step(2, {
      id: 'manager-tough-contracts',
      name: 'Tough contracts',
      description: 'Talks the wages of all key people down.',
      modifiers: {},
      factoryModifiers: { keySalaryMult: 0.88 },
    }),
    ...fork(
      3,
      'manager-lean-way',
      {
        id: 'manager-cost-hunter',
        name: 'Cost hunter',
        description: 'Finds savings everywhere, but the company grows more slowly.',
        modifiers: {},
        factoryModifiers: { siteUpkeepMult: 0.75, keySalaryMult: 0.85, wordOfMouthMult: 0.85 },
      },
      {
        id: 'manager-repair-shop',
        name: 'Repair shop',
        description: 'Mends what others throw away.',
        modifiers: {},
        factoryModifiers: { siteUpkeepMult: 0.88, lineUpkeepMult: 0.65 },
      },
    ),
    mastery({
      id: 'manager-not-a-cent',
      name: 'Not a cent too much',
      description: 'Knows the price of every light bulb. Customers notice.',
      modifiers: {},
      factoryModifiers: { siteUpkeepMult: 0.65, keySalaryMult: 0.82, wordOfMouthMult: 0.85 },
    }),
  ],
}

/** Pays off where wages are a large part of the costs. */
const STRONG_TEAM: SkillBranch = {
  id: 'floor-strong-team',
  name: 'Strong team',
  description: 'Workers get more done. Best where many hands do the work, such as clothing.',
  steps: [
    step(1, {
      id: 'floor-clear-shifts',
      name: 'Clear shifts',
      description: 'Everyone knows what to do.',
      modifiers: {},
      factoryModifiers: { workMult: 1.02 },
    }),
    step(2, {
      id: 'floor-team-leaders',
      name: 'Team leaders',
      description: 'The best workers help the others.',
      modifiers: {},
      factoryModifiers: { workMult: 1.03 },
    }),
    step(3, {
      id: 'floor-role-model',
      name: 'Role model',
      description: 'People give everything for this boss, and are hard on the machines.',
      modifiers: {},
      factoryModifiers: { workMult: 1.04, lineUpkeepMult: 1.4 },
    }),
    mastery({
      id: 'floor-one-family',
      name: 'One team',
      description: 'Nobody goes home before the work is done, and the machines never rest.',
      modifiers: {},
      factoryModifiers: { workMult: 1.05, lineUpkeepMult: 1.4 },
    }),
  ],
}

/** Pays off where lines are expensive to buy and to run. */
const MACHINES: SkillBranch = {
  id: 'floor-machines',
  name: 'Machine expert',
  description: 'Lines make more and wear out less. Best where lines are expensive, such as cars.',
  steps: [
    step(1, {
      id: 'floor-fine-tuning',
      name: 'Fine tuning',
      description: 'Finds the right setting for every machine.',
      modifiers: {},
      factoryModifiers: { lineOutputMult: 1.08, lineUpkeepMult: 0.8 },
    }),
    step(2, {
      id: 'floor-quick-change',
      name: 'Quick change',
      description: 'Lines hardly ever stand still.',
      modifiers: {},
      factoryModifiers: { lineOutputMult: 1.12, lineUpkeepMult: 0.7 },
    }),
    step(3, {
      id: 'floor-machines-first',
      name: 'Machines first',
      description: 'Knows every screw, but hardly the names of the workers.',
      modifiers: {},
      factoryModifiers: { lineOutputMult: 1.2, lineUpkeepMult: 0.6, workMult: 0.99 },
    }),
    mastery({
      id: 'floor-machine-whisperer',
      name: 'Machine whisperer',
      description: 'Hears a broken bearing from the car park. People find that strange.',
      modifiers: {},
      factoryModifiers: { lineOutputMult: 1.25, lineUpkeepMult: 0.55, workMult: 0.99 },
    }),
  ],
}

/** Pays off while many people are hired. */
const TALENT_SCOUT: SkillBranch = {
  id: 'hiring-talent-scout',
  name: 'Talent scout',
  description: 'Finds more trained people, for less. Best while the company hires a lot.',
  steps: [
    step(1, {
      id: 'hiring-good-eye',
      name: 'Good eye',
      description: 'Sees who has done this before.',
      modifiers: {},
      factoryModifiers: { trainedHiresMult: 1.4 },
    }),
    step(2, {
      id: 'hiring-knows-everyone',
      name: 'Knows everyone',
      description: 'Hardly needs to advertise a job.',
      modifiers: {},
      factoryModifiers: { trainedHiresMult: 1.7, hireCostMult: 0.4 },
    }),
    step(3, {
      id: 'hiring-head-hunter',
      name: 'Head hunter',
      description: 'Takes the best people from others, who want a little more.',
      modifiers: {},
      factoryModifiers: { trainedHiresMult: 2.5, workerWageMult: 1.01 },
    }),
    mastery({
      id: 'hiring-first-call',
      name: 'First call',
      description: 'The best people ask here first, and know their price.',
      modifiers: {},
      factoryModifiers: { trainedHiresMult: 2.8, hireCostMult: 0.3, workerWageMult: 1.005 },
    }),
  ],
}

/** Pays off with a large team that stays. */
const LOYAL_CREW: SkillBranch = {
  id: 'hiring-loyal-crew',
  name: 'Loyal crew',
  description: 'People stay for less money, but hiring and firing gets expensive. Best with a large, steady team.',
  steps: [
    step(1, {
      id: 'hiring-long-contracts',
      name: 'Long contracts',
      description: 'A safe job is worth something.',
      modifiers: {},
      factoryModifiers: { workerWageMult: 0.99, hireCostMult: 1.8 },
    }),
    step(2, {
      id: 'hiring-canteen',
      name: 'Good canteen',
      description: 'Costs less than a raise.',
      modifiers: {},
      factoryModifiers: { workerWageMult: 0.985, hireCostMult: 1.8 },
    }),
    step(3, {
      id: 'hiring-family',
      name: 'Like a family',
      description: 'Nobody wants to leave, and nobody new gets in easily.',
      modifiers: {},
      factoryModifiers: { workerWageMult: 0.975, hireCostMult: 2.5, trainedHiresMult: 0.3 },
    }),
    mastery({
      id: 'hiring-for-life',
      name: 'A job for life',
      description: 'Grandparents worked here already. Strangers hardly find the door.',
      modifiers: {},
      factoryModifiers: { workerWageMult: 0.988, hireCostMult: 3, trainedHiresMult: 0.4 },
    }),
  ],
}

/** Pays off with many people to train and little money. */
const GROUP_COURSES: SkillBranch = {
  id: 'training-group-courses',
  name: 'Group courses',
  description: 'Trains more people for the same budget. Best with a small budget or many new people.',
  steps: [
    step(1, {
      id: 'training-full-class',
      name: 'Full class',
      description: 'No seat stays empty.',
      modifiers: {},
      factoryModifiers: { coursePriceMult: 0.7 },
    }),
    step(2, {
      id: 'training-own-teachers',
      name: 'Own teachers',
      description: 'Skilled workers teach the others.',
      modifiers: {},
      factoryModifiers: { coursePriceMult: 0.7 },
    }),
    step(3, {
      id: 'training-night-school',
      name: 'Night school',
      description: 'Twice as many courses, by a very busy officer.',
      modifiers: { salaryMult: 1.2 },
      factoryModifiers: { coursePriceMult: 0.4 },
    }),
    mastery({
      id: 'training-academy',
      name: 'Company academy',
      description: 'A school of its own, with a head who is hardly ever free.',
      modifiers: { salaryMult: 1.3 },
      factoryModifiers: { coursePriceMult: 0.5 },
    }),
  ],
}

/** Pays off once most people are trained. */
const CRAFT_SCHOOL: SkillBranch = {
  id: 'training-craft-school',
  name: 'Craft school',
  description: 'Trained people get even more done, but courses cost more. Best once most of the team is trained.',
  steps: [
    step(1, {
      id: 'training-practice',
      name: 'Practice',
      description: 'What people learn is used right away.',
      modifiers: {},
      factoryModifiers: { trainedOutputMult: 1.015 },
    }),
    step(2, {
      id: 'training-master-craft',
      name: 'Master craft',
      description: 'Fewer courses, but better ones.',
      modifiers: {},
      factoryModifiers: { trainedOutputMult: 1.025, coursePriceMult: 1.25 },
    }),
    step(3, {
      id: 'training-pride',
      name: 'Pride in the work',
      description: 'The trained ones set the pace for all.',
      modifiers: {},
      factoryModifiers: { trainedOutputMult: 1.035, coursePriceMult: 1.25 },
    }),
    mastery({
      id: 'training-guild',
      name: 'Guild',
      description: 'Whoever learns here is good for life. It takes time, and time is money.',
      modifiers: {},
      factoryModifiers: { trainedOutputMult: 1.055, coursePriceMult: 1.35 },
    }),
  ],
}

/** Pays off where goods are heavy, and once there is little left to win. */
const FULL_TRUCKS: SkillBranch = {
  id: 'logistics-full-trucks',
  name: 'Full trucks',
  description: 'The same goods need fewer trucks. Best for heavy goods, such as food, or in a market that is almost full.',
  steps: [
    step(1, {
      id: 'logistics-tight-packing',
      name: 'Tight packing',
      description: 'No truck leaves with air in it.',
      modifiers: {},
      factoryModifiers: { freightNeedMult: 0.95 },
    }),
    step(2, {
      id: 'logistics-round-trips',
      name: 'Round trips',
      description: 'Trucks bring something on the way back.',
      modifiers: {},
      factoryModifiers: { freightNeedMult: 0.92 },
    }),
    step(3, {
      id: 'logistics-fixed-days',
      name: 'Fixed routes',
      description: 'Trucks only leave when they are full, and customers have to wait.',
      modifiers: {},
      factoryModifiers: { freightNeedMult: 0.88, wordOfMouthMult: 0.9 },
    }),
    mastery({
      id: 'logistics-perfect-puzzle',
      name: 'Perfect puzzle',
      description: 'Every truck is full to the last centimetre. Nothing leaves before.',
      modifiers: {},
      factoryModifiers: { freightNeedMult: 0.85, wordOfMouthMult: 0.9 },
    }),
  ],
}

/** Pays off while there are many customers to win. */
const FAST_DELIVERY: SkillBranch = {
  id: 'logistics-fast-delivery',
  name: 'Fast delivery',
  description: 'Customers like it and tell others, but it takes more trucks. Best for light goods, and while the market is wide open.',
  steps: [
    step(1, {
      id: 'logistics-on-time',
      name: 'Always on time',
      description: 'A promise is a promise.',
      modifiers: {},
      factoryModifiers: { wordOfMouthMult: 1.1 },
    }),
    step(2, {
      id: 'logistics-next-day',
      name: 'Express',
      description: 'Ordered now, there in no time.',
      modifiers: {},
      factoryModifiers: { wordOfMouthMult: 1.2, freightNeedMult: 1.05 },
    }),
    step(3, {
      id: 'logistics-any-hour',
      name: 'At any hour',
      description: 'A truck leaves for every single order.',
      modifiers: {},
      factoryModifiers: { wordOfMouthMult: 1.3, freightNeedMult: 1.1 },
    }),
    mastery({
      id: 'logistics-already-there',
      name: 'Already there',
      description: 'The goods arrive before the customer starts to wait.',
      modifiers: {},
      factoryModifiers: { wordOfMouthMult: 1.4, freightNeedMult: 1.12 },
    }),
  ],
}

/** Pays off once a company is ahead of the others. */
const OWN_LAB: SkillBranch = {
  id: 'technology-own-lab',
  name: 'Own lab',
  description: 'Makes every new level cheaper. Best for a company that wants to lead the market.',
  steps: [
    step(1, {
      id: 'technology-clear-goals',
      name: 'Clear goals',
      description: 'Everyone knows what the next product has to do.',
      modifiers: {},
      factoryModifiers: { researchPriceMult: 0.93 },
    }),
    step(2, {
      id: 'technology-prototypes',
      name: 'Quick prototypes',
      description: 'Mistakes show up while they are still cheap.',
      modifiers: {},
      factoryModifiers: { researchPriceMult: 0.9 },
    }),
    step(3, {
      id: 'technology-star-team',
      name: 'Star team',
      description: 'The best minds in the industry, and a leader who knows their price.',
      modifiers: { salaryMult: 1.3 },
      factoryModifiers: { researchPriceMult: 0.82 },
    }),
    mastery({
      id: 'technology-moonshot',
      name: 'Moonshot',
      description: 'Works on things that nobody has asked for yet, and does not care what others do.',
      modifiers: { salaryMult: 1.3 },
      factoryModifiers: { researchPriceMult: 0.75, catchUpPriceMult: 1.1 },
    }),
  ],
}

/** Pays off for a newcomer, and brings nothing at the top. */
const FAST_FOLLOWER: SkillBranch = {
  id: 'technology-fast-follower',
  name: 'Fast follower',
  description: 'Learns from what others know already. Best for a new company below the average quality.',
  steps: [
    step(1, {
      id: 'technology-trade-fairs',
      name: 'Trade fairs',
      description: 'Looks closely at what others show.',
      modifiers: {},
      factoryModifiers: { catchUpPriceMult: 0.8 },
    }),
    step(2, {
      id: 'technology-take-apart',
      name: 'Take it apart',
      description: 'Buys the best product and finds out how it works.',
      modifiers: {},
      factoryModifiers: { catchUpPriceMult: 0.75 },
    }),
    step(3, {
      id: 'technology-licences',
      name: 'Licences',
      description: 'Buys what is known instead of inventing it. The own lab gets slower.',
      modifiers: {},
      factoryModifiers: { catchUpPriceMult: 0.55, researchPriceMult: 1.1 },
    }),
    mastery({
      id: 'technology-open-secrets',
      name: 'Open secrets',
      description: 'Nothing stays new for long. Being first is for others.',
      modifiers: {},
      factoryModifiers: { catchUpPriceMult: 0.45, researchPriceMult: 1.1 },
    }),
  ],
}

/** Pays off in a large company, where wages are a small part of the costs. */
const TALENT_MAGNET: SkillBranch = {
  id: 'ceo-talent-magnet',
  name: 'Talent magnet',
  description: 'Finds better people for every job. Best for a large company with good margins. A small one cannot pay for them.',
  steps: [
    step(1, {
      id: 'ceo-good-name',
      name: 'Good name',
      description: 'Good people like to work here.',
      modifiers: {},
      companyModifiers: { teamSkillMult: 1.12 },
    }),
    step(2, {
      id: 'ceo-headhunter',
      name: 'Headhunter',
      description: 'Knows whom to call.',
      modifiers: {},
      companyModifiers: { teamSkillMult: 1.15 },
    }),
    ...fork(
      3,
      'ceo-magnet-way',
      {
        id: 'ceo-dream-team',
        name: 'Dream team',
        description: 'Only the best will do, and they know what they are worth.',
        modifiers: {},
        companyModifiers: { teamSkillMult: 1.25, teamWageMult: 1.4 },
      },
      {
        id: 'ceo-hidden-talents',
        name: 'Hidden talents',
        description: 'Finds people whom nobody else wanted, for little money.',
        modifiers: {},
        companyModifiers: { teamSkillMult: 1.1, teamWageMult: 0.85 },
      },
    ),
    mastery({
      id: 'ceo-place-to-be',
      name: 'The place to be',
      description: 'People turn down better pay to work here. Not all of them.',
      modifiers: {},
      companyModifiers: { teamSkillMult: 1.3, teamWageMult: 1.3 },
    }),
  ],
}

/** Pays off where little is left of each sale. */
const COST_CUTTER: SkillBranch = {
  id: 'ceo-cost-cutter',
  name: 'Cost cutter',
  description: 'Makes everything cheaper. Best for a company with thin margins that has stopped growing.',
  steps: [
    step(1, {
      id: 'ceo-tight-budget',
      name: 'Tight budget',
      description: 'Looks at every bill twice.',
      modifiers: {},
      companyModifiers: { costMult: 0.995 },
    }),
    step(2, {
      id: 'ceo-bulk-orders',
      name: 'Bulk orders',
      description: 'Buys a lot at once. Changing plans gets harder.',
      modifiers: {},
      companyModifiers: { costMult: 0.992, growthMult: 0.85 },
    }),
    ...fork(
      3,
      'ceo-cutter-way',
      {
        id: 'ceo-lean-company',
        name: 'Lean company',
        description: 'Nothing is left over, also not for growing.',
        modifiers: {},
        companyModifiers: { costMult: 0.988, growthMult: 0.7 },
      },
      {
        id: 'ceo-smart-savings',
        name: 'Smart savings',
        description: 'Cuts only what nobody will miss.',
        modifiers: {},
        companyModifiers: { costMult: 0.994, researchPriceMult: 0.9 },
      },
    ),
    mastery({
      id: 'ceo-bare-bones',
      name: 'Bare bones',
      description: 'What is left is exactly what the company needs right now.',
      modifiers: {},
      companyModifiers: { costMult: 0.985, growthMult: 0.65 },
    }),
  ],
}

/** Pays off for a supplier of the owner, and does nothing for a rival. */
const GROUP_PLAYER: SkillBranch = {
  id: 'ceo-group-player',
  name: 'Group player',
  description: 'Works closely with your company. Only useful for a supplier that you buy from.',
  steps: [
    step(1, {
      id: 'ceo-shared-plans',
      name: 'Shared plans',
      description: 'Knows what you need before you order it.',
      modifiers: {},
      companyModifiers: { supplyMult: 1.25 },
    }),
    step(2, {
      id: 'ceo-just-in-time',
      name: 'Just in time',
      description: 'Everything arrives when you need it.',
      modifiers: {},
      companyModifiers: { supplyMult: 1.3 },
    }),
    ...fork(
      3,
      'ceo-player-way',
      {
        id: 'ceo-made-for-you',
        name: 'Made for you',
        description: 'Your orders come first. Other customers cost more effort.',
        modifiers: {},
        companyModifiers: { supplyMult: 1.5, costMult: 1.003 },
      },
      {
        id: 'ceo-shared-lab',
        name: 'Shared lab',
        description: 'Your engineers and theirs have lunch together.',
        modifiers: {},
        companyModifiers: { supplyMult: 1.2, researchPriceMult: 0.8 },
      },
    ),
    mastery({
      id: 'ceo-right-hand',
      name: 'Right hand',
      description: 'Thinks like the owner. Everyone else comes second.',
      modifiers: {},
      companyModifiers: { supplyMult: 1.6, costMult: 1.004 },
    }),
  ],
}

const LEAN_PRODUCTION: SkillBranch = {
  id: 'group-lean-production',
  name: 'Lean production',
  description: 'Wastes less. Best while the company does not grow.',
  steps: [
    step(1, {
      id: 'group-less-waste',
      name: 'Less waste',
      description: 'Uses what others throw away.',
      modifiers: {},
      companyModifiers: { costMult: 0.997 },
    }),
    step(3, {
      id: 'group-fixed-routines',
      name: 'Fixed routines',
      description: 'Every step is planned, so changes take longer.',
      modifiers: {},
      companyModifiers: { costMult: 0.993, growthMult: 0.9 },
    }),
    mastery({
      id: 'group-zero-waste',
      name: 'Zero waste',
      description: 'Nothing leaves the plant but products.',
      modifiers: {},
      companyModifiers: { costMult: 0.991, growthMult: 0.88 },
    }),
  ],
}

const FLEXIBLE_LINES: SkillBranch = {
  id: 'group-flexible-lines',
  name: 'Flexible lines',
  description: 'Adds capacity without trouble. Best while customers are waiting.',
  steps: [
    step(1, {
      id: 'group-quick-setup',
      name: 'Quick setup',
      description: 'New machines run almost at once.',
      modifiers: {},
      companyModifiers: { growthMult: 1.15 },
    }),
    step(3, {
      id: 'group-spare-capacity',
      name: 'Spare capacity',
      description: 'Always ready for more, which is not free.',
      modifiers: {},
      companyModifiers: { growthMult: 1.35, costMult: 1.002 },
    }),
    mastery({
      id: 'group-factory-in-a-box',
      name: 'Factory in a box',
      description: 'A new hall runs within days, and half of them wait for orders.',
      modifiers: {},
      companyModifiers: { growthMult: 1.45, costMult: 1.003 },
    }),
  ],
}

const FAST_HIRING: SkillBranch = {
  id: 'group-fast-hiring',
  name: 'Fast hiring',
  description: 'Finds many people quickly. Best while customers are waiting.',
  steps: [
    step(1, {
      id: 'group-open-day',
      name: 'Open day',
      description: 'Shows everyone in town what working here is like.',
      modifiers: {},
      companyModifiers: { growthMult: 1.15 },
    }),
    step(3, {
      id: 'group-own-school',
      name: 'Own school',
      description: 'New people are ready from the start.',
      modifiers: {},
      companyModifiers: { growthMult: 1.35, costMult: 1.002 },
    }),
    mastery({
      id: 'group-whole-town',
      name: 'The whole town',
      description: 'Everyone has a cousin who works here.',
      modifiers: {},
      companyModifiers: { growthMult: 1.45, costMult: 1.003 },
    }),
  ],
}

const LOYAL_STAFF: SkillBranch = {
  id: 'group-loyal-staff',
  name: 'Loyal staff',
  description: 'People stay, and the best ask for less. Best for a company that has found its size.',
  steps: [
    step(1, {
      id: 'group-fair-shifts',
      name: 'Fair shifts',
      description: 'Fewer people call in sick.',
      modifiers: {},
      companyModifiers: { costMult: 0.998 },
    }),
    step(3, {
      id: 'group-family-firm',
      name: 'Family firm',
      description: 'Hardly anyone ever leaves, so few new people come in.',
      modifiers: {},
      companyModifiers: { costMult: 0.996, teamWageMult: 0.85, growthMult: 0.9 },
    }),
    mastery({
      id: 'group-gold-watch',
      name: 'Gold watch',
      description: 'Everyone knows everyone, and nobody asks for more. New faces are rare.',
      modifiers: {},
      companyModifiers: { costMult: 0.995, teamWageMult: 0.85, growthMult: 0.88 },
    }),
  ],
}

const NEW_IDEAS: SkillBranch = {
  id: 'group-new-ideas',
  name: 'New ideas',
  description: 'Reaches new levels sooner. Best where buyers pay for quality.',
  steps: [
    step(1, {
      id: 'group-idea-box',
      name: 'Idea box',
      description: 'Listens to the people at the machines.',
      modifiers: {},
      companyModifiers: { researchPriceMult: 0.9 },
    }),
    step(3, {
      id: 'group-test-lab',
      name: 'Test lab',
      description: 'Finds out early what will not work.',
      modifiers: {},
      companyModifiers: { researchPriceMult: 0.78, costMult: 1.001 },
    }),
    mastery({
      id: 'group-think-tank',
      name: 'Think tank',
      description: 'A floor full of people who are paid to be wrong most of the time.',
      modifiers: {},
      companyModifiers: { researchPriceMult: 0.72, costMult: 1.002 },
    }),
  ],
}

const SIMPLE_DESIGN: SkillBranch = {
  id: 'group-simple-design',
  name: 'Simple design',
  description: 'Makes products that are cheap to build. Best for thin margins.',
  steps: [
    step(1, {
      id: 'group-fewer-parts',
      name: 'Fewer parts',
      description: 'What is not there costs nothing.',
      modifiers: {},
      companyModifiers: { costMult: 0.998 },
    }),
    step(3, {
      id: 'group-shared-parts',
      name: 'Shared parts',
      description: 'The same parts in every product. New ideas have to fit in.',
      modifiers: {},
      companyModifiers: { costMult: 0.995, researchPriceMult: 1.1 },
    }),
    mastery({
      id: 'group-one-screw',
      name: 'One kind of screw',
      description: 'Everything fits everything. New ideas rarely do.',
      modifiers: {},
      companyModifiers: { costMult: 0.993, researchPriceMult: 1.12 },
    }),
  ],
}

/**
 * One tree for each staff role, for the factory manager and for the jobs in
 * `keyPeople.ts`, by their id. Whoever has no tree, such as a new role, gets no points.
 */
const NEW_FRONTIER: SkillBranch = {
  id: 'leader-new-frontier',
  name: 'New frontier',
  description: 'Lets the whole region grow faster. Best while there are customers left to win.',
  steps: [
    step(1, {
      id: 'leader-local-friends',
      name: 'Local friends',
      description: 'Knows everyone in the region who might order something.',
      modifiers: {},
      factoryModifiers: { wordOfMouthMult: 1.15 },
    }),
    step(2, {
      id: 'leader-steady-hand',
      name: 'Steady hand',
      description: 'New lines and new people fit in without trouble.',
      modifiers: {},
      factoryModifiers: { growthMult: 1.2 },
    }),
    ...fork(
      3,
      'leader-frontier-way',
      {
        id: 'leader-pioneer',
        name: 'Pioneer',
        description: 'Every plant wants to be the largest. That costs some care with the machines.',
        modifiers: {},
        factoryModifiers: { growthMult: 1.25, wordOfMouthMult: 1.2, lineUpkeepMult: 1.08 },
      },
      {
        id: 'leader-word-of-honour',
        name: 'Word of honour',
        description: 'Promises only what the plants can keep. People remember that.',
        modifiers: {},
        factoryModifiers: { wordOfMouthMult: 1.3 },
      },
    ),
    mastery({
      id: 'leader-promised-land',
      name: 'Promised land',
      description: 'People move here to buy and to work. The old halls can hardly take it.',
      modifiers: {},
      factoryModifiers: { growthMult: 1.3, wordOfMouthMult: 1.3, siteUpkeepMult: 1.05 },
    }),
  ],
}

const ONE_OF_US: SkillBranch = {
  id: 'leader-one-of-us',
  name: 'One of us',
  description: 'Is always on the floor, so people get more done. Best where many people work, and where jobs are vacant.',
  steps: [
    step(1, {
      id: 'leader-helping-hand',
      name: 'Helping hand',
      description: 'Knows every job in the plant well enough to do it.',
      modifiers: {},
      factoryModifiers: { sideJobMult: 1.12 },
    }),
    step(2, {
      id: 'leader-first-names',
      name: 'First names',
      description: 'Knows what each worker is good at.',
      modifiers: {},
      factoryModifiers: { workMult: 1.05 },
    }),
    ...fork(
      3,
      'leader-one-of-us-way',
      {
        id: 'leader-role-model',
        name: 'Role model',
        description: 'People go the extra mile. Key people hear that too, and ask for more.',
        modifiers: {},
        factoryModifiers: { workMult: 1.08, keySalaryMult: 1.12 },
      },
      {
        id: 'leader-jumps-in',
        name: 'Jumps in',
        description: 'No job is too small, and none stays open for long.',
        modifiers: {},
        factoryModifiers: { sideJobMult: 1.3 },
      },
    ),
    mastery({
      id: 'leader-local-hero',
      name: 'Local hero',
      description: 'Children want to work here one day. Key people know how much they are needed.',
      modifiers: {},
      factoryModifiers: { workMult: 1.1, keySalaryMult: 1.12 },
    }),
  ],
}

const TIGHT_BOOKS: SkillBranch = {
  id: 'leader-tight-books',
  name: 'Tight books',
  description: 'Cuts what plants, lines and key people cost. Best in a region that has grown up.',
  steps: [
    step(1, {
      id: 'leader-shared-orders',
      name: 'Shared orders',
      description: 'All plants buy power and repairs together.',
      modifiers: {},
      factoryModifiers: { siteUpkeepMult: 0.9 },
    }),
    step(2, {
      id: 'leader-own-mechanics',
      name: 'Own mechanics',
      description: 'One repair team drives from plant to plant.',
      modifiers: {},
      factoryModifiers: { lineUpkeepMult: 0.88 },
    }),
    ...fork(
      3,
      'leader-books-way',
      {
        id: 'leader-penny-counter',
        name: 'Penny counter',
        description: 'Signs every bill in person. Nothing is wasted, and nothing happens fast.',
        modifiers: {},
        factoryModifiers: { siteUpkeepMult: 0.8, keySalaryMult: 0.85, lineUpkeepMult: 0.92, growthMult: 0.85 },
      },
      {
        id: 'leader-long-view',
        name: 'Long view',
        description: 'Repairs things before they break.',
        modifiers: {},
        factoryModifiers: { lineUpkeepMult: 0.78, siteUpkeepMult: 0.92 },
      },
    ),
    mastery({
      id: 'leader-iron-ledger',
      name: 'Iron ledger',
      description: 'Every screw in the region has a number.',
      modifiers: {},
      factoryModifiers: { siteUpkeepMult: 0.75, lineUpkeepMult: 0.8, growthMult: 0.85 },
    }),
  ],
}

/** Pays off for whoever trades often or still has shaky hands. */
const CLEAN_HANDS: SkillBranch = {
  id: 'trader-clean-hands',
  name: 'Clean hands',
  description: 'Loses less money on the way in and out. Best for beginners and for a firm that trades a lot.',
  steps: [
    step(1, {
      id: 'trader-second-check',
      name: 'Second check',
      description: 'Reads every order twice before it goes out.',
      modifiers: { slipMult: 0.85 },
    }),
    step(2, {
      id: 'trader-small-slices',
      name: 'Small slices',
      description: 'Splits large orders, so that nobody notices them.',
      modifiers: { slipMult: 0.85 },
      firmModifiers: { slippageMult: 0.93 },
    }),
    ...fork(
      3,
      'trader-hands-way',
      {
        id: 'trader-own-broker',
        name: 'Own broker',
        description: 'Knows someone who makes a good price, for the whole firm.',
        modifiers: { salaryMult: 1.1 },
        firmModifiers: { feeMult: 0.85 },
      },
      {
        id: 'trader-ghost',
        name: 'Ghost',
        description: 'The market never knows who is buying. It takes patience.',
        modifiers: { slipMult: 0.7, positionShareMult: 0.95 },
        firmModifiers: { slippageMult: 0.85 },
      },
    ),
    mastery({
      id: 'trader-invisible-hand',
      name: 'Invisible hand',
      description: 'Moves millions, and no price moves with them.',
      modifiers: { slipMult: 0.65, burnoutRateMult: 1.1 },
      firmModifiers: { feeMult: 0.85, slippageMult: 0.85 },
    }),
  ],
}

/** For whoever wants to trade in a way of their own. Each way is a build: it goes with some perks, items and a setting, and not with others. */
const OWN_STYLE: SkillBranch = {
  id: 'trader-own-style',
  name: 'A style of their own',
  description: 'Four ways to trade, and a trader takes one. Best for someone whose perks and items go with it.',
  steps: [
    step(1, {
      id: 'trader-know-yourself',
      name: 'Knows themselves',
      description: 'Has found out what suits them, and what never will.',
      modifiers: { studyMult: 1.08 },
    }),
    ...fork(
      3,
      'trader-style-way',
      {
        id: 'trader-sniper',
        name: 'Sniper',
        description: 'Studies longer and closer, and then puts more into it.',
        modifiers: { lookMult: 1.25, studyMult: 1.35, positionShareMult: 1.2, bookLimitMult: 1.08 },
        leanings: { bold: -0.05 },
      },
      {
        id: 'trader-surfer',
        name: 'Surfer',
        description: 'Rides what rises, and reads news and the mood of the market better.',
        modifiers: {},
        leanings: { rising: 0.15, run: 0.1 },
        sees: { news: 12, market: 12 },
        parts: [{ when: 'marketUp', modifiers: { bookLimitMult: 1.12 } }],
      },
      {
        id: 'trader-contrarian',
        name: 'Contrarian',
        description: 'Buys what others throw away, and knows better what it is worth.',
        modifiers: { temptationMult: 0.85 },
        leanings: { fallen: 0.2 },
        sees: { value: 10, reports: 8, market: -6 },
        parts: [{ when: 'marketDown', modifiers: { bookLimitMult: 1.08 } }],
      },
      {
        id: 'trader-collector',
        name: 'Collector',
        description: 'Quick, small and often. Hardly loses anything on the way, and never makes a fortune in one go.',
        modifiers: { lookMult: 0.8, slipMult: 0.7, positionShareMult: 0.9 },
        leanings: { run: -0.2 },
      },
    ),
    mastery({
      id: 'trader-signature',
      name: 'Signature move',
      description: 'People recognise their trades. It works best when it has just worked.',
      modifiers: { studyMult: 1.15 },
      parts: [{ when: 'winning', modifiers: { outputMult: 1.06 } }],
    }),
  ],
}

/** Pays off where nobody rests: in a small office, or over a very long time. */
const LONG_HAUL: SkillBranch = {
  id: 'trader-long-haul',
  name: 'Long haul',
  description: 'Lasts longer and learns more. Best for someone who works alone, and for whoever you want to keep for good.',
  steps: [
    step(1, {
      id: 'trader-lunch-break',
      name: 'Lunch break',
      description: 'Leaves the desk once in a while. It helps.',
      modifiers: { burnoutRateMult: 0.85 },
    }),
    step(2, {
      id: 'trader-curious',
      name: 'Curious',
      description: 'Wants to know why, also after a good trade.',
      modifiers: { xpMult: 1.2 },
    }),
    ...fork(
      3,
      'trader-haul-way',
      {
        id: 'trader-weekend-off',
        name: 'Life outside',
        description: 'Has a garden, a dog and good nerves. Large sums can wait.',
        modifiers: { burnoutRateMult: 0.65, bookLimitMult: 0.92 },
      },
      {
        id: 'trader-night-shift',
        name: 'Never enough',
        description: 'Stays until the lights go out, to learn more.',
        modifiers: { xpMult: 1.5, burnoutRateMult: 1.15 },
      },
    ),
    mastery({
      id: 'trader-old-hand',
      name: 'Old hand',
      description: 'Has seen it all, and is still happy to come in.',
      modifiers: { burnoutRateMult: 0.6, outputMult: 1.05 },
    }),
  ],
}

/** Pays off for a firm that lives from news and hidden gems. */
const GOOD_NOSE: SkillBranch = {
  id: 'analyst-good-nose',
  name: 'Good nose',
  description: 'Hears news early and finds unknown companies.',
  steps: [
    step(1, {
      id: 'analyst-phone-book',
      name: 'Thick phone book',
      description: 'Always knows someone who knows more.',
      modifiers: { newsMult: 1.12, digMult: 1.1 },
    }),
    step(2, {
      id: 'analyst-small-towns',
      name: 'Small towns',
      description: 'Visits companies that nobody has heard of.',
      modifiers: { scoutMult: 1.2, digMult: 1.15 },
    }),
    ...fork(
      3,
      'analyst-nose-way',
      {
        id: 'analyst-first-to-know',
        name: 'First to know',
        description: 'Sleeps next to the phone.',
        modifiers: { newsMult: 1.3, burnoutRateMult: 1.15 },
      },
      {
        id: 'analyst-gem-hunter',
        name: 'Gem hunter',
        description: 'Would rather find one great company than hear ten stories.',
        modifiers: { scoutMult: 1.4, digMult: 1.2, newsMult: 0.95 },
        leanings: { digging: 0.3 },
      },
    ),
    mastery({
      id: 'analyst-legendary-nose',
      name: 'Never wrong',
      description: 'When this phone rings, the whole floor goes quiet.',
      modifiers: { newsMult: 1.3, scoutMult: 1.3, digMult: 1.3, salaryMult: 1.2 },
    }),
  ],
}

/** Pays off when the market falls. */
const FIRE_BRIGADE: SkillBranch = {
  id: 'risk-fire-brigade',
  name: 'Fire brigade',
  description: 'At their best while the market falls. In good times there is little to see of it.',
  steps: [
    step(1, {
      id: 'risk-fire-drill',
      name: 'Fire drill',
      description: 'Practises for the day that nobody wants to talk about.',
      modifiers: { crisisMult: 1.12 },
    }),
    step(2, {
      id: 'risk-helmet',
      name: 'Helmet at the desk',
      description: 'Everyone laughed about it, until last time.',
      modifiers: { crisisMult: 1.15, burnoutRateMult: 0.95 },
    }),
    ...fork(
      3,
      'risk-brigade-way',
      {
        id: 'risk-siren',
        name: 'Siren',
        description: 'Runs to where it burns, day and night.',
        modifiers: { reviewMult: 1.5, watchMult: 1.15, burnoutRateMult: 1.1 },
      },
      {
        id: 'risk-steady-hand',
        name: 'Steady hand',
        description: 'The louder the room, the quieter the voice.',
        modifiers: { crisisMult: 1.25, outputMult: 0.97 },
      },
    ),
    mastery({
      id: 'risk-seen-worse',
      name: 'Has seen worse',
      description: 'Has a story for every crash, and was there for most of them.',
      modifiers: { crisisMult: 1.3, watchMult: 1.1 },
    }),
  ],
}

/** Pays off with young traders. */
const COACH: SkillBranch = {
  id: 'risk-coach',
  name: 'Coach',
  description: 'Explains instead of forbidding.',
  steps: [
    step(1, {
      id: 'risk-open-books',
      name: 'Open books',
      description: 'Shows everyone what went wrong, without names.',
      modifiers: {},
      firmModifiers: { traderXpMult: 1.1 },
    }),
    step(2, {
      id: 'risk-calm-voice',
      name: 'Calm voice',
      description: 'Bad days are only half as bad.',
      modifiers: {},
      firmModifiers: { burnoutRateMult: 0.94 },
    }),
    ...fork(
      3,
      'risk-coach-way',
      {
        id: 'risk-case-studies',
        name: 'Case studies',
        description: 'A new lesson from every loss. The own work has to wait.',
        modifiers: { outputMult: 0.95, coachingMult: 1.5 },
        leanings: { stars: -0.4 },
        firmModifiers: { traderXpMult: 1.3 },
      },
      {
        id: 'risk-safe-place',
        name: 'Safe place',
        description: 'Nobody is afraid to admit a mistake.',
        modifiers: {},
        firmModifiers: { moraleOffset: 0.03, traderXpMult: 1.05 },
      },
    ),
    mastery({
      id: 'risk-old-coach',
      name: 'Old coach',
      description: 'Half the traders on the street still call for advice.',
      modifiers: { outputMult: 0.95 },
      firmModifiers: { traderXpMult: 1.35, moraleOffset: 0.02 },
    }),
  ],
}

/** Pays off in a team that is still growing up. */
const LEARNING_HOUSE: SkillBranch = {
  id: 'office-learning-house',
  name: 'Learning house',
  description: 'Gives people room to learn.',
  steps: [
    step(1, {
      id: 'office-library',
      name: 'Library',
      description: 'A shelf of books that people really read.',
      modifiers: {},
      firmModifiers: { traderXpMult: 1.06, analystXpMult: 1.06 },
    }),
    step(2, {
      id: 'office-course-money',
      name: 'Course money',
      description: 'Pays for courses, and saves on the cleaners.',
      modifiers: { cleaningMult: 0.9 },
      firmModifiers: { traderXpMult: 1.12, analystXpMult: 1.12 },
    }),
    ...fork(
      3,
      'office-learning-way',
      {
        id: 'office-guest-speakers',
        name: 'Guest speakers',
        description: 'Famous people come by. They are not cheap.',
        modifiers: { salaryMult: 1.25 },
        firmModifiers: { traderXpMult: 1.22, analystXpMult: 1.22 },
      },
      {
        id: 'office-study-breaks',
        name: 'Study breaks',
        description: 'Time to think, for everyone.',
        modifiers: {},
        firmModifiers: { traderXpMult: 1.08, analystXpMult: 1.08, burnoutRateMult: 0.94 },
      },
    ),
    mastery({
      id: 'office-campus',
      name: 'Campus',
      description: 'It looks more like a university than an office. It is also as tidy as one.',
      modifiers: { cleaningMult: 0.8 },
      firmModifiers: { traderXpMult: 1.3, analystXpMult: 1.3 },
    }),
  ],
}

/** Many small changes. */
const TINKERER: SkillBranch = {
  id: 'systems-tinkerer',
  name: 'Tinkerer',
  description: 'Always tries out the next number, and has new programs ready long before others.',
  steps: [
    step(1, {
      id: 'systems-one-more-try',
      name: 'One more try',
      description: 'Said that an hour ago as well.',
      modifiers: { testMult: 1.25 },
    }),
    step(2, {
      id: 'systems-spare-parts',
      name: 'Box of spare parts',
      description: 'Nobody knows what they are for, until somebody does.',
      modifiers: { testMult: 1.2, machineMult: 1.1 },
    }),
    ...fork(
      3,
      'systems-tinkerer-way',
      {
        id: 'systems-works-at-night',
        name: 'Works while others sleep',
        description: 'Changes everything at night, so that nobody asks.',
        modifiers: { testMult: 1.6, burnoutRateMult: 1.15 },
      },
      {
        id: 'systems-oils-everything',
        name: 'Oils everything',
        description: 'Even the door. Especially the door.',
        modifiers: { machineMult: 1.25, testMult: 1.15 },
      },
    ),
    mastery({
      id: 'systems-perpetual-machine',
      name: 'It improves itself',
      description: 'They only watch now, and pretend to be busy.',
      modifiers: { testMult: 1.6, careMult: 1.2 },
    }),
  ],
}

/** Few changes, and programs that know every rule. */
const ARCHITECT: SkillBranch = {
  id: 'systems-architect',
  name: 'Architect',
  description: 'Programs that really know your traders and rules. New ones take their time.',
  steps: [
    step(1, {
      id: 'systems-solid-base',
      name: 'Solid base',
      description: 'Starts with the cellar, even in a flat.',
      modifiers: { careMult: 1.3 },
    }),
    step(2, {
      id: 'systems-reads-the-manual',
      name: 'Reads the manual',
      description: 'And sends corrections to whoever wrote it.',
      modifiers: { careMult: 1.25, outputMult: 1.05, testMult: 0.95 },
      leanings: { bold: -0.2 },
    }),
    ...fork(
      3,
      'systems-architect-way',
      {
        id: 'systems-asks-why',
        name: 'Asks why',
        description: 'Every order has to explain itself first.',
        modifiers: { careMult: 1.6, testMult: 0.85 },
      },
      {
        id: 'systems-quiet-room',
        name: 'Quiet room',
        description: 'The machines hum in tune.',
        modifiers: { careMult: 1.25, burnoutRateMult: 0.85 },
      },
    ),
    mastery({
      id: 'systems-cathedral',
      name: 'Cathedral',
      description: 'Built to stand when everybody has forgotten what it is for.',
      modifiers: { careMult: 1.7, outputMult: 1.05 },
    }),
  ],
}

/** The machines at their limit. */
const DAREDEVIL: SkillBranch = {
  id: 'systems-daredevil',
  name: 'Daredevil',
  description: 'Programs that make traders fast, and machines at their limit. Now and then they break down.',
  steps: [
    step(1, {
      id: 'systems-louder',
      name: 'Louder',
      description: 'If it hums, it can go faster.',
      modifiers: { machineMult: 1.25 },
      leanings: { bold: 0.2 },
    }),
    step(2, {
      id: 'systems-no-seat-belt',
      name: 'No seat belt',
      description: 'Took off the lid, for the air.',
      modifiers: { machineMult: 1.2, testMult: 1.1 },
      leanings: { bold: 0.2 },
    }),
    ...fork(
      3,
      'systems-daredevil-way',
      {
        id: 'systems-red-zone',
        name: 'Into the red',
        description: 'The needle has been there for so long that it feels normal.',
        modifiers: { machineMult: 1.6, careMult: 0.85 },
        leanings: { bold: 0.3 },
      },
      {
        id: 'systems-live-test',
        name: 'Tests it live',
        description: 'What could happen? They write down what happened.',
        modifiers: { testMult: 1.4, machineMult: 1.2 },
      },
    ),
    mastery({
      id: 'systems-speed-of-light',
      name: 'Speed of light',
      description: 'The order is there before anybody has thought of it.',
      modifiers: { machineMult: 1.7, burnoutRateMult: 1.1 },
    }),
  ],
}

/** A better price from whoever has to sell. */
const BARGAIN_HUNTER: SkillBranch = {
  id: 'deals-bargain-hunter',
  name: 'Bargain hunter',
  description: 'Pays less for the same thing. Everything takes a little more nerves.',
  steps: [
    step(1, {
      id: 'deals-looks-bored',
      name: 'Looks bored',
      description: 'Yawns when somebody says a price.',
      modifiers: { haggleMult: 1.25 },
    }),
    step(2, {
      id: 'deals-second-look',
      name: 'Second look',
      description: 'Reads the small print, and then the smaller one.',
      modifiers: { haggleMult: 1.2, outputMult: 1.05 },
      leanings: { bold: -0.2 },
    }),
    ...fork(
      3,
      'deals-bargain-way',
      {
        id: 'deals-walks-to-the-door',
        name: 'Walks to the door',
        description: 'Gets as far as the lift before somebody calls them back.',
        modifiers: { haggleMult: 1.6, burnoutRateMult: 1.15 },
      },
      {
        id: 'deals-back-of-the-newspaper',
        name: 'Back of the newspaper',
        description: 'Finds sellers where others do the crossword.',
        modifiers: { findDealMult: 1.4, haggleMult: 1.1 },
      },
    ),
    mastery({
      id: 'deals-last-price',
      name: 'The last price',
      description: 'There is always one more after the last one.',
      modifiers: { haggleMult: 1.7, outputMult: 1.05 },
    }),
  ],
}

/** Companies that nobody can buy yet. */
const DOOR_OPENER: SkillBranch = {
  id: 'deals-door-opener',
  name: 'Door opener',
  description: 'Gets into companies before others can. It takes long, and blocks of shares have to wait.',
  steps: [
    step(1, {
      id: 'deals-knows-a-founder',
      name: 'Knows a founder',
      description: 'They met when it was still a garage.',
      modifiers: { earlyDealMult: 1.35 },
    }),
    step(2, {
      id: 'deals-sunday-lunch',
      name: 'Sunday lunch',
      description: 'Business only comes up with the dessert.',
      modifiers: { earlyDealMult: 1.3, findDealMult: 0.95 },
    }),
    ...fork(
      3,
      'deals-door-way',
      {
        id: 'deals-rings-the-bell',
        name: 'Rings the bell',
        description: 'Has the phone number of whoever lets companies in.',
        modifiers: { earlyDealMult: 1.6, findDealMult: 0.85 },
      },
      {
        id: 'deals-family-table',
        name: 'Seat at the family table',
        description: 'Is asked before the bank is.',
        modifiers: { earlyDealMult: 1.3, haggleMult: 1.25 },
      },
    ),
    mastery({
      id: 'deals-every-door',
      name: 'Every door is open',
      description: 'Does not remember when they last had to knock.',
      modifiers: { earlyDealMult: 1.8, salaryMult: 1.2 },
    }),
  ],
}

/** Large deals, and more of them. */
const GAMBLER: SkillBranch = {
  id: 'deals-gambler',
  name: 'Gambler',
  description: 'More money in more deals, also in those that others are afraid of.',
  steps: [
    step(1, {
      id: 'deals-small-tip',
      name: 'A hot tip',
      description: 'Got it from somebody who got it from somebody.',
      modifiers: { findDealMult: 1.25 },
      leanings: { bold: 0.2 },
    }),
    step(2, {
      id: 'deals-all-chips',
      name: 'More chips',
      description: 'Asks for a larger table.',
      modifiers: { bookLimitMult: 1.25, findDealMult: 1.1 },
      leanings: { bold: 0.2 },
    }),
    ...fork(
      3,
      'deals-gambler-way',
      {
        id: 'deals-double-or-nothing',
        name: 'Double or nothing',
        description: 'Says it with a smile, and nobody else smiles.',
        modifiers: { bookLimitMult: 1.5, haggleMult: 0.85 },
        leanings: { bold: 0.3 },
      },
      {
        id: 'deals-three-phones-ring',
        name: 'Never hangs up',
        description: 'Talks to a seller while they wait for another.',
        modifiers: { findDealMult: 1.6, burnoutRateMult: 1.15 },
      },
    ),
    mastery({
      id: 'deals-house-always-wins',
      name: 'They are the house',
      description: 'The bank asks them for a loan.',
      modifiers: { bookLimitMult: 1.6, findDealMult: 1.2 },
    }),
  ],
}

/** Many clients who are easy to please. */
const NETWORKER: SkillBranch = {
  id: 'clients-networker',
  name: 'Networker',
  description: 'There is always somebody at the door. Few of them are rich.',
  steps: [
    step(1, {
      id: 'clients-every-party',
      name: 'At every party',
      description: 'Stays for the first drink, and leaves with three phone numbers.',
      modifiers: { meetMult: 1.3 },
    }),
    step(2, {
      id: 'clients-small-is-fine',
      name: 'No client too small',
      description: 'Has time for a neighbour with a piggy bank.',
      modifiers: { meetMult: 1.3, patienceMult: 1.15 },
      leanings: { bigClients: -0.3 },
    }),
    ...fork(
      3,
      'clients-network-way',
      {
        id: 'clients-open-evening',
        name: 'Open evening',
        description: 'Free cheese, and everyone may ask everything.',
        modifiers: { meetMult: 1.6, dealMult: 0.85, burnoutRateMult: 1.1 },
        leanings: { bigClients: -0.2 },
      },
      {
        id: 'clients-coffee-round',
        name: 'Coffee round',
        description: 'Visits everyone once more, for no reason at all.',
        modifiers: { patienceMult: 1.5, meetMult: 1.1 },
      },
    ),
    mastery({
      id: 'clients-whole-town',
      name: 'The whole town',
      description: 'People give their number to newborn children.',
      modifiers: { meetMult: 1.8, patienceMult: 1.2 },
    }),
  ],
}

/** Few clients, and all that can be got out of them. */
const WHALE_HUNTER: SkillBranch = {
  id: 'clients-whale-hunter',
  name: 'Whale hunter',
  description: 'Clients pay more. Fewer of them come.',
  steps: [
    step(1, {
      id: 'clients-good-suit',
      name: 'A good suit',
      description: 'It cost more than the desk. Nobody says so.',
      modifiers: { dealMult: 1.3 },
    }),
    step(2, {
      id: 'clients-round-numbers',
      name: 'Round numbers',
      description: 'Says a price, and then says nothing.',
      modifiers: { dealMult: 1.35, meetMult: 0.95 },
      leanings: { bigClients: 0.3 },
    }),
    ...fork(
      3,
      'clients-whale-way',
      {
        id: 'clients-only-the-big',
        name: 'Only the big ones',
        description: 'Does not pick up the phone for less.',
        modifiers: { dealMult: 1.4, meetMult: 0.85, salaryMult: 1.1 },
        leanings: { bigClients: 0.4 },
      },
      {
        id: 'clients-long-lunch',
        name: 'Long lunch',
        description: 'By the time the coffee comes, a bad month is forgiven.',
        modifiers: { dealMult: 1.15, patienceMult: 1.5, meetMult: 0.9 },
      },
    ),
    mastery({
      id: 'clients-private-island',
      name: 'Invited to the island',
      description: 'There is only one boat, and they are on it.',
      modifiers: { dealMult: 1.8, salaryMult: 1.3 },
      leanings: { bigClients: 0.2 },
    }),
  ],
}

/** The right trader for the right client. */
const MATCHMAKER: SkillBranch = {
  id: 'clients-matchmaker',
  name: 'Matchmaker',
  description: 'Knows better who suits whom, and keeps clients calm. New ones hardly hear of the firm.',
  steps: [
    step(1, {
      id: 'clients-listens-twice',
      name: 'Listens twice',
      description: 'Once to what they say, and once to what they mean.',
      modifiers: { outputMult: 1.05, patienceMult: 1.15 },
    }),
    step(2, {
      id: 'clients-kind-letter',
      name: 'Letters by hand',
      description: 'Bad news sounds better in good handwriting.',
      modifiers: { patienceMult: 1.4, meetMult: 0.9 },
    }),
    ...fork(
      3,
      'clients-match-way',
      {
        id: 'clients-perfect-pair',
        name: 'Perfect pairs',
        description: 'Looks at both for a long time, and nods.',
        modifiers: { outputMult: 1.15, meetMult: 0.9 },
      },
      {
        id: 'clients-calms-storms',
        name: 'Calms storms',
        description: 'Picks up the phone before the client has read the paper.',
        modifiers: { patienceMult: 1.6, burnoutRateMult: 1.1 },
      },
    ),
    mastery({
      id: 'clients-family-friend',
      name: 'Part of the family',
      description: 'Is invited to weddings, and asked for advice there.',
      modifiers: { patienceMult: 1.7, outputMult: 1.1 },
    }),
  ],
}

/**
 * The order counts: whoever has no plan from the player starts with the first branch, so it is the one that
 * suits most people at the start.
 */
export const SKILL_TREES: Readonly<Record<string, SkillTree> & Record<StaffRole, SkillTree>> = {
  trader: { branches: [CLEAN_HANDS, DISCIPLINE, BIG_BOOK, SPECIALIST, LONG_HAUL, OWN_STYLE] },
  analyst: { branches: [DEEP_RESEARCH, RIGHT_HAND, MENTOR, SYSTEMS, GOOD_NOSE] },
  riskOfficer: { branches: [SAFETY_NET, SHARP_EYE, COACH, FIRE_BRIGADE] },
  officeManager: { branches: [GOOD_HOST, LEARNING_HOUSE, CLEAN_HOUSE, CONDUCTOR, PENNY_PINCHER] },
  hrManager: { branches: [SHARP_QUESTIONS, OPEN_DOOR, HEADHUNTER] },
  deskLeader: { branches: [BACKS_WINNERS, ONE_TEAM, ALWAYS_THERE] },
  systemsEngineer: { branches: [TINKERER, ARCHITECT, DAREDEVIL] },
  dealmaker: { branches: [BARGAIN_HUNTER, DOOR_OPENER, GAMBLER] },
  clientManager: { branches: [NETWORKER, WHALE_HUNTER, MATCHMAKER] },
  manager: { branches: [EXPANSION, ALL_ROUNDER, LEAN_OFFICE] },
  leader: { branches: [NEW_FRONTIER, ONE_OF_US, TIGHT_BOOKS] },
  floor: { branches: [STRONG_TEAM, MACHINES] },
  hiring: { branches: [TALENT_SCOUT, LOYAL_CREW] },
  training: { branches: [GROUP_COURSES, CRAFT_SCHOOL] },
  logistics: { branches: [FULL_TRUCKS, FAST_DELIVERY] },
  technology: { branches: [FAST_FOLLOWER, OWN_LAB] },
  ceo: { branches: [COST_CUTTER, TALENT_MAGNET, GROUP_PLAYER] },
  'group-operations': { branches: [LEAN_PRODUCTION, FLEXIBLE_LINES] },
  'group-staff': { branches: [FAST_HIRING, LOYAL_STAFF] },
  'group-research': { branches: [NEW_IDEAS, SIMPLE_DESIGN] },
}

export const SKILL_STEPS: readonly SkillStep[] = Object.values(SKILL_TREES).flatMap((tree) =>
  tree.branches.flatMap((branch) => branch.steps),
)
