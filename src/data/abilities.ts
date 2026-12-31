import type { AbilityId } from '../types/game'

/**
 * Something special that a perk lets a person do and that no number can say. The stage
 * that carries it out asks `hasAbility`, and knows nothing about the item or trait it is
 * from. So one ability can be on several things, and can move from one to another.
 *
 * Keep them to what is fun and unusual. More of the same is a modifier.
 */
export const ABILITIES: Readonly<Record<AbilityId, { name: string; description: string }>> = {
  secondOrder: {
    name: 'Second line',
    description: 'Studies two things at once, so they decide twice as fast.',
  },
  onTheWire: {
    name: 'On the wire',
    description: 'Reads the news every second, and trades on small stories that others think about first.',
  },
  byModel: {
    name: 'By model',
    description: 'No stock is ever personal. Neither an old win or loss nor a price that has fallen changes what they do.',
  },
  tradesOptions: {
    name: 'Calls and puts',
    description: 'Bets on a rise or a fall for a small premium, with the money of the firm. Most of it is gone if the bet is wrong, and never more than that.',
  },
  overreaches: {
    name: 'Never too much',
    description: 'Invests all of a client\'s money, also what is too much for them, and makes more mistakes with it.',
  },
  redStamp: {
    name: 'Red stamp',
    description: 'What they refuse to one trader, no colleague may buy for a while either.',
  },
  fireAxe: {
    name: 'Fire axe',
    description: 'Closes several bad trades at once, and not one after the other.',
  },
  addressBook: {
    name: 'Address book',
    description: 'Calls people who were not even looking. One more person is ready to join you at any time.',
  },
  armchair: {
    name: 'Armchair',
    description: 'Whoever of your team talks to them gets up less tired.',
  },
  schoolReport: {
    name: 'School report',
    description: 'The more somebody can still grow, the more they learn from them.',
  },
  wallPlanner: {
    name: 'Wall planner',
    description: 'Nobody goes for a break while a colleague of the same job is away, unless they are really tired.',
  },
  bunchOfKeys: {
    name: 'Bunch of keys',
    description: 'Lets strangers use the empty desks. What they pay makes the rent smaller.',
  },
  businessCards: {
    name: 'Business cards',
    description: 'A client who has paid tells a friend, who is here the next moment.',
  },
  guestBook: {
    name: 'Guest book',
    description: 'A client who has paid asks again at once, and brings more money.',
  },
  chessClock: {
    name: 'Chess clock',
    description: 'Lets sellers wait half as long again, and gets half as much more off the price.',
  },
  invitation: {
    name: 'Invitation',
    description: 'Owners of companies without a stock talk to nobody else, and start with a lower price.',
  },
  secondScreen: {
    name: 'Second screen',
    description: 'Tries out other numbers for two rules at the same time.',
  },
  blueprint: {
    name: 'Blueprint',
    description: 'Rules have a number for each mood of the market: further away when prices jump more, closer when they are calm. Programs for traders forget nothing when the mood changes.',
  },
  redSwitch: {
    name: 'Big red switch',
    description: 'When the machines break down, they and all rules stop at once. Nothing costs extra and nothing is forgotten, but no rule or program helps either.',
  },
  luckyCoin: {
    name: 'Lucky coin',
    description: 'Every second deal that goes wrong, they get out before it gets worse.',
  },
  addsToWinners: {
    name: 'One more wave',
    description: 'Buys more of a trade that is winning. Everyone else has one go at each stock.',
  },
  smallOrders: {
    name: 'To the last cent',
    description: 'Never loses anything by clumsy orders as long as they are small.',
  },
  helpingHands: {
    name: 'Helping hands',
    description: 'When a job in the plant is empty, the best person of the team steps in.',
  },
}
