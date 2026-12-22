/**
 * How much food per person: rice, pasta, meat, brisket and pulled pork. One calculator, five foods.
 * Portions are per adult; children count as half (Omni Calculator, Smoked BBQ Source and the Almanac all use half).
 * Yields are from USDA's Food Buying Guide unless a kind says otherwise.
 *
 * measure: what `amount` in a role means. 'cups' = dry cups, 'dryOz' = dry ounces, 'cookedOz' = cooked ounces.
 * item: the ingredient's name when it is saved to an account; `short` is used when there is none.
 * kinds: cupsPerLb (dry cups in a pound), cookedCups (cooked cups from a pound), or yield (cooked lb per lb bought).
 */
const LB_KG = 0.45359237;

export const PORTION_FOODS = {
  rice: {
    noun: 'rice',
    measure: 'cups',
    unitLabel: 'cup dry',
    roles: [
      { id: 'side', label: 'Side dish', amount: 0.25 },
      { id: 'main', label: 'Main: bowls, curry, burritos', amount: 0.5 },
    ],
    kinds: [
      { id: 'long', label: 'Long-grain white, basmati, jasmine', short: 'Long-grain white', item: 'Long-grain white rice', cupsPerLb: 7 / 3, cookedCups: 7.5 },
      { id: 'medium', label: 'Short or medium-grain white', short: 'Short or medium white', item: 'Medium-grain white rice', cupsPerLb: 2.25, cookedCups: 6.75 },
      { id: 'parboiled', label: 'Parboiled (converted) white', short: 'Parboiled white', item: 'Parboiled rice', cupsPerLb: 2.5, cookedCups: 7 },
      { id: 'brown', label: 'Long-grain brown', short: 'Long-grain brown', item: 'Brown rice', cupsPerLb: 2.25, cookedCups: 6.5 },
      { id: 'instant', label: 'Instant white', short: 'Instant white', item: 'Instant rice', cupsPerLb: 4.5, cookedCups: 7 },
    ],
    pack: { label: 'Bag size', size: 5, name: 'bags' },
    price: '1.12',
    unit: 'person',
  },
  pasta: {
    noun: 'pasta',
    measure: 'dryOz',
    unitLabel: 'oz dry',
    roles: [
      { id: 'side', label: 'Side or first course', amount: 2 },
      { id: 'main', label: 'Main with a rich sauce', amount: 3 },
      { id: 'big', label: 'Big plate', amount: 4 },
    ],
    kinds: [
      { id: 'spaghetti', label: 'Spaghetti', short: 'Spaghetti', cookedCups: 5.25 },
      { id: 'penne', label: 'Penne', short: 'Penne', cookedCups: 7.75 },
      { id: 'rotini', label: 'Rotini, fusilli', short: 'Rotini', cookedCups: 8.5 },
      { id: 'shells', label: 'Large shells', short: 'Large shells', cookedCups: 7.625 },
      { id: 'egg', label: 'Egg noodles', short: 'Egg noodles', cookedCups: 10 },
    ],
    pack: { label: 'Box size', size: 1, name: 'boxes' },
    price: '1.40',
    unit: 'person',
  },
  meat: {
    noun: 'meat',
    measure: 'cookedOz',
    unitLabel: 'oz cooked',
    roles: [
      { id: 'light', label: 'Sandwiches, tacos, two meats', amount: 4 },
      { id: 'main', label: 'Main with sides', amount: 5.33 },
      { id: 'big', label: 'Big eaters, few sides', amount: 8 },
    ],
    kinds: [
      { id: 'ground', label: 'Ground beef, 80% lean', short: 'Ground beef, 80% lean', yield: 0.74, price: '6.76' },
      { id: 'breast', label: 'Chicken, boneless', short: 'Chicken, boneless', yield: 0.7, price: '4.02' },
      { id: 'thigh', label: 'Chicken thighs, bone in', short: 'Chicken thighs, bone in', yield: 0.43, price: '2' },
      { id: 'whole-chicken', label: 'Whole chicken', short: 'Whole chicken', yield: 0.44, price: '2.01' },
      { id: 'loin', label: 'Pork loin roast, boneless', short: 'Pork loin roast, boneless', yield: 0.58, price: '4' },
      { id: 'shoulder', label: 'Pork shoulder, boneless', short: 'Pork shoulder, boneless', yield: 0.6, price: '3.50' },
      { id: 'brisket', label: 'Beef brisket, whole', short: 'Beef brisket, whole', yield: 0.5, price: '6' },
      { id: 'turkey', label: 'Whole turkey', short: 'Whole turkey', yield: 0.53, price: '2' },
    ],
    unit: 'person',
  },
  brisket: {
    noun: 'brisket',
    measure: 'cookedOz',
    unitLabel: 'oz cooked',
    roles: [
      { id: 'light', label: 'With other meats', amount: 4 },
      { id: 'main', label: 'Main with sides', amount: 5.33 },
      { id: 'big', label: 'Brisket is the star', amount: 8 },
    ],
    kinds: [
      { id: 'packer', label: 'Whole packer, trimmed at home', short: 'Whole packer', item: 'Beef brisket, whole', yield: 0.5 },
      { id: 'lean', label: 'Whole, only lean slices served', short: 'Lean slices only', item: 'Beef brisket, whole', yield: 0.46 },
      { id: 'flat', label: 'Well-trimmed flat', short: 'Well-trimmed flat', item: 'Beef brisket flat', yield: 0.69 },
      { id: 'corned', label: 'Corned beef brisket', short: 'Corned beef', item: 'Corned beef brisket', yield: 0.7 },
    ],
    pack: { label: 'Weight of one brisket', size: 13, name: 'briskets' },
    price: '6',
    unit: 'person',
  },
  pork: {
    noun: 'pulled pork',
    rawNoun: 'pork',
    measure: 'cookedOz',
    unitLabel: 'oz cooked',
    roles: [
      { id: 'sandwich', label: 'Sandwiches', amount: 4, buns: true },
      { id: 'plate', label: 'On a plate with sides', amount: 5.33 },
      { id: 'big', label: 'Big eaters', amount: 8 },
    ],
    kinds: [
      { id: 'boneless', label: 'Boneless butt, long smoke', short: 'Boneless butt, long smoke', item: 'Pork butt, boneless', yield: 0.5 },
      { id: 'boneless-usda', label: 'Boneless butt, oven or slow cooker', short: 'Boneless butt, oven or slow cooker', item: 'Pork butt, boneless', yield: 0.6 },
      { id: 'bone-in', label: 'Bone-in butt', short: 'Bone-in butt', item: 'Pork butt, bone in', yield: 0.52 },
      { id: 'picnic', label: 'Bone-in picnic shoulder', short: 'Bone-in picnic', item: 'Pork picnic shoulder, bone in', yield: 0.43 },
    ],
    pack: { label: 'Weight of one shoulder', size: 8, name: 'shoulders' },
    price: '3.50',
    unit: 'person',
  },
};

