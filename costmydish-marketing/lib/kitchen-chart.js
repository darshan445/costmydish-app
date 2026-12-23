/** Data and maths of the kitchen conversion chart, on screen and in the one-page print version. */
import { getIngredient } from './baking-conversions.js';
import { esc, printDocument } from './print-doc.js';

const fromCup = (slug, name) => {
  const item = getIngredient(slug);
  return { id: slug, name, gramsPerTbsp: (item.exactGrams ?? item.gramsPerCup) / 16 };
};

/** Weight of one level tablespoon (3 teaspoons). Salt, baking powder, baking soda and yeast are from King Arthur Baking's chart. */
export const SPOON_ITEMS = [
  fromCup('all-purpose-flour', 'Flour'),
  fromCup('granulated-sugar', 'Sugar'),
  fromCup('brown-sugar', 'Brown sugar, packed'),
  fromCup('powdered-sugar', 'Powdered sugar'),
  fromCup('butter', 'Butter'),
  fromCup('vegetable-oil', 'Oil'),
  fromCup('honey', 'Honey'),
  fromCup('milk', 'Milk'),
  fromCup('water', 'Water'),
  fromCup('cocoa-powder', 'Cocoa powder'),
  { id: 'salt', name: 'Table salt', gramsPerTbsp: 18 },
  { id: 'baking-powder', name: 'Baking powder', gramsPerTbsp: 12 },
  { id: 'baking-soda', name: 'Baking soda', gramsPerTbsp: 18 },
  { id: 'yeast', name: 'Instant yeast', gramsPerTbsp: 9 },
];

/** ml of each measure. The US cup is taken as 240 ml, so a tablespoon is 15 ml and a teaspoon 5 ml. */
export const VOLUMES = [['tsp', 'Teaspoons', 5], ['tbsp', 'Tablespoons', 15], ['fl_oz', 'Fluid ounces', 30], ['cup', 'Cups', 240], ['pint', 'Pints', 480], ['quart', 'Quarts', 960], ['ml', 'Milliliters', 1], ['l', 'Liters', 1000]];
export const WEIGHTS = [['g', 'Grams', 1], ['kg', 'Kilograms', 1000], ['oz', 'Ounces', 28.349523125], ['lb', 'Pounds', 453.59237]];
const VOLUME = Object.fromEntries(VOLUMES.map(([id, , ml]) => [id, ml]));
const WEIGHT = Object.fromEntries(WEIGHTS.map(([id, , g]) => [id, g]));

/** Any cooking measure to any other. Weight ↔ volume needs an ingredient. Null when it can't be done. */
export function convertMeasure(amount, from, to, itemId) {
  if (amount == null || !(amount >= 0)) return null;
  const item = SPOON_ITEMS.find((entry) => entry.id === itemId);
  const gramsPerMl = item ? item.gramsPerTbsp / 15 : null;
  if (from in VOLUME && to in VOLUME) return (amount * VOLUME[from]) / VOLUME[to];
  if (from in WEIGHT && to in WEIGHT) return (amount * WEIGHT[from]) / WEIGHT[to];
  if (!gramsPerMl) return null;
  if (from in WEIGHT) return (amount * WEIGHT[from]) / gramsPerMl / VOLUME[to];
  return (amount * VOLUME[from] * gramsPerMl) / WEIGHT[to];
}

export function measureText(value) {
  if (value == null) return '—';
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return Number(value.toFixed(digits)).toLocaleString('en-US');
}

export const VOLUME_ROWS = [
  ['1 tsp', '⅓ tbsp', '—', '—', '5 ml'],
  ['3 tsp', '1 tbsp', '—', '½ fl oz', '15 ml'],
  ['6 tsp', '2 tbsp', '⅛ cup', '1 fl oz', '30 ml'],
  ['12 tsp', '4 tbsp', '¼ cup', '2 fl oz', '60 ml'],
  ['16 tsp', '5 tbsp + 1 tsp', '⅓ cup', '2⅔ fl oz', '80 ml'],
  ['24 tsp', '8 tbsp', '½ cup', '4 fl oz', '120 ml'],
  ['32 tsp', '10 tbsp + 2 tsp', '⅔ cup', '5⅓ fl oz', '160 ml'],
  ['36 tsp', '12 tbsp', '¾ cup', '6 fl oz', '180 ml'],
  ['48 tsp', '16 tbsp', '1 cup', '8 fl oz', '240 ml'],
];
export const VOLUME_HEAD = ['Teaspoons', 'Tablespoons', 'Cups', 'Fluid oz', 'Metric'];

