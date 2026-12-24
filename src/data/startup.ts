import type { GoodId, HelperType, StartupCustomer, StartupPlace, StartupTool } from '../types/game'
import { goalPrice } from './money'

/**
 * How the player's company begins: at home in a garage, then in a rented workshop, until it
 * can pay for a first hall. All money here is per minute or for one thing, never per year.
 */

/** In order. After the last one comes a hall, which is the factory. Never rename a shipped id. */
export const STARTUP_PLACES: readonly [StartupPlace, ...StartupPlace[]] = [
  {
    id: 'garage',
    name: 'Garage at home',
    description: 'A workbench between the bikes and the paint cans. It costs nothing, and the whole street sees what you make.',
    cost: 0,
    rentPerMinute: 0,
    output: 1,
    customersPerMinute: 3_000,
    word: 0.05,
    hands: [0, goalPrice('first', 'medium')],
  },
  {
    id: 'workshop',
    name: 'Rented workshop',
    description: 'Room for real machines and a small team, with a sign on the street. Now the rent has to be earned.',
    cost: goalPrice('small', 'medium', 0.4),
    rentPerMinute: 900,
    output: 4,
    customersPerMinute: 45_000,
    word: 0.03,
    hands: [0, goalPrice('first', 'medium'), goalPrice('small', 'medium', 0.5), goalPrice('small', 'medium'), goalPrice('small', 'medium', 1.8)],
  },
]

/**
 * What the player can buy, each once. `speed` makes everyone faster, `care` adds to how
 * good the work gets, and `customers` brings more people to the door. One can be deleted at any time.
 */
export const STARTUP_TOOLS: readonly StartupTool[] = [
  { id: 'hand-tools', placeId: 'garage', name: 'Good hand tools', description: 'No more borrowing from the neighbors.', cost: goalPrice('first', 'medium', 0.5), speed: 1.35 },
  { id: 'flyers', placeId: 'garage', name: 'Flyers and a sign', description: 'Now the next street knows about you too.', cost: goalPrice('first', 'medium', 0.6), customers: 1.4 },
  { id: 'light', placeId: 'garage', name: 'Bright lamps and a clean bench', description: 'Whoever sees what they do makes fewer mistakes.', cost: goalPrice('first', 'medium', 0.75), care: 8 },
  { id: 'old-machine', placeId: 'garage', name: 'Second-hand machine', description: 'Loud and older than you, but it does the hard part.', cost: goalPrice('first', 'medium', 1.2), speed: 1.6 },
  { id: 'website', placeId: 'garage', name: 'Small website', description: 'Pictures of your best pieces, and people can order at night.', cost: goalPrice('first', 'medium', 1.6), customers: 1.6 },
  { id: 'real-machine', placeId: 'workshop', name: 'First new machine', description: 'Bought new, with a manual and a warranty.', cost: goalPrice('small', 'medium', 0.75), speed: 2 },
  { id: 'van', placeId: 'workshop', name: 'Delivery van', description: 'Customers no longer have to come to you.', cost: goalPrice('small', 'medium', 1), customers: 1.8 },
  { id: 'testing', placeId: 'workshop', name: 'Testing corner', description: 'Everything is checked before it leaves the house.', cost: goalPrice('small', 'medium', 1), care: 16 },
  { id: 'storage', placeId: 'workshop', name: 'Shelves and a small store', description: 'Material is there when it is needed, so nobody waits.', cost: goalPrice('small', 'medium', 1.2), speed: 1.7 },
  { id: 'showroom', placeId: 'workshop', name: 'Showroom', description: 'People touch things before they buy them, and tell others.', cost: goalPrice('small', 'medium', 1.6), customers: 2 },
  { id: 'second-machine', placeId: 'workshop', name: 'Second machine', description: 'Two orders at once, and nobody stands in line.', cost: goalPrice('small', 'medium', 2.4), speed: 2 },
]

/** Whom the player works for. The next orders come from them. One can be deleted at any time. */
export const STARTUP_CUSTOMERS: readonly [StartupCustomer, ...StartupCustomer[]] = [
  {
    id: 'neighbors',
    name: 'People from around here',
    description: 'Easy to please, and they pay a fair price. A good start for anyone.',
    price: 1,
    customers: 1,
    standard: 6,
    word: 1,
    from: ['Mrs. Weber', 'the Novak family', 'Mr. Okoro', 'a friend of a friend', 'the couple next door', 'Grandma Ruth', 'the new neighbors', 'Mr. Lindgren'],
  },
  {
    id: 'shops',
    name: 'Shops and clubs',
    description: 'They order a lot, but want it cheaper, and they look closer. Good when you have too few customers.',
    price: 0.8,
    customers: 2,
    standard: 18,
    word: 0.8,
    from: ['the corner shop', 'the football club', 'Harbor Market', 'the school', 'the fire station', 'Miller & Sons', 'the theater', 'the shop on Main Street'],
  },
  {
    id: 'collectors',
    name: 'Picky buyers',
    description: 'They pay far more for something special, and send back what is not. There are few of them, so it takes skilled hands.',
    price: 1.6,
    customers: 0.45,
    standard: 44,
    word: 1.4,
    from: ['a collector', 'Dr. Laurent', 'an architect', 'the owner of the big villa', 'a famous blogger', 'Lady Ashworth', 'a very quiet customer', 'a designer'],
  },
]

