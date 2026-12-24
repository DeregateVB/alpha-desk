import type { MapPoint } from '../types'

/** 6 and up: whole new paths that Peter wants later. Each gets a file of its own once it is built. */
export const LATER_POINTS: readonly MapPoint[] = [
  { no: '6', name: 'Shops', is: 'planned', wish: true, text: 'A third path for much later: an own retail empire with different kinds of stores, as in Biz Builder Deluxe or Capitalism Lab.' },
  { no: '6.1', name: 'Its own money and progress', is: 'planned', wish: true, text: 'Like the other two paths, it grows on its own and shares no cash with them.' },
  { no: '6.2', name: 'Kinds of stores', is: 'planned', wish: true, text: 'Showrooms for cars or bakeries, for example. See 2.5.10.' },
  { no: '6.3', name: 'Sells what your factory makes', is: 'planned', wish: true, text: 'Your shops are one possible buyer for your company, next to all others.' },
  { no: '6.4', name: 'A stock of its own', is: 'planned', wish: true, text: 'Once the empire is large enough, it goes public and your traders can buy it.' },

  { no: '7', name: 'Coins', is: 'planned', wish: true, text: 'A fourth path for much later: digital coins such as Bitcoin, and the machines that mine them.' },
  { no: '7.1', name: 'Mining rigs', is: 'planned', wish: true, text: 'Build and improve the machines that make coins.' },
  { no: '7.2', name: 'How it ties into the rest', is: 'planned', wish: true, text: 'Still to be decided with Peter.' },
  { no: '7.3', name: 'Coins move real prices', is: 'planned', wish: true, text: 'When many people want coins, power, chips and graphics cards get dearer. Then their makers produce more, until the prices sink again.' },
  { no: '7.4', name: 'Your company makes parts for rigs', is: 'idea', text: 'Such as graphics cards, which it can make already. A coin boom would then be its best time.' },
]
