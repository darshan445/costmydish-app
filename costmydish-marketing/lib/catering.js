import { roundPriceUp } from './food-cost.js';

/**
 * Catering maths: how much food for a guest list, what it costs, and the price per person.
 * Portions are per adult, as served. They come from the pages in PORTION_SOURCES and can be edited in the tool.
 */

export const PORTION_SOURCES = [
  { href: 'https://nicoletcollege.pressbooks.pub/catering/chapter/how-much-food-to-prepare-2/', label: 'Nicolet College catering textbook (buffet, plated, appetizers, drinks)' },
  { href: 'https://www.dummies.com/article/how-much-to-cook-when-you-cook-for-a-crowd-191184', label: 'Dummies (appetizers before a meal)' },
  { href: 'https://www.smokedbbqsource.com/how-much-meat-per-person/', label: 'Smoked BBQ Source (BBQ meat)' },
  { href: 'https://www.almanac.com/summertime-meals-feed-crowd', label: 'The Old Farmer’s Almanac (BBQ sides)' },
  { href: 'https://www.almanac.com/party-planner-cooking-crowd', label: 'Almanac party planner (rolls, beans, cheese)' },
  { href: 'https://www.omnicalculator.com/food/taco-bar', label: 'Omni Calculator (taco meat, shells, lettuce, children as half an adult)' },
];

/**
 * kind: weight (oz → lb, g → kg), volume (cups → quarts, ml → litres) or count.
 * usd: example US price per lb, per quart or per piece; only a starting point for the visitor's own price.
 */
const ITEMS = {
  protein: { name: 'Meat, fish or other protein (cooked)', kind: 'weight', us: 7, metric: 200, usd: 6.5 },
  starch: { name: 'Rice, pasta or potatoes', kind: 'volume', us: 0.5, metric: 120, usd: 1.5 },
  vegetables: { name: 'Vegetables', kind: 'volume', us: 0.5, metric: 120, usd: 3 },
  salads: { name: 'Salads', kind: 'volume', us: 1, metric: 240, usd: 1.6 },
  rolls: { name: 'Bread rolls', kind: 'count', us: 1.5, metric: 1.5, usd: 0.35 },
  smallDesserts: { name: 'Small desserts', kind: 'count', us: 2, metric: 2, usd: 0.75 },
  platedSalad: { name: 'Side salads', kind: 'count', us: 1, metric: 1, usd: 0.9 },
  dessert: { name: 'Desserts', kind: 'count', us: 1, metric: 1, usd: 1.5 },
  bbqMeat: { name: 'BBQ meat (cooked)', kind: 'weight', us: 5.3, metric: 150, usd: 9 },
  bbqSides: { name: 'Slaw, potato salad and beans', kind: 'volume', us: 0.75, metric: 180, usd: 3.5 },
  buns: { name: 'Buns or rolls', kind: 'count', us: 2, metric: 2, usd: 0.35 },
  tacoMeat: { name: 'Taco meat', kind: 'weight', us: 6.5, metric: 185, usd: 6 },
  tacoShells: { name: 'Taco shells', kind: 'count', us: 2, metric: 2, usd: 0.2 },
  tortillas: { name: 'Soft tortillas', kind: 'count', us: 1, metric: 1, usd: 0.15 },
  lettuce: { name: 'Shredded lettuce', kind: 'weight', us: 1.3, metric: 37, usd: 2.5 },
  cheese: { name: 'Grated cheese', kind: 'weight', us: 2, metric: 55, usd: 5.5 },
  beans: { name: 'Beans', kind: 'volume', us: 0.5, metric: 120, usd: 2 },
  startersPieces: { name: 'Appetizer pieces before the meal', kind: 'count', us: 6, metric: 6, usd: 0.6 },
  appetizers: { name: 'Appetizer pieces', kind: 'count', us: 12, metric: 12, usd: 0.6 },
  drinks: { name: 'Soft drinks', kind: 'count', us: 2, metric: 2, usd: 0.5 },
};

