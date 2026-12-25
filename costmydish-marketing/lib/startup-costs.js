/**
 * Start-up cost lists for the three "how to start" guides, in US dollars.
 * low/high: the range on the page in `source`. No range = we found no figure to cite, so the amount is only our example.
 * start: the example amount filled in. Everything can be typed over.
 */
const HOME = { href: 'https://startcosts.com/guides/bakery-startup-costs', label: 'StartCosts: home bakery' };
const ZEN_CATER = { href: 'https://www.zenbusiness.com/start-a-business/food-service/event-catering/', label: 'ZenBusiness: event catering' };
const ZEN_TRUCK = { href: 'https://www.zenbusiness.com/start-a-business/food-service/food-truck/', label: 'ZenBusiness: food truck' };
const SQUARE = { href: 'https://squareup.com/us/en/the-bottom-line/operating-your-business/food-truck-cost', label: 'Square: food truck cost' };
const insureon = (slug, label) => ({ href: `https://www.insureon.com/food-business-insurance/${slug}/cost`, label: `Insureon: ${label}` });

export const STARTUPS = {
  'home-bakery': {
    title: 'Home bakery start-up cost calculator',
    once: [
      { id: 'oven', name: 'Bigger or second oven', low: 2000, high: 5000, start: 0, note: '0 if your own oven is enough', source: HOME },
      { id: 'mixer', name: 'Stand mixer', low: 500, high: 800, start: 500, note: '0 if you own one', source: HOME },
      { id: 'pans', name: 'Pans, racks, scale and tools', low: 500, high: 1500, start: 500, source: HOME },
      { id: 'food', name: 'First ingredients', low: 500, high: 1000, start: 500, source: HOME },
      { id: 'packaging', name: 'Boxes, bags and labels', low: 300, high: 800, start: 300, source: HOME },
      { id: 'site', name: 'Website, photos and marketing', low: 500, high: 2000, start: 500, source: HOME },
      { id: 'licence', name: 'Registration, permit and food safety course', start: 100, note: 'Set by your state and county' },
    ],
    monthly: [
      { id: 'insurance', name: 'General liability insurance', start: 39, note: '$39 is the median Insureon reports for bakeries', source: insureon('bakeries', 'bakeries') },
      { id: 'running', name: 'Extra power, phone and software', start: 60, note: 'Our example' },
    ],
    sale: { unit: 'dozen', units: 'dozens', price: 25, cost: 19.5, perMonth: 60, costHint: 'Ingredients, box and your pay' },
  },
  catering: {
    title: 'Catering startup costs calculator',
    once: [
      { id: 'kitchen', name: 'Licensed kitchen: deposit and first month', low: 1500, high: 6000, start: 1500, source: ZEN_CATER },
      { id: 'company', name: 'Registering the business', low: 100, high: 800, start: 200, source: ZEN_CATER },
      { id: 'permits', name: 'Health permits and food safety course', low: 300, high: 1500, start: 500, source: ZEN_CATER },
      { id: 'cookware', name: 'Cookware and prep tools', low: 3000, high: 15000, start: 3000, source: ZEN_CATER },
      { id: 'serving', name: 'Insulated carriers and chafing dishes', low: 2000, high: 8000, start: 2000, source: ZEN_CATER },
      { id: 'van', name: 'Used refrigerated van', low: 15000, high: 45000, start: 0, note: '0 if you rent one per event', source: ZEN_CATER },
      { id: 'food', name: 'First food order', low: 1500, high: 4000, start: 1500, source: ZEN_CATER },
      { id: 'site', name: 'Website, photos and tastings', low: 500, high: 3000, start: 500, source: ZEN_CATER },
    ],
    monthly: [
      { id: 'liability', name: 'General liability insurance', start: 45, note: '$45 is the median Insureon reports for caterers', source: insureon('caterers', 'caterers') },
      { id: 'auto', name: 'Commercial auto insurance', start: 204, note: '$204 median, same source', source: insureon('caterers', 'caterers') },
      { id: 'hire', name: 'Kitchen hire after the first month', start: 800, note: 'Our example: ask local kitchens' },
      { id: 'running', name: 'Phone, software and marketing', start: 100, note: 'Our example' },
    ],
    sale: { unit: 'event', units: 'events', price: 1530, cost: 750, perMonth: 3, costHint: 'Food, disposables, staff and delivery' },
  },
  'food-truck': {
    title: 'Food truck startup costs calculator',
    once: [
      { id: 'truck', name: 'Truck', low: 40000, high: 150000, start: 60000, note: 'Used trucks: $40,000–80,000', source: SQUARE },
      { id: 'equipment', name: 'Extra kitchen equipment', low: 10000, high: 50000, start: 0, note: '0 if the truck comes fitted out', source: ZEN_TRUCK },
      { id: 'permits', name: 'Permits and licenses', low: 1864, high: 28276, start: 3000, note: 'The widest range of all: call your county first', source: SQUARE },
      { id: 'wrap', name: 'Paint or wrap', low: 2500, high: 8000, start: 2500, source: ZEN_TRUCK },
      { id: 'pos', name: 'Card reader and register', low: 500, high: 2500, start: 500, source: ZEN_TRUCK },
      { id: 'food', name: 'First food order', low: 1000, high: 3000, start: 2000, source: ZEN_TRUCK },
      { id: 'serveware', name: 'Trays, cups and napkins', start: 300, note: '$300 in Square’s list', source: SQUARE },
      { id: 'company', name: 'Registering the business', low: 100, high: 500, start: 200, source: ZEN_TRUCK },
    ],
    monthly: [
      { id: 'liability', name: 'General liability insurance', start: 37, note: '$37 is the median Insureon reports for food trucks', source: insureon('food-trucks', 'food trucks') },
      { id: 'auto', name: 'Commercial auto insurance', start: 209, note: '$209 median, same source', source: insureon('food-trucks', 'food trucks') },
      { id: 'fuel', name: 'Fuel and repairs', low: 500, high: 1000, start: 500, source: SQUARE },
      { id: 'base', name: 'Commissary kitchen and parking', start: 600, note: 'Our example: prices are local' },
      { id: 'help', name: 'Hired help', start: 2400, note: 'Our example: 120 hours at $20' },
    ],
    sale: { unit: 'plate', units: 'plates', price: 12, cost: 3.5, perMonth: 1000, costHint: 'Food and packaging for one plate' },
  },
};

