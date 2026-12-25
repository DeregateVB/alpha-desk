import type { Leanings } from '../engine/decision'

/**
 * What the player can set for each job: one slider between two ways to work. Neither end is
 * the better one everywhere. A person leans that way and still decides alone, as with a wish.
 *
 * To add one, append it. One can be deleted at any time: what is saved then does nothing.
 */
export interface JobSetting {
  role: string
  name: string
  /** For a value of 1. */
  more: SettingEnd
  /** For a value of -1. */
  less: SettingEnd
}

interface SettingEnd {
  name: string
  description: string
  leanings: Leanings
}

export const JOB_SETTINGS: readonly JobSetting[] = [
  {
    role: 'trader',
    name: 'Gains',
    more: {
      name: 'Let gains run',
      description: 'Holds on to what is winning, and hopes for more. Some of it is lost again.',
      leanings: { run: 0.6 },
    },
    less: {
      name: 'Take gains early',
      description: 'Sells as soon as there is something to win. Safer, but the great ones get away.',
      leanings: { run: -0.6 },
    },
  },
  {
    role: 'deskLeader',
    name: 'Attention',
    more: {
      name: 'Back the stars',
      description: 'The best traders get most of the money. The others learn little.',
      leanings: { stars: 1 },
    },
    less: {
      name: 'Share evenly',
      description: 'Everyone gets a part, so the whole desk learns. Less money is where it does most.',
      leanings: { stars: -1 },
    },
  },
  {
    role: 'analyst',
    name: 'Time',
    more: {
      name: 'Dig into companies',
      description: 'More news before everyone else, and more about bosses and unknown companies. Little time is left for your traders.',
      leanings: { digging: 1 },
    },
    less: {
      name: 'Help traders',
      description: 'Nearly all their time goes to your traders. They hear less and find out less.',
      leanings: { digging: -1 },
    },
  },
  {
    role: 'riskOfficer',
    name: 'Strictness',
    more: {
      name: 'Strict',
      description: 'Checks everyone, refuses when in doubt and closes trades sooner. Good trades are lost too.',
      leanings: { strict: 1 },
    },
    less: {
      name: 'Loose',
      description: 'Only steps in when something looks really bad. Losses can get larger.',
      leanings: { strict: -1 },
    },
  },
  {
    role: 'hrManager',
    name: 'Time',
    more: {
      name: 'New talents',
      description: 'Meets many more people before inviting one. The team hardly gets any of their time.',
      leanings: { talents: 1 },
    },
    less: {
      name: 'Own people',
      description: 'Helps your people to grow. Whoever asks for a job then is mostly up to chance.',
      leanings: { talents: -1 },
    },
  },
  {
    role: 'officeManager',
    name: 'Time',
    more: {
      name: 'Output',
      description: 'Whoever gets their time works better, with less rest. All the way up, they even tire faster.',
      leanings: { output: 1 },
    },
    less: {
      name: 'Rest',
      description: 'Whoever gets their time tires more slowly and is away less. Nobody works better.',
      leanings: { output: -1 },
    },
  },
  {
    role: 'systemsEngineer',
    name: 'Changes',
    more: {
      name: 'Aggressive',
      description: 'Programs that make traders faster, machines at their limit and large steps. All of it stands still when the machines break down.',
      leanings: { bold: 1 },
    },
    less: {
      name: 'Careful',
      description: 'Programs that let traders handle more money, and small steps, tried for longer. Trades cost a little more, but nothing ever breaks.',
      leanings: { bold: -1 },
    },
  },
  {
    role: 'dealmaker',
    name: 'Deals',
    more: {
      name: 'Wild',
      description: 'Buys from people who must get out, for a far lower price, and puts more into each deal. Some companies do not survive it.',
      leanings: { bold: 1 },
    },
    less: {
      name: 'Safe',
      description: 'Buys from people who only have too much of a stock, and puts less into each deal. The price is only a little lower.',
      leanings: { bold: -1 },
    },
  },
  {
    role: 'clientManager',
    name: 'Clients',
    more: {
      name: 'Few big ones',
      description: 'Clients bring far more money, pay more and ask for a smaller gain on it. They come less often.',
      leanings: { bigClients: 1 },
    },
    less: {
      name: 'Many small ones',
      description: 'Clients come more often, and also a weaker trader can please them. Each of them pays little.',
      leanings: { bigClients: -1 },
    },
  },
]

const BY_ROLE: ReadonlyMap<string, JobSetting> = new Map(JOB_SETTINGS.map((setting) => [setting.role, setting]))

export const getJobSetting = (role: string): JobSetting | undefined => BY_ROLE.get(role)

/** What a value from -1 to 1 draws somebody of this job to. */
export function getSettingLeanings(role: string | undefined, value: number): Leanings {
  const setting = role === undefined ? undefined : BY_ROLE.get(role)
  if (!setting) return {}
  const { leanings } = value > 0 ? setting.more : setting.less
  return Object.fromEntries(Object.entries(leanings).map(([id, amount]) => [id, amount * Math.abs(value)]))
}