export const portionKind = (food, id) => PORTION_FOODS[food].kinds.find((kind) => kind.id === id) ?? PORTION_FOODS[food].kinds[0];
export const portionRole = (food, id) => PORTION_FOODS[food].roles.find((role) => role.id === id) ?? PORTION_FOODS[food].roles[0];

/**
 * amount: per adult, in the food's own measure. extra: % on top for second helpings.
 * Returns pounds to buy and what that makes; null when a number is missing.
 */
export function portionPlan({ food, kindId, amount, adults, children = 0, extra = 0, packSize = null }) {
  const eaters = (adults ?? 0) + (children ?? 0) / 2;
  if (!(amount > 0) || !(eaters > 0)) return null;
  const { measure } = PORTION_FOODS[food];
  const kind = portionKind(food, kindId);
  const total = amount * eaters * (1 + (extra ?? 0) / 100);
  const pounds = measure === 'cups' ? total / kind.cupsPerLb : measure === 'dryOz' ? total / 16 : total / 16 / kind.yield;
  return {
    eaters,
    pounds,
    kilos: pounds * LB_KG,
    dryCups: measure === 'cups' ? total : null,
    cookedCups: kind.cookedCups ? pounds * kind.cookedCups : null,
    cookedPounds: measure === 'cookedOz' ? total / 16 : null,
    packs: packSize > 0 ? Math.ceil(pounds / packSize - 1e-9) : null,
  };
}

/** Pounds as a shopper reads them: rounded up to the next quarter below 10 lb, the next half above. */
export function buyPounds(pounds) {
  const step = pounds < 10 ? 0.25 : 0.5;
  return Math.ceil(pounds / step - 1e-6) * step;
}

const trim = (value, digits) => Number(value.toFixed(digits)).toLocaleString('en-US');
export const poundsText = (pounds) => `${trim(buyPounds(pounds), 2)} lb`;
export const kilosText = (pounds) => `${trim(Math.ceil(pounds * LB_KG * 10 - 1e-6) / 10, 1)} kg`;
/** Cups up to 15, then quarts as well, because nobody measures 60 cups. */
export function cupsText(cups) {
  const rounded = cups < 10 ? Math.round(cups * 4) / 4 : cups < 20 ? Math.round(cups * 2) / 2 : Math.round(cups);
  return `${trim(rounded, 2)} ${rounded === 1 ? 'cup' : 'cups'}${rounded >= 16 ? ` (${trim(rounded / 4, 1)} qt)` : ''}`;
}

export const GUEST_COUNTS = [10, 20, 25, 30, 50, 75, 100];

/** Rows for the 10–100 guest table: [guests, value per role…]. cell(plan) → text. */
export function guestRows(food, kindId, cell, counts = GUEST_COUNTS) {
  return counts.map((guests) => [String(guests), ...PORTION_FOODS[food].roles.map((role) => cell(portionPlan({ food, kindId, amount: role.amount, adults: guests }), role))]);
}
