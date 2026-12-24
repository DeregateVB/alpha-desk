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
    title: 'Finish what is open',
    goal: 'The trading firm and the company run without chores, and at a pace that feels right.',
    points: [
      { no: '1.3', todo: 'Fewer trades, held for longer. Nobody buys and sells within a few seconds.' },
      { no: '1.3.16', todo: 'You can see why every trade was made, also a bad one.' },
      { no: '4.2', todo: 'Large events and downturns take their time. After that some of them ask you for a decision.' },
      { no: '2.1', todo: 'The same check of the pace for the company.' },
      { no: '3.3.11', todo: 'Every stat of every person, what it does and where it comes from.' },
    ],
  },
  {
    title: 'Traders with a style of their own',
    goal: 'Everyone trades in their own way, and you can see why.',
    points: [
      { no: '3.1.20', todo: 'The day trader first, as the only fast one.' },
      { no: '3.2.10', todo: 'Along with it, perks for patience and for holding on.' },
      { no: '3.5.7', todo: 'Items that suit a type of trader.' },
      { no: '3.5.8', todo: 'Items from achievements.' },
      { no: '3.5.9', todo: 'Hidden achievements with a unique item for one person.' },
      { no: '3.1.19', todo: 'More types of traders.' },
      { no: '1.3.13', todo: 'Options last, because they need calculations of their own.' },
      { no: '3.1.21', todo: 'The gambler, who trades them.' },
    ],
  },
  {
    title: 'The first hours',
    goal: 'Both paths are fun from zero. There is always a next goal, and you never get stuck.',
    points: [
      { no: '1.1', todo: 'Play the trading firm from the start like a new player, and fix what is in the way.' },
      { no: '2.1', todo: 'The same for the company.' },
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
    title: 'The middle of the game',
    goal: 'You lead through people, and pick directions instead of single steps.',
    points: [
      { no: '3.1.8', todo: 'Desks with leaders who make a difference.' },
      { no: '2.8.3', todo: 'Leaders of regions who build whole plants.' },
      { no: '2.2.4', todo: 'More products to choose from in every industry.' },
    ],
  },
  {
    title: 'Months of play',
    goal: 'There is still something large to reach after a very long time.',
    points: [
      { no: '1.1.2', todo: 'The trading firm becomes a fund company.' },
      { no: '2.1.6', todo: 'The company grows around the world.' },
      { no: '3.6.7', todo: 'People with goals of their own.' },
    ],
  },
]

/** Waits until the first two paths are done. */
export const PARKED: readonly string[] = ['6', '7']
