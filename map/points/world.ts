import { listGoods, listPace, listStocks } from '../lists'
import type { MapPoint } from '../types'

/** 4: everything that goes on around the player. */
export const WORLD_POINTS: readonly MapPoint[] = [
  { no: '4', name: 'The world', is: 'game', wish: true, text: 'The stock market, events, hundreds of other companies, and the goods they trade.' },

  { no: '4.1', name: 'Stock market', is: 'game', wish: true, topic: 'stocks', entries: listStocks },
  { no: '4.1.1', topic: 'etf', is: 'game', wish: true, group: 'Funds that people buy' },
  { no: '4.1.2', topic: 'prices', is: 'game', wish: true },
  { no: '4.1.3', topic: 'priceChange', is: 'game' },
  { no: '4.1.4', topic: 'yield', is: 'game' },
  { no: '4.1.5', topic: 'scarcity', is: 'game', wish: true },
  { no: '4.1.6', name: 'Calm prices, sharp only with news', is: 'game', wish: true, text: 'The worst half minute of a usual stock costs about 4%. Only sudden news about a company moves it faster.' },
  { no: '4.1.7', name: 'Bonds and gold', is: 'idea', text: 'Calm investments that hold up in a downturn.' },
  { no: '4.1.8', name: 'Very wild investments', is: 'idea', text: 'Crypto or tiny companies with huge swings.' },
  { no: '4.1.9', name: 'Other large investors', is: 'idea', text: 'Groups with their own style, who also buy and sell.' },
  { no: '4.1.10', name: 'ETFs for every industry', is: 'game', wish: true, text: 'One for each industry, and for the whole market, large companies, small ones and dividends. They hold what is there, also your own company once it has a stock.' },
  { no: '4.1.11', name: 'Funds that move prices', is: 'idea', text: 'Today nobody notices when a fund buys a stock. Getting into a large fund could lift its price for a while.' },

  {
    no: '4.2', topic: 'events', is: 'game', wish: true, feature: 'events', group: 'Events', tab: 'news',
  },
  { no: '4.2.1', name: 'Stories in several steps', is: 'game', wish: true, text: 'An affair, then a probe, then a verdict. People in them are always made up.' },
  { no: '4.2.2', topic: 'news', is: 'game', wish: true, feature: 'newsAnalysts' },
  { no: '4.2.3', topic: 'regime', is: 'game' },
  { no: '4.2.4', name: 'More moods of the market', is: 'idea', text: 'Boom, crash, sideways and recovery. Today there are two.' },
  { no: '4.2.5', name: 'Fixed reaction to events', is: 'idea', text: 'Set once what the firm does when something of a kind happens.' },
  { no: '4.2.6', name: 'Events about your own people', is: 'idea', text: 'Someone gets an offer, or has a great idea.' },
  { no: '4.2.7', name: 'Seasons', is: 'idea', text: 'Demand that changes in a rhythm, without a calendar.' },
  { no: '4.2.8', name: 'Politics', is: 'idea', text: 'Mayors, laws and taxes. Peter does not want it for now.' },
  { no: '4.2.9', name: 'Rumours spread on purpose', is: 'idea', text: 'Someone wants a price to move.' },
  { no: '4.2.10', name: 'Large events build up and last', is: 'game', wish: true, text: 'News about one company is common and short. What hits an industry or everyone is rare and takes minutes, and a downturn about half an hour.' },
  { no: '4.2.11', topic: 'eventChoices', is: 'game', wish: true, feature: 'eventChoices' },
  { no: '4.2.12', name: 'Decisions about single companies', is: 'idea', text: 'A question when news hits your own company, such as a recall, or a subsidiary.' },

  { no: '4.3', name: 'Other companies', is: 'game', wish: true, tab: 'companies', text: 'Hundreds of companies run on the same rules as yours: rivals, suppliers and customers.' },
  { no: '4.3.1', topic: 'companyFigures', is: 'game', wish: true },
  { no: '4.3.2', topic: 'newCompanies', is: 'game', wish: true, feature: 'founding' },
  { no: '4.3.3', name: 'Growing too fast', is: 'game', wish: true, text: 'A team can only handle so much growth. After that, trust and customers get lost. How growth works is at 2.5.2.' },
  { no: '4.3.4', name: 'Pages only for important companies', is: 'game', wish: true, text: 'All others run in the background until they matter.' },
  { no: '4.3.5', name: 'Bankruptcy', is: 'game', text: 'Whoever loses money for too long closes. The customers go to those who are left.' },
  { no: '4.3.6', name: 'Small companies keep a chance', is: 'game', wish: true, text: 'They handle change better, and catching up in technology is cheap.' },
  { no: '4.3.7', name: 'The world does not run away', is: 'planned', wish: true, text: 'Large companies start ahead, but move slowly. Today the usual technology rises within hours.' },
  { no: '4.3.8', name: 'Rivals that add products', is: 'idea', text: 'Today each of them keeps what it makes.' },
  { no: '4.3.9', name: 'One main rival', is: 'idea', text: 'A company with a face that answers what you do.' },

  { no: '4.4', name: 'Goods and their prices', is: 'game', wish: true, text: 'Everything that companies make and need. Each price follows from what goes into it.', entries: listGoods },
  { no: '4.4.1', name: 'One price moves the next', is: 'game', wish: true, text: 'Dearer oil makes power and transport dearer, and then everything that needs them.' },
  { no: '4.4.2', name: 'Stronger swings of building materials', is: 'idea', text: 'Today building costs change by about 5%, so timing hardly matters.' },
  { no: '4.4.3', name: 'What companies need moves prices', is: 'idea', text: 'Today only events, costs and shortages do.' },

  { no: '4.5', name: 'How your two worlds touch', is: 'game', wish: true, text: 'Money never moves from one to the other. But your traders can buy the stock of your own company.' },
  { no: '4.5.1', name: 'What you hold in each company', is: 'game', wish: true, text: 'Shows how much money your firm has in a rival or supplier, funds included.' },
  { no: '4.5.2', name: 'Takeovers of stocks your firm holds', is: 'game', wish: true, text: 'The company pays the firm the normal market price. Peter chose to keep it so.' },
  { no: '4.5.3', name: 'Analysts help the company', is: 'idea', text: 'They warn of a supplier in trouble, or find someone to take over.' },
  { no: '4.5.4', name: 'A scandal hurts both sides', is: 'idea', text: 'And a good name on one side opens doors on the other.' },
  { no: '4.5.5', name: 'No cheating', is: 'game', wish: true, text: 'Your traders treat the stock of your own company like that of a stranger. They buy it only if it is worth it.' },

  { no: '4.6', name: 'Time', is: 'game', wish: true, text: 'The game runs in real time and never shows a calendar.' },
  { no: '4.6.1', name: 'Only while it is open', is: 'game', wish: true, text: 'A closed game stands still.' },
  { no: '4.6.2', topic: 'afk', is: 'game', wish: true },
  { no: '4.6.3', topic: 'briefing', is: 'game' },
  { no: '4.6.4', name: 'Normal speed and pause', is: 'game', wish: true, text: 'Faster speeds exist only in dev mode.' },
  { no: '4.6.5', name: 'A game for months', is: 'planned', wish: true, text: 'Always something to work towards: one goal within the hour, one for the day, one for weeks. Several parts exist, the whole path does not.' },
  { no: '4.6.6', name: 'AFK mode with bonuses', is: 'idea', text: 'People or upgrades that make it earn more.' },
  { no: '4.6.7', name: 'One pace for everything', is: 'building', wish: true, text: 'Five steps from seconds to many hours. Everything old and new picks one, so the game keeps one rhythm. Trades, events and your company are done. Parts of the trading firm follow.', entries: listPace },
  { no: '4.6.8', name: 'One scale for big prices', is: 'game', wish: true, text: 'Prices of goals come from one calculation and are nice round numbers. The next big goal costs about ten times as much. The trading firm and your company use it.' },
]