const sum = (values) => values.reduce((total, value) => total + (value ?? 0), 0);

/**
 * once, monthly: amounts. keepMonths: months of running costs to have in the bank.
 * breakEven: sales a month that cover the monthly costs. payback: months until the money put in is earned back.
 */
export function startupPlan({ once, monthly, keepMonths = 3, price, cost, perMonth }) {
  const setup = sum(once);
  const running = sum(monthly);
  const left = price == null || cost == null ? null : price - cost;
  const monthlyProfit = left == null || perMonth == null ? null : left * perMonth - running;
  return {
    setup,
    running,
    reserve: running * keepMonths,
    total: setup + running * keepMonths,
    left,
    breakEven: left > 0 ? Math.ceil(running / left - 1e-9) : null,
    monthlyProfit,
    payback: monthlyProfit > 0 ? Math.ceil(setup / monthlyProfit - 1e-9) : null,
  };
}

/** Every page the figures of one list come from, once each. */
export function startupSources(kind) {
  const rows = [...STARTUPS[kind].once, ...STARTUPS[kind].monthly];
  return [...new Map(rows.filter((row) => row.source).map((row) => [row.source.href, row.source])).values()];
}

/** The range line under a cost, or its note. */
export function rangeText(row) {
  const usd = (value) => `$${value.toLocaleString('en-US')}`;
  return [row.low != null ? `Usual range ${usd(row.low)}–${usd(row.high)}` : null, row.note].filter(Boolean).join('. ');
}
