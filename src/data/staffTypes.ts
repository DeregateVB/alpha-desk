import type { StaffRole, StaffTask, StaffTaskId } from '../types/game'

/**
 * What every kind of employee is there for: what they do better and worse than others, and
 * which tasks are theirs. This is the one list to read before adding a new type, because
 * two types that do the same are one too many.
 *
 * The rules: a special task belongs to exactly one type. When a job is empty, someone may
 * cover the everyday part, but not the special task. Skill changes how likely and how large
 * it is, and never switches it on or off.
 */
interface StaffType {
  name: string
  /** Where they work. Trading and the company are two worlds that share no people. */
  place: 'office' | 'factory' | 'subsidiary'
  better: string
  worse: string
  /** Without a special one, the type still needs something that only it can do. */
  tasks: readonly StaffTaskId[]
}

export const STAFF_TYPES: Readonly<Record<string, StaffType> & Record<StaffRole, StaffType>> = {
  trader: {
    name: 'Trader',
    place: 'office',
    better: 'Knowing when to buy and when to sell.',
    worse: 'Seeing through a good story without help.',
    tasks: ['trade'],
  },
  analyst: {
    name: 'Analyst',
    place: 'office',
    better: 'Judging what a company is worth.',
    worse: 'Acting on it. Without a trader, all of it stays on paper.',
    tasks: ['advise', 'earlyNews', 'scout', 'inquire'],
  },
  riskOfficer: {
    name: 'Risk officer',
    place: 'office',
    better: 'Keeping losses small, and weak traders from trading too often.',
    worse: 'Small teams, and bold ideas. Strong traders lose some big wins.',
    tasks: ['limitRisk', 'checkOrders', 'stopTrades'],
  },
  officeManager: {
    name: 'Office manager',
    place: 'office',
    better: 'Keeping many people fresh, and bringing the right ones together.',
    worse: 'Small teams, which keep the office clean themselves.',
    tasks: ['runOffice', 'seatPeople'],
  },
  hrManager: {
    name: 'HR manager',
    place: 'office',
    better: 'Finding out who people really are, and bringing in the right ones.',
    worse: 'Everything that earns money right now.',
    tasks: ['meetPeople', 'inviteRecruits'],
  },
  deskLeader: {
    name: 'Desk leader',
    place: 'office',
    better: 'Getting money to the traders who make the most of it.',
    worse: 'Small teams, where there is nobody to choose from.',
    tasks: ['backTraders', 'coachTraders', 'leadTeam'],
  },
  systemsEngineer: {
    name: 'Systems engineer',
    place: 'office',
    better: 'Firms with more money than their traders handle, and a few very good traders.',
    worse: 'Small firms, where traders already handle all the money.',
    tasks: ['writePrograms', 'runMachines', 'tuneRules'],
  },
  dealmaker: {
    name: 'Dealmaker',
    place: 'office',
    better: 'Buying a lot at once for less than the price, and companies before they are on the stock market.',
    worse: 'Firms that need every dollar at their traders\' desks.',
    tasks: ['makeDeals', 'openDoors'],
  },
  clientManager: {
    name: 'Client manager',
    place: 'office',
    better: 'Getting people to trust you with their money, and sending them the right trader.',
    worse: 'Firms that need every trader at their own desk.',
    tasks: ['findClients', 'sendTraders'],
  },
  manager: {
    name: 'Plant manager',
    place: 'factory',
    better: 'Growing without trouble, and covering jobs that are empty.',
    worse: 'Each covered job, next to someone who does nothing else.',
    tasks: ['bigOrder', 'growHome'],
  },
  leader: {
    name: 'Regional leader',
    place: 'factory',
    better: 'Looking after many plants from afar.',
    worse: 'Knowing one plant as well as its own manager.',
    tasks: ['fillJobs', 'orderLines'],
  },
  floor: {
    name: 'Floor manager',
    place: 'factory',
    better: 'Getting more out of the same workers and lines.',
    worse: 'Finding new workers.',
    tasks: ['extraShift'],
  },
  hiring: {
    name: 'Hiring manager',
    place: 'factory',
    better: 'Finding workers who are trained already, and seeing who people really are.',
    worse: 'Making something of the workers who are there.',
    tasks: ['meetWorkers'],
  },
  training: {
    name: 'Training officer',
    place: 'factory',
    better: 'Turning new workers into good ones for less money.',
    worse: 'Quick results. A course pays off much later.',
    tasks: ['findTalent'],
  },
  logistics: {
    name: 'Logistics officer',
    place: 'factory',
    better: 'Shipping the same goods with fewer trucks.',
    worse: 'Anything inside the factory.',
    tasks: ['bookTrucks'],
  },
  technology: {
    name: 'Chief technology officer',
    place: 'factory',
    better: 'Reaching the next level of technology for less money.',
    worse: 'What is made right now. Research pays off later.',
    tasks: ['nextLevel'],
  },
  ceo: {
    name: 'CEO',
    place: 'subsidiary',
    better: 'Running a whole company, and picking its team.',
    worse: 'Listening. You only pick the CEO, and the rest is up to them.',
    tasks: ['pickTeam', 'spendExtra'],
  },
  'group-operations': {
    name: 'Head of production',
    place: 'subsidiary',
    better: 'Keeping costs down.',
    worse: 'Growth.',
    tasks: ['costTrick'],
  },
  'group-staff': {
    name: 'Head of staff',
    place: 'subsidiary',
    better: 'Letting a company grow without trouble.',
    worse: 'Saving money.',
    tasks: ['lendTeam'],
  },
  'group-research': {
    name: 'Head of research',
    place: 'subsidiary',
    better: 'Reaching the next level of technology for less money.',
    worse: 'What is made right now.',
    tasks: ['shareKnowHow'],
  },
}