/**
 * Kinds of people who can help. Who they are is made up anew in every game (`helpers.ts`), and
 * these are only what they have in common. Nobody gets a wage: everyone keeps a share of what
 * their orders bring, so a new company never owes anybody anything. One can be deleted at any time.
 */
export const HELPER_TYPES: readonly [HelperType, ...HelperType[]] = [
  { id: 'friend', story: 'Your oldest friend. Quick hands, always in a hurry, and always there.', skill: [7, 17], speed: 1.25, care: -4, share: 0.3 },
  { id: 'retired', story: 'Retired after forty years in a trade like this one. Slow, but nothing leaves the bench that is not right.', skill: [18, 28], speed: 0.85, care: 8, share: 0.35 },
  { id: 'cousin', story: 'Your cousin, fresh from school. Cheap, curious, and learns faster than anyone.', skill: [2, 10], speed: 1, care: 0, share: 0.22, learning: 1.6 },
  { id: 'veteran', story: 'Used to work in a large factory and wants to know the customers again.', skill: [22, 34], speed: 1.1, care: 0, share: 0.38 },
  { id: 'fixer', story: 'Repairs everything, and talks to everybody while doing it.', skill: [14, 26], speed: 0.95, care: 4, share: 0.3 },
  { id: 'student', story: 'Studies in the evening and works like a machine during the day.', skill: [10, 22], speed: 1.35, care: -2, share: 0.34, learning: 1.2 },
  { id: 'perfectionist', story: 'Shy, exact, and a little in love with old machines.', skill: [26, 40], speed: 0.9, care: 6, share: 0.4 },
  { id: 'neighbor', story: 'Lives next door, heard the noise, and simply stayed.', skill: [4, 24], speed: 1.05, care: 1, share: 0.28 },
]

/** What a small beginning looks like for each product: what leaves the garage. */
export const SMALL_BEGINNINGS: Readonly<Partial<Record<GoodId, { start: string; items: readonly string[] }>>> = {
  clothing: { start: 'You sew and alter clothes on an old sewing machine.', items: ['altered suits', 'printed shirts', 'a set of jerseys', 'costumes'] },
  food: { start: 'You cook sauces, jams and lemonade in your own kitchen.', items: ['jars of jam', 'crates of lemonade', 'hot sauce', 'party cakes'] },
  'car-parts': { start: 'You make spare parts for old cars that nobody sells any more.', items: ['a new exhaust', 'brackets', 'gears for an old gearbox', 'polished rims'] },
  paper: { start: 'You cut and print boxes for small shops.', items: ['gift boxes', 'printed bags', 'cake boxes', 'boxes for shipping'] },
  chips: { start: 'You program small ready-made chips and solder them onto boards. Making your own comes much later.', items: ['heating controls', 'model train controls', 'alarm units', 'sensor kits'] },
  electronics: { start: 'You repair radios, and build speakers and lamps.', items: ['repaired radios', 'speakers', 'lamps', 'a guitar amplifier'] },
  concrete: { start: 'You cast garden slabs and flower pots with a small mixer.', items: ['garden slabs', 'flower pots', 'steps', 'a garden bench'] },
  'wood-parts': { start: 'You build sheds and carports from wood.', items: ['a garden shed', 'a carport', 'roof beams', 'a tree house'] },
  beams: { start: 'You weld gates and railings.', items: ['a garden gate', 'railings', 'a balcony', 'a steel staircase'] },
  windows: { start: 'You repair windows and cut glass to size.', items: ['new panes', 'a shower wall', 'mirrors', 'a skylight'] },
  boards: { start: 'You etch circuit boards for people who build things themselves.', items: ['robot boards', 'synthesizer boards', 'keyboard boards', 'drone boards'] },
  screens: { start: 'You replace broken screens of phones and laptops.', items: ['phone screens', 'a laptop screen', 'tablet screens', 'a restored monitor'] },
  graphics: { start: 'You repair graphics cards and make them quieter.', items: ['repaired cards', 'silent coolers', 'water blocks', 'overhauled cards'] },
  memory: { start: 'You rescue lost data and upgrade the memory of old computers.', items: ['rescued photos', 'memory upgrades', 'storage boxes', 'a backup system'] },
  'office-pcs': { start: 'You make old office computers as good as new.', items: ['refurbished computers', 'a quiet office computer', 'a repaired printer', 'a computer for bookkeeping'] },
  'gaming-pcs': { start: 'You build gaming computers to order, with far too many lights.', items: ['a gaming computer', 'a streaming computer', 'a tournament set', 'a glass case build'] },
  laptops: { start: 'You repair laptops and give them a second life.', items: ['repaired laptops', 'new batteries', 'refurbished laptops', 'a rugged laptop'] },
  workstations: { start: 'You build computers for people who cut films and draw houses.', items: ['a film cutting computer', 'a render computer', 'a music computer', 'a drawing computer'] },
  servers: { start: 'You build small servers for homes and offices.', items: ['a home server', 'an office server', 'a game server', 'a storage rack'] },
  medicine: { start: 'You mix herbal teas and ointments that need no approval. Real medicine comes later.', items: ['herbal teas', 'ointments', 'bath salts', 'throat drops'] },
  cars: { start: 'You repair and rebuild old cars, one at a time. Building your own comes much later.', items: ['a repaired van', 'a restored classic', 'a camper van', 'new brakes'] },
}
/** For a product without an entry of its own. */
export const USUAL_BEGINNING = { start: 'You make the first pieces by hand.', items: ['small orders'] } as const
