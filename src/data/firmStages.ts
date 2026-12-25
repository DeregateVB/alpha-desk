import type { FirmMilestone, FirmStage } from '../types/game'

/**
 * The path of the trading firm, in order. The player's own job changes with each stage.
 * A stage only says what it takes and what it opens: the systems ask `hasStage`. Later
 * ones, such as branches in other regions, go at the end. Never rename a shipped id.
 */
export const FIRM_STAGES: readonly [FirmStage, ...FirmStage[]] = [
  {
    id: 'spare-room',
    name: 'Spare room',
    description: 'One desk, some savings and somebody who wants to learn.',
    job: 'You find the first people who trade for you, and give them room to learn.',
    opens: [],
    goals: [],
  },
  {
    id: 'small-firm',
    name: 'Small firm',
    description: 'A small team with a door sign. People in town start to ask about you.',
    job: 'You find out who is good at what, and send the right trader to each client.',
    opens: ['Clients bring money for one of your traders to invest'],
    goals: [
      { id: 'team', amount: 2 },
      { id: 'goodTrades', amount: 8 },
    ],
  },
]

/**
 * Each counts once in the life of a firm. The worth of a firm has the longest list, so
 * that there is always a next one. One can be deleted at any time.
 */
export const FIRM_MILESTONES: readonly FirmMilestone[] = [
  { id: 'worth-15k', name: 'First profit', goal: { id: 'worth', amount: 15_000 }, reputation: 1 },
  { id: 'worth-30k', name: 'Out of the woods', goal: { id: 'worth', amount: 30_000 }, reputation: 1 },
  { id: 'worth-50k', name: 'A real business', goal: { id: 'worth', amount: 50_000 }, reputation: 2 },
  { id: 'worth-100k', name: 'Six figures', goal: { id: 'worth', amount: 100_000 }, reputation: 3 },
  { id: 'worth-250k', name: 'Known in town', goal: { id: 'worth', amount: 250_000 }, reputation: 4 },
  { id: 'worth-500k', name: 'Known in the country', goal: { id: 'worth', amount: 500_000 }, reputation: 5 },
  { id: 'worth-1m', name: 'First million', goal: { id: 'worth', amount: 1_000_000 }, reputation: 6 },
  { id: 'worth-3m', name: 'The papers call', goal: { id: 'worth', amount: 3_000_000 }, reputation: 7 },
  { id: 'worth-10m', name: 'Eight figures', goal: { id: 'worth', amount: 10_000_000 }, reputation: 8 },
  { id: 'worth-30m', name: 'One of the large ones', goal: { id: 'worth', amount: 30_000_000 }, reputation: 9 },
  { id: 'worth-100m', name: 'A house name', goal: { id: 'worth', amount: 100_000_000 }, reputation: 10 },
  { id: 'worth-1b', name: 'First billion', goal: { id: 'worth', amount: 1_000_000_000 }, reputation: 12 },
  { id: 'worth-10b', name: 'Rich enough for a tower or two', goal: { id: 'worth', amount: 10_000_000_000 }, reputation: 8 },
  { id: 'worth-100b', name: 'Richer than some countries', goal: { id: 'worth', amount: 100_000_000_000 }, reputation: 8 },

  { id: 'team-1', name: 'Not alone any more', goal: { id: 'team', amount: 1 }, reputation: 1 },
  { id: 'team-4', name: 'A full table at lunch', goal: { id: 'team', amount: 4 }, reputation: 2 },
  { id: 'team-8', name: 'Name tags needed', goal: { id: 'team', amount: 8 }, reputation: 3 },
  { id: 'team-12', name: 'A full floor', goal: { id: 'team', amount: 12 }, reputation: 4 },

  { id: 'office-2', name: 'Out of the spare room', goal: { id: 'office', amount: 2 }, reputation: 1 },
  { id: 'office-3', name: 'A good address', goal: { id: 'office', amount: 3 }, reputation: 2 },
  { id: 'office-4', name: 'A trading floor', goal: { id: 'office', amount: 4 }, reputation: 3 },
  { id: 'office-5', name: 'Your name in the skyline', goal: { id: 'office', amount: 5 }, reputation: 5 },
  { id: 'office-6', name: 'The centre of the world', goal: { id: 'office', amount: 6 }, reputation: 7 },

  { id: 'clients-1', name: 'First happy client', goal: { id: 'clientsServed', amount: 1 }, reputation: 1 },
  { id: 'clients-5', name: 'Word gets around', goal: { id: 'clientsServed', amount: 5 }, reputation: 2 },
  { id: 'clients-15', name: 'Regulars', goal: { id: 'clientsServed', amount: 15 }, reputation: 3 },
  { id: 'clients-40', name: 'A waiting list', goal: { id: 'clientsServed', amount: 40 }, reputation: 4 },
  { id: 'clients-100', name: 'A hundred thank-you cards', goal: { id: 'clientsServed', amount: 100 }, reputation: 6 },
  { id: 'clients-250', name: 'Half the town', goal: { id: 'clientsServed', amount: 250 }, reputation: 8 },

  { id: 'gain-10', name: 'A good hand', goal: { id: 'clientGain', amount: 0.1 }, reputation: 1 },
  { id: 'gain-25', name: 'They tell their friends', goal: { id: 'clientGain', amount: 0.25 }, reputation: 3 },
  { id: 'gain-50', name: 'A legendary run', goal: { id: 'clientGain', amount: 0.5 }, reputation: 5 },

  { id: 'friends-1', name: 'A friend of the house', goal: { id: 'clientFriends', amount: 1 }, reputation: 2 },
  { id: 'friends-3', name: 'Coffee is always ready', goal: { id: 'clientFriends', amount: 3 }, reputation: 3 },
  { id: 'friends-6', name: 'Invited to every wedding', goal: { id: 'clientFriends', amount: 6 }, reputation: 5 },
  { id: 'friends-10', name: 'They brought their children', goal: { id: 'clientFriends', amount: 10 }, reputation: 7 },

  { id: 'fund-100k', name: 'Trusted by investors', goal: { id: 'fundSize', amount: 100_000 }, reputation: 2 },
  { id: 'fund-1m', name: 'A million on trust', goal: { id: 'fundSize', amount: 1_000_000 }, reputation: 4 },
  { id: 'fund-10m', name: 'A fund with a name', goal: { id: 'fundSize', amount: 10_000_000 }, reputation: 6 },
]
