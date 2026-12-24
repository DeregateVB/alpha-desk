/**
 * What gets built next, in this order. Peter can change it at any time. How far a point is comes
 * from the point itself, so a step here only names them. Delete a step once it is finished.
 */
export interface NextStep {
  title: string
  /** What the player gets from it. */
  goal: string
  points: readonly { no: string; todo: string }[]
}

export const NEXT_STEPS: readonly NextStep[] = [
  {
    title: 'Start the company in a garage',
    goal: 'A real way up from almost nothing.',
    points: [
      { no: '2.1.5.4', todo: 'The garage is in the game. Now a road that shows the way to the first hall.' },
    ],
  },
  {
    title: 'Other people in every game',
    goal: 'No two games have the same people.',
    points: [
      { no: '3.2.11', todo: 'Traders, managers and leaders by chance instead of a fixed list, in both worlds.' },
      { no: '5.4.7', todo: 'Check again what the risk officer is worth.' },
    ],
  },
  {
    title: 'The first hours',
    goal: 'Both paths are fun from zero. There is always a next goal, and you never get stuck.',
    points: [
      { no: '5.2.7', todo: 'The same road for beginners in the trading firm.' },
      { no: '5.1.5', todo: 'New parts come once you need them.' },
      { no: '1.1', todo: 'Play the trading firm from zero, and fix what is boring, confusing or stuck.' },
      { no: '2.1', todo: 'The same for the company.' },
    ],
  },
  {
    title: 'The pace of the company',
    goal: 'Nothing important is over in seconds.',
    points: [
      { no: '2.1', todo: 'Use the time scale that the trading firm has already.' },
    ],
  },
  {
    title: 'Speed',
    goal: 'The game stays fast after months and on weak computers.',
    points: [
      { no: '5.4.8', todo: 'Measure very long games, then fix what is slow.' },
    ],
  },
  {
    title: 'Tools and balance',
    goal: 'Each path is balanced on its own, over a long game.',
    points: [
      { no: '5.4.4', todo: 'Turn features on and off in one place, with their last results.' },
      { no: '5.4.6', todo: 'Long test games of each path alone.' },
      { no: '5.4.7', todo: 'Then fix what they show, and the weak spots that are known already.' },
    ],
  },
  {
    title: 'Items and achievements',
    goal: 'Something rare to hunt for.',
    points: [
      { no: '3.5.7', todo: 'Items that suit a type of trader.' },
      { no: '3.5.8', todo: 'Items from achievements.' },
      { no: '3.5.9', todo: 'Hidden achievements with a unique item for one person, really hard to get.' },
    ],
  },
  {
    title: 'Life and character',
    goal: 'People and rivals feel alive.',
    points: [
      { no: '3.6.7', todo: 'People with goals of their own.' },
      { no: '3.6.8', todo: 'Friendships and rivalries.' },
      { no: '3.3.3', todo: 'More personal moments.' },
      { no: '4.3.9', todo: 'A rival with a personality, also in the news.' },
    ],
  },
  {
    title: 'The middle of the game',
    goal: 'You lead through people, and pick directions instead of single steps.',
    points: [
      { no: '3.1.8', todo: 'Desks with leaders who make a difference.' },
      { no: '2.8.3', todo: 'Leaders of regions who build whole plants.' },
      { no: '2.2.4', todo: 'More products to choose from in every industry.' },
      { no: '3.1.19', todo: 'More types of traders.' },
    ],
  },
  {
    title: 'Months of play',
    goal: 'There is still something large to reach after a very long time.',
    points: [
      { no: '1.1.2', todo: 'The trading firm becomes a fund company.' },
      { no: '2.1.6', todo: 'The company grows around the world.' },
      { no: '1.4', todo: 'Endless fine-tuning of the automation.' },
    ],
  },
]

/** Waits until the first two paths are done: options, the gambler who trades them, shops and coins. */
export const PARKED: readonly string[] = ['1.3.13', '3.1.21', '6', '7']