/**
 * What the engine asks for by `canDo`, instead of the name of a type. So a task can move to
 * another type, or be switched off, without a change where it is carried out.
 */
export const STAFF_TASKS: Readonly<Record<StaffTaskId, StaffTask>> = {
  trade: { name: 'Trade', description: 'Buys and sells stocks.', feeds: 'cash and prices', isSpecial: true },
  advise: { name: 'Advise traders', description: 'Makes traders of the same stocks better.', feeds: 'trades' },
  earlyNews: {
    name: 'Early news',
    description: 'Hears of news before everyone else.',
    feeds: 'trades',
    isSpecial: true,
  },
  scout: {
    name: 'Hidden gems',
    description: 'Finds unknown companies to invest in.',
    feeds: 'stakes',
    isSpecial: true,
  },
  inquire: {
    name: 'Judge bosses',
    description: 'Finds out how good the people are who run a company.',
    feeds: 'trades',
    isSpecial: true,
  },
  limitRisk: { name: 'Limit trades', description: 'Limits how much goes into one stock.', feeds: 'trades' },
  checkOrders: {
    name: 'Check orders',
    description: 'Refuses orders that look like a loss, before they go out.',
    feeds: 'trades',
    isSpecial: true,
  },
  stopTrades: {
    name: 'Stop a trade',
    description: 'Closes a trade of someone else, and nobody may buy it back for a while.',
    feeds: 'trades',
    isSpecial: true,
  },
  runOffice: { name: 'Run the office', description: 'Hires the cleaners.', feeds: 'burnout and morale' },
  seatPeople: {
    name: 'Seat people',
    description: 'Decides who sits together. Neighbours learn from each other, and analysts help the trader beside them more.',
    feeds: 'trades and levels',
    isSpecial: true,
  },
  meetPeople: {
    name: 'Interviews',
    description: 'Finds out what people do not tell, before you hire them.',
    feeds: 'hiring for the office',
    isSpecial: true,
  },
  inviteRecruits: {
    name: 'Invitations',
    description: 'Picks who gets invited when several people ask for a job, so more promising ones come.',
    feeds: 'hiring for the office',
    isSpecial: true,
  },
  backTraders: {
    name: 'Split the money',
    description: 'Decides which traders get more of the money, and helps them to handle it.',
    feeds: 'trades',
    isSpecial: true,
  },
  coachTraders: {
    name: 'Coach traders',
    description: 'Whoever gets their attention learns faster.',
    feeds: 'levels',
    isSpecial: true,
  },
  leadTeam: {
    name: 'Lead a team alone',
    description: 'As the chief of an extra team they hire, train and replace people without you.',
    feeds: 'extra teams',
    isSpecial: true,
  },
  writePrograms: {
    name: 'Write programs for traders',
    description: 'A trader with a program handles more money and studies a trade in less time.',
    feeds: 'money traders handle and time per trade',
    isSpecial: true,
  },
  runMachines: {
    name: 'Run the machines',
    description: 'Machines place the orders of everyone, so each trade costs less.',
    feeds: 'costs of every trade',
    isSpecial: true,
  },
  tuneRules: {
    name: 'Look after your rules',
    description: 'Holds back orders of your rules that look like a mistake, and tries out other numbers.',
    feeds: 'rules of the house',
    isSpecial: true,
  },
  makeDeals: {
    name: 'Buy whole blocks',
    description: 'Finds people who must sell many shares at once, and pays less than the price.',
    feeds: 'gains of the firm',
    isSpecial: true,
  },
  openDoors: {
    name: 'Buy before the stock market',
    description: 'Finds good companies without a stock, buys a part and helps them to get listed.',
    feeds: 'gains of the firm, and new stocks',
    isSpecial: true,
  },
  findClients: {
    name: 'Find clients',
    description: 'Meets people with money, so that clients come sooner, pay more and are more patient.',
    feeds: 'pay from clients',
    isSpecial: true,
  },
  sendTraders: {
    name: 'Send traders to clients',
    description: 'Picks the trader who suits a client, among those you allow.',
    feeds: 'jobs for clients',
    isSpecial: true,
  },
  meetWorkers: {
    name: 'Factory interviews',
    description: 'Finds out what people for the factory do not tell.',
    feeds: 'hiring for the factory',
    isSpecial: true,
  },
  bookTrucks: {
    name: 'Shipping contracts',
    description: 'Books trucks at a fixed price.',
    feeds: 'shipping costs',
    isSpecial: true,
    isCovered: true,
  },
  nextLevel: {
    name: 'Next level',
    description: 'Decides which product gets the next level of technology.',
    feeds: 'quality and sales',
    isSpecial: true,
    isCovered: true,
  },
  bigOrder: {
    name: 'Big orders',
    description: 'Finds a customer who wants a lot by a fixed date, and agrees on the price.',
    feeds: 'cash of the company',
    isSpecial: true,
  },
  extraShift: {
    name: 'Extra shift',
    description: 'Lets the lines run at night when a big order would be late. The workers do not like it.',
    feeds: 'big orders, mood and dirt',
    isSpecial: true,
  },
  findTalent: {
    name: 'Talents',
    description: 'Finds workers in the courses who are made for a job in your team, and ask for little.',
    feeds: 'plant teams',
    isSpecial: true,
  },
  fillJobs: {
    name: 'Fill jobs alone',
    description: 'Finds people for the vacant jobs of a region without asking.',
    feeds: 'plant teams',
    isSpecial: true,
  },
  orderLines: {
    name: 'Order lines alone',
    description: 'Orders lines and buildings for a region with the money you allow.',
    feeds: 'output',
    isSpecial: true,
  },
  growHome: {
    name: 'Grow the home plants',
    description: 'The manager of your main plant orders lines and buildings at home, if you allow money for it.',
    feeds: 'output',
    isSpecial: true,
  },
  costTrick: {
    name: 'Cost tricks',
    description: 'Visits another company of your group and shows it how to produce for less.',
    feeds: 'costs of the whole group',
    isSpecial: true,
  },
  lendTeam: {
    name: 'Lend a team',
    description: 'Brings experienced people to another company of your group, so that it can grow faster without trouble.',
    feeds: 'growth of the whole group',
    isSpecial: true,
  },
  shareKnowHow: {
    name: 'Share know-how',
    description: 'Works with the researchers of another company of your group, so that the next level costs less.',
    feeds: 'research of the whole group',
    isSpecial: true,
  },
  pickTeam: {
    name: 'Pick a team',
    description: 'Hires and replaces the heads of a subsidiary.',
    feeds: 'profit of the subsidiary',
    isSpecial: true,
  },
  spendExtra: {
    name: 'Spend extra money',
    description: 'Decides what extra money from the owner is used for.',
    feeds: 'growth of the subsidiary',
    isSpecial: true,
  },
}