/** °F, °C, fan °C, gas mark: the rounded pairs printed on ovens and in cookbooks. */
export const OVEN_ROWS = [
  ['275°F', '140°C', '120°C', '1'], ['300°F', '150°C', '130°C', '2'], ['325°F', '160°C', '140°C', '3'], ['350°F', '180°C', '160°C', '4'], ['375°F', '190°C', '170°C', '5'],
  ['400°F', '200°C', '180°C', '6'], ['425°F', '220°C', '200°C', '7'], ['450°F', '230°C', '210°C', '8'], ['475°F', '240°C', '220°C', '9'],
];
export const OVEN_HEAD = ['Fahrenheit', 'Celsius', 'Fan', 'Gas mark'];

export const PANS = [
  { id: 'r6', label: '6 in round', area: Math.PI * 9 }, { id: 'r8', label: '8 in round', area: Math.PI * 16 }, { id: 'r9', label: '9 in round', area: Math.PI * 20.25 }, { id: 'r10', label: '10 in round', area: Math.PI * 25 },
  { id: 's8', label: '8 × 8 in square', area: 64 }, { id: 's9', label: '9 × 9 in square', area: 81 }, { id: 'l9', label: '9 × 5 in loaf', area: 45 }, { id: 'q13', label: '9 × 13 in', area: 117 }, { id: 'h', label: '13 × 18 in half sheet', area: 234 },
];

/** How much of the recipe the new pan needs for the same depth. */
export function panFactor(fromId, toId) {
  const area = (id) => PANS.find((pan) => pan.id === id)?.area;
  return area(toId) / area(fromId);
}

export function spoonRow(item) {
  return [item.name, `${measureText(item.gramsPerTbsp / 3)} g`, `${measureText(item.gramsPerTbsp)} g`, `${measureText(item.gramsPerTbsp * 4)} g`];
}
export const SPOON_HEAD = ['Ingredient', '1 tsp', '1 tbsp', '¼ cup'];

/** Grams → tablespoons for the reverse table. */
export function gramsRow(item, grams) {
  return [item.name, ...grams.map((amount) => `${measureText(amount / item.gramsPerTbsp)} tbsp`)];
}

function table(caption, head, rows) {
  return `<section><h2>${esc(caption)}</h2><table><thead><tr>${head.map((cell) => `<th>${esc(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
}

export function kitchenChartHtml() {
  return printDocument({
    title: 'Kitchen conversion chart',
    page: 'size:auto;margin:9mm',
    css: 'h1{font-size:16pt;margin-bottom:1mm}h2{font-size:10pt;margin:2.5mm 0 1mm}table{font-size:8pt}th,td{padding:.75mm 1.3mm}.cols{display:grid;grid-template-columns:1fr 1fr;gap:0 6mm;align-items:start}',
    body: `<h1>Kitchen conversion chart</h1><p class="muted" style="margin:0">US cup = 240 ml. Spoons are level. costmydish.com</p><div class="cols"><div>${table('Spoons, cups and ml', VOLUME_HEAD, VOLUME_ROWS)}${table('Oven temperatures', OVEN_HEAD, OVEN_ROWS)}</div><div>${table('Spoons to grams', SPOON_HEAD, SPOON_ITEMS.map(spoonRow))}${table('Cake pan sizes', ['Pan', 'Area'], PANS.map((pan) => [pan.label, `${Math.round(pan.area)} sq in`]))}</div></div>${table('Weight', ['Ounces', 'Grams', 'Pounds', 'Grams'], [['1 oz', '28 g', '¼ lb', '113 g'], ['4 oz', '113 g', '½ lb', '227 g'], ['8 oz', '227 g', '1 lb', '454 g'], ['16 oz', '454 g', '2.2 lb', '1 kg']])}`,
  });
}
