import { listTabs } from '../lists'
import type { MapPoint } from '../types'

/** 5: what the player sees, how the game is saved, and the tools behind it. */
export const DISPLAY_POINTS: readonly MapPoint[] = [
  { no: '5', name: 'Saving and display', is: 'game', wish: true, text: 'What you see, how the game is kept, and the tools to build and balance it.' },

  { no: '5.1', name: 'Screens', is: 'game', wish: true, text: 'Two worlds, each with tabs of its own.', entries: listTabs },
  { no: '5.1.1', name: 'One world at a time', is: 'game', wish: true, text: 'You only see the tabs, people and numbers of the one that is open.' },
  { no: '5.1.2', name: 'Header', is: 'game', text: 'The most important numbers of the open world.' },
  { no: '5.1.3', name: 'Tidy screens', is: 'game', wish: true, text: 'The same style, but far less scrolling. Every screen fits a phone, a small laptop and a large monitor.' },
  { no: '5.1.4', name: 'Pictures', is: 'planned', wish: true, text: 'Made with AI. There is a place for every picture already.' },
  { no: '5.1.5', name: 'New parts appear one after another', is: 'game', wish: true, text: 'A tab comes once you can use it: clients with the second stage, rules after the first trade, your fund with the first office. So nobody is overwhelmed in the first minute.' },
  { no: '5.1.6', name: 'Less scrolling, on every screen', is: 'game', wish: true, text: 'A person fits on one or two screens instead of six. It uses the width of a small laptop or a big monitor, and still works on a phone.' },
  { no: '5.1.7', name: 'Subtabs', is: 'game', wish: true, text: 'Where a tab holds several things. The large tabs of the trading firm and of your company have them.' },
  { no: '5.1.8', name: 'List with details', is: 'game', wish: true, text: 'A short list, and everything about the one you pick beside it. People, clients, small companies, stocks, plants, jobs, subsidiaries and materials have it.' },
  { no: '5.1.9', topic: 'overview', is: 'game', wish: true, tab: 'overview', text: 'The first tab of each world. A press on a card leads to the right place, and what needs you comes first.' },
  { no: '5.1.10', name: 'Filters for candidates', is: 'game', wish: true, tab: 'staff', text: 'By kind of person, skill, potential and known perks. The game remembers what you picked.' },
  { no: '5.1.11', name: 'How a trader does for a client', is: 'game', wish: true, tab: 'firm', text: 'Where the result comes from, what helps and what hurts, best and worst trade, and where it leads.' },
  { no: '5.1.12', name: 'Long explanations fold away', is: 'game', wish: true, text: 'Open at first, and closed for good once you close them.' },
  { no: '5.1.13', name: 'Overview of your company', is: 'game', wish: true, tab: 'group', text: 'Its first tab once it has a factory: orders, plants, staff, stock, brand and everything else that counts.' },
  { no: '5.1.14', topic: 'needsYou', is: 'game', wish: true, tab: 'overview' },
  { no: '5.1.15', topic: 'find', is: 'game', wish: true },

  { no: '5.2', name: 'Understanding the game', is: 'game', wish: true, topic: 'start' },
  { no: '5.2.1', name: 'Hints', is: 'game', wish: true, text: 'Point at a word, or tap it, and it is explained.' },
  { no: '5.2.2', name: 'Wiki', is: 'game', wish: true, tab: 'wiki', text: 'A page for everything, with the idea behind the numbers.' },
  { no: '5.2.3', name: 'What just happened', is: 'game', wish: true, text: 'A line on every tab with what happened, why, and who caused it.' },
  { no: '5.2.4', name: 'Changelog', is: 'game', wish: true, text: 'A click on the version shows what is new.' },
  { no: '5.2.5', name: 'Sign for something new', is: 'idea', text: 'Shows that the game changed since your last visit.' },
  { no: '5.2.6', name: 'Help for new players', is: 'idea', text: 'Hints that open by themselves the first time.' },
  { no: '5.2.7', name: 'A road for the beginning', is: 'game', wish: true, text: 'Shows what to aim for next and brings in new parts one by one. It only suggests, and it ends after the beginning. From then on you are free. In the trading firm it leads from one person at a desk to a small team in the first office, and in the company to the first hall (2.1.5.4).' },

  { no: '5.3', name: 'Saves and where to play', is: 'game', wish: true, text: 'The game saves by itself, and old saves always load.' },
  { no: '5.3.1', name: 'Save window', is: 'game', wish: true, text: 'Download the game, copy it as text, or load another one.' },
  { no: '5.3.2', name: 'In the browser', is: 'game', wish: true, text: 'Always the newest version, behind a login so far.' },
  { no: '5.3.3', name: 'As a Windows app', is: 'game', wish: true, text: 'Runs at full speed in the background.' },
  { no: '5.3.4', name: 'Version and time of the update', is: 'game', wish: true, text: 'Below the title.' },
  { no: '5.3.5', name: 'App that updates itself', is: 'idea', text: 'Needs a public place for the installer.' },
  { no: '5.3.6', name: 'Saves that follow you', is: 'idea', text: 'The same game in the browser and in the app.' },
  { no: '5.3.7', name: 'Share it with friends', is: 'idea', text: 'One setting makes the link open for others.' },
  { no: '5.3.8', name: 'Achievements', is: 'idea', text: 'In the game, and later maybe on Steam.' },

  { no: '5.4', name: 'Tools behind the game', is: 'game', wish: true, text: 'Nothing here is part of normal play.' },
  { no: '5.4.1', name: 'Switches', is: 'game', wish: true, text: 'Every feature and every entry can be turned off without deleting it.', group: 'Whole features' },
  { no: '5.4.2', name: 'Balance tool', is: 'game', wish: true, text: 'Plays many games by itself and reports what is too strong or too weak.' },
  { no: '5.4.3', name: 'This map', is: 'game', wish: true, text: 'Everything in the game and every wish, with fixed numbers.' },
  { no: '5.4.4', name: 'Dev board', is: 'planned', wish: true, text: 'All switches in one place, with the last balance result of each feature and the numbers of this map.' },
  { no: '5.4.5', name: 'Dev mode', is: 'game', wish: true, text: 'Faster speeds, trade buttons and the switches, only for testing.' },
  { no: '5.4.10', name: 'Dev console', is: 'game', wish: true, text: 'Loads a ready-made firm and gives money, levels and skill points, in a test game that leaves the real one alone.' },
  { no: '5.4.6', name: 'Balance check of the whole game', is: 'planned', wish: true, text: 'Also with a rich firm that uses everything at once.' },
  { no: '5.4.7', name: 'Known weak spots of the balance', is: 'planned', wish: true, text: 'What the balance tool found and nobody has fixed yet.', entries: () => [
    { name: 'Average traders', text: 'Earn about 3% a year less with their own focus than on the whole market.' },
    { name: 'Rich firm of beginners', text: 'With $1,000,000 and six new traders it only matches an index fund, and officers cost it money.' },
    { name: 'AFK income of the firm', text: 'Only about a tenth of what playing brings.' },
    { name: 'One branch too strong', text: 'One branch of the analyst and one of the technology officer win every test.' },
  ] },
  { no: '5.4.8', name: 'Fast in very long games', is: 'planned', text: 'Speed, memory and the size of a save after months of play, also on weak computers.' },
  { no: '5.4.9', name: 'Firms to test with', is: 'game', wish: true, text: 'Ready-made trading firms after 5, 15, 50, 100 and 200 hours, and a check that plays them and tells what is strange.' },

  { no: '5.5', topic: 'stacking', is: 'game', wish: true },
]
