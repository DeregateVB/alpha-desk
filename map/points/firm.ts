import { FIRM_STAGES } from '../../src/data/firmStages'
import { RULE_TEMPLATES } from '../../src/data/automation'
import { listNamed } from '../lists'
import type { MapPoint } from '../types'

/** 1: everything about the trading firm. */
export const FIRM_POINTS: readonly MapPoint[] = [
  { no: '1', name: 'Trading firm', is: 'game', wish: true, text: 'The first world: people who trade stocks for you, with their own money, office and fund.' },

  { no: '1.1', topic: 'stages', is: 'game', wish: true, tab: 'firm', entries: listNamed(FIRM_STAGES) },
  { no: '1.1.1', name: 'Trading house', is: 'building', wish: true, text: 'The third stage: desks for industries, each with a leader you pick. A first desk leader is built, but not worth it yet, so this is paused.' },
  { no: '1.1.2', name: 'Fund company', is: 'planned', wish: true, text: 'The fourth stage: several funds of different kinds, with investors who trust you.' },
  { no: '1.1.3', name: 'International house', is: 'idea', text: 'Branches in other regions of the world, each with its own market and people.' },
  { no: '1.1.4', name: 'Legend', is: 'idea', text: 'The last stage: a name that moves markets, big projects and a dream team.' },
  { no: '1.1.5', topic: 'reputation', is: 'game', tab: 'firm' },
  { no: '1.1.6', name: 'Reputation brings better recruits', is: 'idea', text: 'A well-known firm gets better applications.' },
  { no: '1.1.7', name: 'Goals with a story', is: 'idea', text: 'Milestones for how you did something, such as a downturn without a loss.' },
  { no: '1.1.8', name: 'Name and values of your house', is: 'idea', text: 'You give the house a name and a value such as daring or careful. It attracts people who think alike.' },
  { no: '1.1.9', name: 'You are the house', is: 'planned', wish: true, text: 'You are no person with a desk, but the house itself. Today this only shows in what you can and cannot do.' },
  { no: '1.1.10', name: 'Rival trading firms', is: 'idea', text: 'Other firms with a ranking to climb.' },

  { no: '1.2', name: 'Money', is: 'game', topic: 'cash' },
  { no: '1.2.1', topic: 'netWorth', is: 'game' },
  { no: '1.2.2', topic: 'accounts', is: 'game', wish: true },
  { no: '1.2.3', topic: 'reserve', is: 'game', wish: true },
  { no: '1.2.4', name: 'Savings list', is: 'game', wish: true, text: 'As in the company (2.1.8). Put what you want to buy on one list, from any tab. The game adds it up and keeps that much in reserve, so you never have to.' },
  { no: '1.2.5', topic: 'dividends', is: 'game', wish: true },
  { no: '1.2.6', topic: 'drip', is: 'game', wish: true },
  { no: '1.2.7', topic: 'runningCosts', is: 'game' },
  { no: '1.2.8', topic: 'coverage', is: 'game' },
  { no: '1.2.9', topic: 'unpaid', is: 'game' },
  { no: '1.2.10', topic: 'rescue', is: 'game', feature: 'rescueLoan' },
  { no: '1.2.11', name: 'Bank loans for the firm', is: 'idea', text: 'Quick money with interest.' },
  { no: '1.2.12', name: 'The firm goes public', is: 'idea', text: 'Sell shares of the trading firm itself.' },
  { no: '1.2.13', name: 'Insurance', is: 'idea', text: 'Pay a little all the time, and lose less when something bad happens.' },

  {
    no: '1.3', topic: 'desk', is: 'game', wish: true, tab: 'market',
    review: {
      kind: 'watch', phase: 'early',
      why: 'In the first hour you hire an intern, set a budget and then watch the trades. Little that you do changes how the money is made.',
      fix: 'Give the firm a direction, such as careful, balanced or daring, and show after a while what it earned compared with the others.',
    },
  },
  { no: '1.3.1', name: 'You never trade by hand', is: 'game', wish: true, text: 'People and rules buy and sell. The buttons for it exist only in dev mode.' },
  { no: '1.3.2', topic: 'style', is: 'game' },
  { no: '1.3.3', topic: 'budget', is: 'game', wish: true },
  { no: '1.3.4', topic: 'handles', is: 'game', wish: true },
  { no: '1.3.5', name: 'Stretch', is: 'game', text: 'Lets a trader invest more than they handle well. It lowers all their skills, so it is never free money.' },
  { no: '1.3.6', topic: 'tradingCosts', is: 'game' },
  { no: '1.3.7', name: 'What traders look at', is: 'game', text: 'The reasons for a trade that traders can see, and judge well or badly.', group: 'What traders look at' },
  { no: '1.3.8', name: 'Watchlist', is: 'game', text: 'A trader follows about 60 stocks closely enough to buy them. An industry fits, the whole market does not.' },
  { no: '1.3.9', name: 'Bigger positions with one or few stocks', is: 'game', wish: true, text: 'A trader may work on one stock, an industry or everything. Fewer stocks mean more risk.' },
  { no: '1.3.10', name: 'Special desks', is: 'idea', text: 'A small desk with a rule of its own as a challenge, such as at most three people or only small companies. Success brings something lasting.' },
  { no: '1.3.11', name: 'Betting on falling prices', is: 'idea', text: 'Selling single stocks short.' },
  { no: '1.3.12', name: 'Trading with borrowed money', is: 'idea', text: 'Bigger trades, with the risk of a forced sale.' },
  { no: '1.3.13', name: 'Options', is: 'planned', wish: true, text: 'Puts and calls, with real calculations: pay for protection, or for a big bet.' },
  { no: '1.3.14', name: 'Shares before a company goes public', is: 'idea', text: 'Something that only very good traders get.' },
  { no: '1.3.15', name: 'Large orders in small parts', is: 'idea', text: 'Moves the price less, so large firms can still trade small companies.' },
  { no: '1.3.16', name: 'Why every trade was made', is: 'building', wish: true, text: 'You do not trade, but you can see and understand why a trader did it, also when it was a bad idea.' },
  { no: '1.3.17', topic: 'look', is: 'game', wish: true },

  { no: '1.4', topic: 'automation', is: 'game', wish: true, feature: 'automation', tab: 'automation' },
  { no: '1.4.1', name: 'Ready-made rules', is: 'game', text: 'Rules to start with. Add one, then change its numbers.', entries: listNamed(RULE_TEMPLATES) },
  { no: '1.4.2', name: 'What a rule counts for', is: 'game', wish: true, text: 'Everything, one industry, one stock, or the trades of one trader.' },
  { no: '1.4.3', name: 'Order of the rules', is: 'game', text: 'Rules are checked from top to bottom, and each stock is traded by at most one rule per check.' },
  {
    no: '1.4.4', name: 'What each rule earned or cost', is: 'idea', text: 'Money made and lost by every rule, on the rule itself.',
    review: {
      kind: 'watch', phase: 'middle',
      why: 'You can set up rules, but you never see if one helps. So changing its numbers is guessing.',
      fix: 'Show on each rule what it earned or saved, compared with doing nothing. This is what makes tuning fun.',
    },
  },
  {
    no: '1.4.5', name: 'Tuning as the endgame', is: 'planned', wish: true, text: 'Automate as much as possible. Later the fun is in tuning it, and who understands the game better gets more out of it.',
    review: {
      kind: 'watch', phase: 'late',
      why: 'A large firm runs alone, and there is hardly anything left to improve in how it runs.',
      fix: 'Make the rules deep enough that a great setup earns about 20 to 30% more than a normal one, with good defaults for everyone else.',
    },
  },
  { no: '1.4.6', name: 'Combined conditions', is: 'idea', text: 'For example: buy after a fall, but only in good times.' },
  { no: '1.4.7', name: 'Rules for each mood of the market', is: 'idea', text: 'A careful set for downturns and a bold one for good times.' },
  { no: '1.4.8', name: 'Target mix', is: 'idea', text: 'Set 60, 30 and 10%, and the firm keeps it that way.' },
  { no: '1.4.9', name: 'Saved sets of rules', is: 'idea', text: 'Save all rules as one set, and switch with one click.' },
  { no: '1.4.10', name: 'Test a rule on past prices', is: 'idea', text: 'See what a rule would have done before you use it.' },
  { no: '1.4.11', name: 'Rules for people and the office', is: 'idea', text: 'Rest whoever is tired, buy the next upgrade when there is enough money, hire for an empty seat.' },
  { no: '1.4.12', name: 'Rules that follow tips', is: 'idea', text: 'A rule acts when an analyst hears something early.' },
  { no: '1.4.13', name: 'Rules for the hedge fund', is: 'idea', text: 'The game could do it already, but there is no place to set them.' },
  { no: '1.4.14', name: 'Traders who dislike strict rules', is: 'idea', text: 'Too many rules cost the trust of good people.' },
  { no: '1.4.15', name: 'Basic automation from the start', is: 'game', wish: true, text: 'Nothing has to be done by hand hundreds of times first. The intern trades from the first minute.' },

  {
    no: '1.5', topic: 'clients', is: 'game', wish: true, feature: 'clients', group: 'Clients',
    review: {
      kind: 'click', phase: 'middle',
      why: 'Each client brings one job. You accept it, pick a trader and wait, again and again.',
      fix: 'Say once which clients the firm takes and who may work for them. Only unusual ones ask you.',
    },
  },
  { no: '1.5.1', name: 'What clients ask for', is: 'game', text: 'A gain to reach, and often a loss that must not happen.' },
  { no: '1.5.2', name: 'Clients who come back', is: 'idea', text: 'Someone who was happy brings more money the next time.' },
  { no: '1.5.3', name: 'Clients for a whole desk', is: 'idea', text: 'Large clients who want a team instead of one trader.' },
  { no: '1.5.4', name: 'A leader who picks clients', is: 'idea', text: 'Takes the small ones off your hands.' },

  {
    no: '1.6', topic: 'fund', is: 'game', wish: true, feature: 'hedgeFund', tab: 'fund',
    review: {
      kind: 'watch', phase: 'late',
      why: 'After you open the fund and move people into it, there is nothing left to decide.',
      fix: 'Give each fund a strategy that attracts other investors, such as safe income or fast growth.',
    },
  },
  { no: '1.6.1', topic: 'investors', is: 'game' },
  { no: '1.6.2', name: 'Fees', is: 'game', text: 'A small part of all money, and a share of the profit. This is what your firm earns.' },
  { no: '1.6.3', name: 'Move people into the fund', is: 'game', text: 'Whoever works for the fund is missing in the firm.' },
  { no: '1.6.4', name: 'Several funds', is: 'planned', text: 'Each with its own people and results.' },
  { no: '1.6.5', name: 'Kinds of funds', is: 'planned', text: 'Each with its own strategy, fees and investors.' },
  { no: '1.6.6', name: 'Large single investors', is: 'idea', text: 'One person with a lot of money and wishes of their own.' },
  { no: '1.6.7', name: 'A fund manager', is: 'idea', text: 'Someone who runs a whole fund without you.' },

  {
    no: '1.7', topic: 'gems', is: 'game', wish: true, feature: 'hiddenGems', tab: 'gems',
    review: {
      kind: 'click', phase: 'middle',
      why: 'A find is gone after about two minutes. If you look at the other world, you miss it.',
      fix: 'Give analysts a limit up to which they invest alone. Only larger finds ask you, and wait longer.',
    },
  },
  { no: '1.7.1', name: 'What the analyst says', is: 'game', text: 'Reasons for and against. A weak analyst falls for companies that only look great.' },
  { no: '1.7.2', name: 'Stakes', is: 'game', text: 'A part of a small company. It turns into shares if the company goes public, and can be sold before.' },
  { no: '1.7.3', name: 'Gems for the hedge fund', is: 'idea', text: 'The fund invests in small companies too.' },
  { no: '1.7.4', name: 'A gem as a supplier', is: 'idea', text: 'Your company signs a contract with it, or buys all of it.' },
  { no: '1.7.5', name: 'Page of a gem you own a part of', is: 'idea', text: 'Look it up like any larger company.' },
  { no: '1.7.6', name: 'More discoveries like this', is: 'planned', wish: true, text: 'Finds of other kinds, also among people and inside subsidiaries.' },

  { no: '1.8', topic: 'office', is: 'game', wish: true, tab: 'office' },
  {
    no: '1.8.1', topic: 'gear', is: 'game', wish: true, feature: 'equipment', group: 'Office gear',
    review: {
      kind: 'click', phase: 'early',
      why: 'Six items with several levels each are bought one at a time. The next one is nearly always right once you can pay for it.',
      fix: 'Let the office manager buy gear from a budget. You only decide what comes first.',
    },
  },
  { no: '1.8.2', topic: 'cleanliness', is: 'game', wish: true, feature: 'cleanliness' },
  {
    no: '1.8.3', topic: 'seating', is: 'game', feature: 'seating',
    review: {
      kind: 'watch', phase: 'middle',
      why: 'The office manager decides who sits together, and you have no say.',
      fix: 'You may ask for a pair. The manager weighs it like any wish.',
    },
  },
  { no: '1.8.4', topic: 'bonuses', is: 'game' },
  { no: '1.8.5', name: 'Move to a smaller office', is: 'game', text: 'Lowers the rent and brings back a part of the price.' },
  { no: '1.8.6', name: 'Larger offices', is: 'idea', text: 'The office ends at four sizes today, long before the firm does.' },
  { no: '1.8.7', name: 'Rooms', is: 'idea', text: 'A gym, a library or a news desk, each with its own effect.' },
  { no: '1.8.8', name: 'Sets of gear', is: 'idea', text: 'Items that fit together bring something extra.' },
  { no: '1.8.9', name: 'Decoration and trophies', is: 'idea', text: 'Plants, art and what the firm has won.' },
  { no: '1.8.10', name: 'An office you can see', is: 'idea', text: 'People sit at their desks and react to the market.' },
]