export const MEAL_STYLES = {
  buffet: { label: 'Buffet', items: ['protein', 'starch', 'vegetables', 'salads', 'rolls', 'smallDesserts', 'drinks'] },
  plated: { label: 'Plated', items: ['protein', 'starch', 'vegetables', 'platedSalad', 'dessert', 'drinks'] },
  bbq: { label: 'BBQ', items: ['bbqMeat', 'bbqSides', 'buns', 'drinks'] },
  taco: { label: 'Taco bar', items: ['tacoMeat', 'tacoShells', 'tortillas', 'lettuce', 'cheese', 'beans', 'drinks'] },
  appetizers: { label: 'Appetizers only', items: ['appetizers', 'drinks'] },
};

const LB_PER_KG = 2.20462;
const QUART_PER_LITRE = 1.05669;

const UNITS = {
  weight: { us: { per: 'oz', total: 'lb', divide: 16 }, metric: { per: 'g', total: 'kg', divide: 1000 } },
  volume: { us: { per: 'cup', total: 'quarts', divide: 4 }, metric: { per: 'ml', total: 'liters', divide: 1000 } },
  count: { us: { per: 'each', total: 'pieces', divide: 1 }, metric: { per: 'each', total: 'pieces', divide: 1 } },
};

/** The items of a meal style with default portion, units and an example US price in the chosen system. */
export function styleItems(style, imperial = true, { starters = false } = {}) {
  const ids = MEAL_STYLES[style]?.items ?? [];
  const system = imperial ? 'us' : 'metric';
  return (starters && style !== 'appetizers' ? ['startersPieces', ...ids] : ids).map((id) => {
    const item = ITEMS[id];
    const units = UNITS[item.kind][system];
    const perMetric = item.kind === 'weight' ? LB_PER_KG : item.kind === 'volume' ? QUART_PER_LITRE : 1;
    return {
      id,
      name: item.name,
      kind: item.kind,
      perAdult: item[system],
      perUnit: units.per,
      totalUnit: units.total,
      divide: units.divide,
      usd: imperial ? item.usd : item.usd * perMetric,
    };
  });
}

/** Children count as a share of an adult (50% by default). */
export function adultPortions({ adults, children = 0, childPercent = 50 }) {
  return Math.max(0, adults) + Math.max(0, children) * (Math.max(0, childPercent) / 100);
}

/**
 * Totals per item: portion × adult portions × (1 + extra %), and cost at `price` per total unit.
 * Counts round up to whole pieces. Items with a 0 portion are left out of the total.
 */
export function planFood({ items, adults, children = 0, childPercent = 50, extraPercent = 10 }) {
  const portions = adultPortions({ adults, children, childPercent });
  const factor = portions * (1 + Math.max(0, extraPercent) / 100);
  const lines = items.map((item) => {
    const raw = (item.perAdult * factor) / item.divide;
    const total = item.kind === 'count' ? Math.max(0, Math.ceil(raw - 1e-9)) : raw;
    return { ...item, total, cost: total * (item.price ?? 0) };
  });
  return { portions, lines, foodCost: lines.reduce((sum, line) => sum + line.cost, 0) };
}

/** "24.1 lb", "1,200 pieces" */
export function formatTotal({ total, totalUnit, kind }) {
  return kind === 'count' ? `${total.toLocaleString('en-US')} ${totalUnit}` : `${total.toFixed(1)} ${totalUnit}`;
}

/**
 * Price per person = food and disposables per guest ÷ target food cost % + staff, delivery and rentals per guest.
 * Rounded up to the cent. Null when there are no guests or no target.
 */
export function cateringPrice({ guests, foodCostPerGuest, targetPercent, labour = 0, extras = 0 }) {
  if (!(guests > 0) || !(targetPercent > 0)) return { foodPrice: null, extrasPerGuest: null, perPerson: null, quote: null };
  const foodPrice = foodCostPerGuest / (targetPercent / 100);
  const extrasPerGuest = (labour + extras) / guests;
  const perPerson = roundPriceUp(foodPrice + extrasPerGuest);
  return { foodPrice, extrasPerGuest, perPerson, quote: perPerson == null ? null : perPerson * guests };
}
