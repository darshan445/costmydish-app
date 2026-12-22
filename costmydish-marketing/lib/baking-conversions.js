/**
 * Grams in one US cup (240 ml), measured the way recipes mean it: flour and powders spooned into the cup
 * and levelled, brown sugar packed. Figures follow common baking weight charts; liquids use density.
 * exactGrams: the unrounded weight where rounding shows (butter: ½ cup is one 113 g stick, not 114 g).
 * Everything on /cups-to-grams pages is computed from these numbers.
 */
export const INGREDIENTS = [
  { slug: 'all-purpose-flour', name: 'all-purpose flour', gramsPerCup: 120, group: 'Flour', note: 'spooned and levelled; scooped straight from the bag it can be 140 g or more' },
  { slug: 'bread-flour', name: 'bread flour', gramsPerCup: 120, group: 'Flour', note: 'spooned and levelled' },
  { slug: 'cake-flour', name: 'cake flour', gramsPerCup: 120, group: 'Flour', note: 'spooned and levelled' },
  { slug: 'whole-wheat-flour', name: 'whole wheat flour', gramsPerCup: 113, group: 'Flour', note: 'spooned and levelled' },
  { slug: 'almond-flour', name: 'almond flour', gramsPerCup: 96, group: 'Flour', note: 'spooned and levelled' },
  { slug: 'granulated-sugar', name: 'granulated sugar', gramsPerCup: 200, group: 'Sugar', note: 'white sugar, levelled' },
  { slug: 'brown-sugar', name: 'brown sugar', gramsPerCup: 213, group: 'Sugar', note: 'firmly packed' },
  { slug: 'powdered-sugar', name: 'powdered sugar', gramsPerCup: 113, group: 'Sugar', note: 'icing or confectioners’ sugar, unsifted, spooned and levelled' },
  { slug: 'butter', name: 'butter', gramsPerCup: 227, exactGrams: 226.8, group: 'Fats and dairy', note: '2 US sticks' },
  { slug: 'vegetable-oil', name: 'vegetable oil', gramsPerCup: 218, group: 'Fats and dairy', note: 'also canola and sunflower oil' },
  { slug: 'milk', name: 'milk', gramsPerCup: 245, group: 'Fats and dairy', note: 'whole milk' },
  { slug: 'heavy-cream', name: 'heavy cream', gramsPerCup: 238, group: 'Fats and dairy', note: 'whipping cream' },
  { slug: 'sour-cream', name: 'sour cream', gramsPerCup: 230, group: 'Fats and dairy', note: '' },
  { slug: 'water', name: 'water', gramsPerCup: 240, group: 'Liquids', note: '1 ml of water weighs 1 g' },
  { slug: 'honey', name: 'honey', gramsPerCup: 340, group: 'Liquids', note: '' },
  { slug: 'maple-syrup', name: 'maple syrup', gramsPerCup: 315, group: 'Liquids', note: '' },
  { slug: 'cocoa-powder', name: 'cocoa powder', gramsPerCup: 85, group: 'Other', note: 'unsweetened, spooned and levelled' },
  { slug: 'chocolate-chips', name: 'chocolate chips', gramsPerCup: 170, group: 'Other', note: 'semi-sweet' },
  { slug: 'rolled-oats', name: 'rolled oats', gramsPerCup: 90, group: 'Other', note: 'old-fashioned oats' },
  { slug: 'rice', name: 'rice', gramsPerCup: 185, group: 'Other', note: 'uncooked long-grain white rice' },
  { slug: 'peanut-butter', name: 'peanut butter', gramsPerCup: 258, group: 'Other', note: 'smooth' },
];

/** More rows for the full chart, without a page of their own. Weights from King Arthur Baking's ingredient weight chart. */
export const CHART_ONLY = [
  { slug: 'cornstarch', name: 'cornstarch', gramsPerCup: 112, group: 'Flour' },
  { slug: 'coconut-oil', name: 'coconut oil', gramsPerCup: 226, group: 'Fats and dairy' },
  { slug: 'buttermilk', name: 'buttermilk', gramsPerCup: 227, group: 'Fats and dairy' },
  { slug: 'yogurt', name: 'yogurt', gramsPerCup: 227, group: 'Fats and dairy' },
  { slug: 'cream-cheese', name: 'cream cheese', gramsPerCup: 227, group: 'Fats and dairy' },
  { slug: 'walnuts', name: 'chopped walnuts', gramsPerCup: 113, group: 'Other' },
  { slug: 'raisins', name: 'raisins', gramsPerCup: 149, group: 'Other' },
  { slug: 'shredded-coconut', name: 'sweetened shredded coconut', gramsPerCup: 85, group: 'Other' },
];
export const CHART_SOURCE = { href: 'https://www.kingarthurbaking.com/learn/ingredient-weight-chart', label: 'King Arthur Baking: ingredient weight chart' };

/** Columns of the full chart on /cups-to-grams. */
export const CHART_AMOUNTS = [['¼ cup', 0.25], ['⅓ cup', 1 / 3], ['½ cup', 0.5], ['¾ cup', 0.75], ['1 cup', 1]];

export const CUP_ML = 240;
export const TBSP_PER_CUP = 16;

/** Common cup amounts for conversion tables. */
export const CUP_AMOUNTS = [
  ['⅛ cup', 0.125],
  ['¼ cup', 0.25],
  ['⅓ cup', 1 / 3],
  ['½ cup', 0.5],
  ['⅔ cup', 2 / 3],
  ['¾ cup', 0.75],
  ['1 cup', 1],
  ['1½ cups', 1.5],
  ['2 cups', 2],
  ['3 cups', 3],
  ['4 cups', 4],
];

export function getIngredient(slug) {
  return INGREDIENTS.find((item) => item.slug === slug) ?? null;
}

/** Grams for an amount of cups, rounded to the nearest gram (0.5 g under 10 g). */
export function cupsToGrams(cups, item) {
  const grams = cups * (item.exactGrams ?? item.gramsPerCup);
  return grams < 10 ? Math.round(grams * 2) / 2 : Math.round(grams);
}

/** "1 1/2", "1/3", "0.75", "2" → number of cups, or null. */
export function parseCups(text) {
  const t = String(text ?? '').trim();
  if (t === '') return null;
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[3]) === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = t.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2]);
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
