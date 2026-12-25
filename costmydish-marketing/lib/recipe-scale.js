/**
 * Recipe converter: reads ingredient lines as people write them, scales the amounts and tidies the units.
 * Anything it can't read stays in the result with a status, so no line is ever dropped.
 */
import { CHART_ONLY, INGREDIENTS } from './baking-conversions.js';
import { compatibleUnitOptions, ingredientLineCost, parseDecimal, positiveNumberError, unitFamily } from './food-cost.js';
import { SPOON_ITEMS } from './kitchen-chart.js';

const GLYPHS = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5 };

// Longest spellings first, so "tablespoons" wins over "tablespoon"
const UNIT_WORDS = [
  ['fl_oz', ['fluid ounces', 'fluid ounce', 'fl. oz.', 'fl. oz', 'fl oz', 'floz']],
  ['tbsp', ['tablespoons', 'tablespoon', 'tbsps', 'tbsp', 'tbls', 'tbs', 'tbl']],
  ['tsp', ['teaspoons', 'teaspoon', 'tsps', 'tsp']],
  ['cup', ['cups', 'cup']],
  ['pint', ['pints', 'pint', 'pt']],
  ['quart', ['quarts', 'quart', 'qts', 'qt']],
  ['gallon', ['gallons', 'gallon', 'gal']],
  ['kg', ['kilograms', 'kilogram', 'kilos', 'kilo', 'kgs', 'kg']],
  ['g', ['grams', 'gram', 'grammes', 'gramme', 'gms', 'gm', 'gr', 'g']],
  ['ml', ['millilitres', 'millilitre', 'milliliters', 'milliliter', 'mls', 'ml']],
  ['l', ['litres', 'litre', 'liters', 'liter', 'l']],
  ['lb', ['pounds', 'pound', 'lbs', 'lb']],
  ['oz', ['ounces', 'ounce', 'oz']],
];
const UNIT_BY_WORD = new Map(UNIT_WORDS.flatMap(([unit, words]) => words.map((word) => [word, unit])));
const UNIT_PATTERN = [...UNIT_BY_WORD.keys()].sort((a, b) => b.length - a.length).map((word) => word.replace(/\./g, '\\.')).join('|');

const NUMBER = '\\d+\\s+\\d+/\\d+|\\d+-\\d+/\\d+|\\d+/\\d+|\\d*\\.\\d+|\\d+';
const AMOUNT = new RegExp(`^(${NUMBER})(?:\\s*(?:-|to|or)\\s*(${NUMBER}))?`, 'i');
const UNIT = new RegExp(`^\\s*(${UNIT_PATTERN})(?![a-z])\\.?`, 'i');
const CASED_UNIT = /^\s*([Tt])(?![A-Za-z])\.?/;

function numberOf(text) {
  const mixed = text.match(/^(\d+)[\s-]+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[3]) ? Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]) : null;
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[2]) ? Number(fraction[1]) / Number(fraction[2]) : null;
  return Number(text);
}

const plainFractions = (text) => text.replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (glyph) => ` ${GLYPHS[glyph]}`).replace(/⁄/g, '/');

/** An amount as cooks type it: "1/2", "1 1/2", "½", "1½" or "1.5". NaN for anything else, commas included. */
export function parseQuantity(value) {
  const text = plainFractions(String(value ?? '')).replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
  return /^(?:\d+[ -])?\d+\/\d+$/.test(text) ? numberOf(text) ?? NaN : parseDecimal(text);
}

/** The same as decimal text for the maths and the database: "1 1/2" → "1.5". Text that isn't an amount comes back as it was. */
export function decimalQuantity(value) {
  const number = parseQuantity(value);
  return Number.isNaN(number) ? String(value ?? '') : String(Number(number.toFixed(6)));
}

/** positiveNumberError for fields that take fractions. */
export const quantityError = (value, label = 'quantity') => positiveNumberError(decimalQuantity(value), label);

function normalize(line) {
  return plainFractions(line)
    .replace(/[–—−]/g, '-')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/\s+/g, ' ')
    .trim();
}

function readUnit(text) {
  const match = text.match(UNIT);
  if (match) return { unit: UNIT_BY_WORD.get(match[1].toLowerCase()), length: match[0].length };
  const cased = text.match(CASED_UNIT);
  if (cased) return { unit: cased[1] === 'T' ? 'tbsp' : 'tsp', length: cased[0].length };
  return null;
}

/** An amount at the start of `text`: { qty, qtyMax, unit, rest } or null. */
function readAmount(text) {
  let qty;
  let qtyMax = null;
  let rest;
  const match = text.match(AMOUNT);
  if (match) {
    qty = numberOf(match[1]);
    rest = text.slice(match[0].length);
    if (match[2]) {
      const high = numberOf(match[2]);
      if (high != null && high > qty) qtyMax = high;
      else return null;
    }
  } else {
    const word = text.match(/^(half an?|[a-z]+)\s+/i);
    const value = word ? WORDS[word[1].toLowerCase().split(' ')[0]] : undefined;
    if (value === undefined) return null;
    qty = value;
    rest = text.slice(word[0].length);
  }
  if (qty == null || !(qty > 0)) return null;
  const unit = readUnit(rest);
  return { qty, qtyMax, unit: unit?.unit ?? null, rest: unit ? rest.slice(unit.length) : rest };
}

// "Flour: 500 g", "Flour 500 g" or "Eggs x 3". Without a unit it needs the separator, so "Bake at 350" isn't an ingredient
const TRAILING = new RegExp(`^(.{2,}?)(\\s*[:=×-]\\s*|\\s+x\\s*|,\\s+|\\s+)((?:${NUMBER})(?:\\s*(?:-|to|or)\\s*(?:${NUMBER}))?)\\s*(${UNIT_PATTERN})?\\.?$`, 'i');
const NOT_AN_INGREDIENT = /^(serv|mak|yield|portion|prep|cook|bak(e|ing time)|total|time|step|oven|calorie|energy|fat\b|saturated|carb|protein|fib(re|er)|sodium|cholesterol|sugars\b)/i;

/** An amount at the end of the line: { name, amount } or null. */
function readTrailingAmount(text) {
  const match = text.match(TRAILING);
  if (!match) return null;
  const [, name, separator, number, unit] = match;
  if (!unit && !separator.trim()) return null;
  if (!/[a-z]{2}/i.test(name) || name.trim().split(' ').length > 6 || NOT_AN_INGREDIENT.test(name.trim())) return null;
  const amount = readAmount(`${number} ${unit ?? ''}`);
  return amount ? { name: name.trim(), amount } : null;
}

// US volumes in teaspoons; the metric and weight units in their own smallest unit
const TEASPOONS = { tsp: 1, tbsp: 3, fl_oz: 6, cup: 48, pint: 96, quart: 192, gallon: 768 };
const FAMILY = { tsp: 'us', tbsp: 'us', fl_oz: 'us', cup: 'us', pint: 'us', quart: 'us', gallon: 'us', g: 'g', kg: 'g', ml: 'ml', l: 'ml', oz: 'oz', lb: 'oz' };
// Any volume in teaspoons, a cup being 240 ml as in the calculators
const TEASPOONS_ANY = { ...TEASPOONS, ml: 0.2, l: 200 };
const SIZE = { ...TEASPOONS, g: 1, kg: 1000, ml: 1, l: 1000, oz: 1, lb: 16 };

/**
 * One line of a recipe. status:
 * 'ok' scaled · 'check' scaled, but another number in the line was left alone · 'none' no amount (kept as written)
 * 'heading' a section title · 'blank'. `also` holds amounts given in a second unit, which scale too.
 */
export function parseIngredientLine(raw) {
  const original = String(raw ?? '').trim();
  if (original === '') return { raw: original, status: 'blank' };
  const text = normalize(original.replace(/^\s*(?:[-*•·▢☐]|\d+[.)](?=\s))\s*/, ''));
  if (/:$/.test(text)) return { raw: original, status: 'heading', name: text };

  const amount = readAmount(text);
  if (!amount) {
    const trailing = readTrailingAmount(text);
    if (!trailing) return { raw: original, status: 'none', name: text };
    const { qty, qtyMax, unit } = trailing.amount;
    return { raw: original, status: 'ok', qty, qtyMax, unit, also: [], name: trailing.name };
  }
  let { rest } = amount;
  // "9-inch pie crust": the number is a size, not a quantity
  if (!amount.unit && /^\s*-?\s*(?:inch|inches|in\.|cm|mm|"|″|%|°)/i.test(rest)) return { raw: original, status: 'none', name: text };

  let { qty, qtyMax } = amount;
  // "1 cup plus 2 tablespoons flour" is one amount
  const plus = amount.unit ? rest.match(/^\s*(?:plus|\+|and|&)\s+/i) : null;
  if (plus) {
    const extra = readAmount(rest.slice(plus[0].length));
    if (extra?.unit && FAMILY[extra.unit] === FAMILY[amount.unit] && extra.qtyMax == null) {
      const add = (extra.qty * SIZE[extra.unit]) / SIZE[amount.unit];
      qty += add;
      if (qtyMax != null) qtyMax += add;
      rest = extra.rest;
    }
  }

  // "2 cups (240 g) flour" and "250g/9oz flour" give the same amount twice: scale both.
  // "1 (14 oz) can" has no unit before the bracket, so the 14 oz is a pack size and stays.
  const also = [];
  if (amount.unit) {
    for (;;) {
      const bracket = rest.match(/^\s*\(\s*(?:about\s+|approx\.?\s+|~\s*)?([^()]*)\)/i);
      const slash = rest.match(/^\s*\/\s*(?=\d)/);
      const inside = bracket ? readAmount(bracket[1]) : slash ? readAmount(rest.slice(slash[0].length)) : null;
      if (!inside?.unit || (bracket && inside.rest.trim() !== '')) break;
      also.push({ qty: inside.qty, qtyMax: inside.qtyMax, unit: inside.unit });
      rest = bracket ? rest.slice(bracket[0].length) : inside.rest;
    }
  }

  const name = rest.replace(/^\s*(?:of\s+)?/i, '').replace(/\s+/g, ' ').trim();
  const withoutSizes = amount.unit ? name : name.replace(/^\([^)]*\)/, '').replace(/^x\s*\d[\d./]*\s*[a-z]+/i, '');
  const leftover = /\d/.test(withoutSizes.replace(/\d+\s*%/g, ''));
  return { raw: original, status: name === '' ? 'check' : leftover ? 'check' : 'ok', qty, qtyMax, unit: amount.unit, also, name };
}

export function parseRecipe(text) {
  return String(text ?? '').split(/\r?\n/).map(parseIngredientLine).filter((line) => line.status !== 'blank');
}

const FRACTIONS = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];

/** Nearest kitchen fraction: 1.34 → { text: '1⅓', value: 1.333… }. */
export function kitchenFraction(value) {
  const whole = Math.floor(value + 1e-9);
  const part = Math.max(0, value - whole);
  const [near, glyph] = FRACTIONS.reduce((best, item) => (Math.abs(item[0] - part) < Math.abs(best[0] - part) ? item : best));
  const total = near === 1 ? whole + 1 : whole;
  if (total === 0 && glyph === '') return { text: '⅛', value: 1 / 8 };
  return { text: `${total || ''}${glyph}`, value: whole + near };
}

const isNice = (value, step) => Math.abs(value / step - Math.round(value / step)) < 0.02;
const close = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.02 + 1e-9;

/** Best unit for a scaled amount: 6 tsp → 2 tbsp, 16 tbsp → 1 cup, 1,500 g → 1.5 kg, 24 oz → 1½ lb. */
export function tidyAmount(qty, unit) {
  const family = FAMILY[unit];
  if (family === 'g' || family === 'ml') {
    const base = qty * SIZE[unit];
    const [small, large] = family === 'g' ? ['g', 'kg'] : ['ml', 'l'];
    return base >= 1000 ? { qty: base / 1000, unit: large } : { qty: base, unit: small };
  }
  if (family === 'oz') {
    const ounces = qty * SIZE[unit];
    if (ounces >= 16 && isNice(ounces / 16, 0.25)) return { qty: ounces / 16, unit: 'lb' };
    if (ounces < 16) return { qty: ounces, unit: 'oz' };
    return { qty: ounces / SIZE[unit], unit };
  }
  if (family === 'us') {
    const teaspoons = qty * TEASPOONS[unit];
    // Pints, quarts, gallons and fluid ounces stay as written unless they drop below a sensible size
    if (['fl_oz', 'pint', 'quart', 'gallon'].includes(unit) && (qty >= 0.5 || unit === 'fl_oz')) return { qty, unit };
    const cups = teaspoons / 48;
    if (cups >= 0.25 - 1e-9 && (isNice(cups, 0.25) || isNice(cups, 1 / 3))) return { qty: cups, unit: 'cup' };
    if (teaspoons >= 3 - 1e-9 && teaspoons < 48 && isNice(teaspoons / 3, 0.5)) return { qty: teaspoons / 3, unit: 'tbsp' };
    if (teaspoons < 3) return { qty: teaspoons, unit: 'tsp' };
    if (teaspoons < 12) return isNice(teaspoons, 0.25) && teaspoons < 6 ? { qty: teaspoons, unit: 'tsp' } : { qty: teaspoons / 3, unit: 'tbsp' };
    return { qty: cups, unit: 'cup' };
  }
  return { qty, unit };
}

const METRIC = new Set(['g', 'kg', 'ml', 'l']);
const LABELS = { fl_oz: 'fl oz', l: 'L' };

function decimalText(value) {
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return String(Number(value.toFixed(digits)));
}

/** { text: '1½ cups', about: false }. `about` is true when the shown amount is rounded by more than 2%. */
export function amountText(qty, unit) {
  if (METRIC.has(unit)) {
    const grams = (unit === 'g' || unit === 'ml') && qty >= 10 ? String(Math.round(qty)) : decimalText(qty);
    return { text: `${grams} ${LABELS[unit] ?? unit}`, about: !close(Number(grams), qty) };
  }
  const fraction = kitchenFraction(qty);
  const plural = ['cup', 'pint', 'quart', 'gallon'].includes(unit) && fraction.value > 1 ? 's' : '';
  return { text: `${fraction.text}${unit ? ` ${LABELS[unit] ?? unit}${plural}` : ''}`, about: !close(fraction.value, qty) };
}

function scaledText({ qty, qtyMax, unit }, factor) {
  const low = tidyAmount(qty * factor, unit);
  if (qtyMax == null) return amountText(low.qty, low.unit);
  // Both ends in one unit: the lower end's while the higher end stays easy to measure in it, else the higher end's
  const high = tidyAmount(qtyMax * factor, unit);
  const inUnit = (amount, target) => (unit ? (amount * factor * SIZE[unit]) / SIZE[target] : amount * factor);
  const shared = unit && inUnit(qtyMax, low.unit) > 8 ? high.unit : low.unit;
  const first = amountText(inUnit(qty, shared), shared);
  const last = amountText(inUnit(qtyMax, shared), shared);
  return { text: `${first.text.split(' ')[0]}–${last.text}`, about: first.about || last.about };
}

const SENSITIVE = [
  [/\b(yeast|baking powder|baking soda|bicarbonate|gelatine?|corn ?starch|cornflour|arrowroot)\b/i, 'Baking powder, yeast and thickeners don’t always scale evenly. Start with about 75% of this and test.'],
  [/\b(salt|pepper|chill?i|cayenne|cinnamon|clove|cloves|nutmeg|ginger|cumin|paprika|oregano|thyme|vanilla|extract|spices?|seasoning)\b/i, 'Seasoning can taste stronger in a big batch. Start with about two-thirds of this and taste.'],
];

/** Warning for ingredients that need care in a bigger batch, or ''. Only when scaling up by half or more. */
export function scalingNote(name, factor) {
  if (!(factor >= 1.5)) return '';
  return SENSITIVE.find(([pattern]) => pattern.test(name ?? ''))?.[1] ?? '';
}

// Units of the two "show amounts in" choices. Volumes become grams only for ingredients in our weight charts
const ML = { ml: 1, l: 1000 };
const OZ = { oz: 28.349523125, lb: 453.59237 };

function convertedAmount({ qty, qtyMax, unit }, name, system) {
  const by = (factor, to) => ({ qty: qty * factor, qtyMax: qtyMax == null ? null : qtyMax * factor, unit: to });
  const family = FAMILY[unit];
  const weight = cupWeight(name);
  if (system === 'metric') {
    if (family === 'oz') return by(OZ[unit], 'g');
    if (family === 'us') {
      const cups = TEASPOONS[unit] / 48;
      // A teaspoon of vanilla is easier to measure as a teaspoon
      if (!weight && qty * TEASPOONS[unit] < 6) return null;
      return weight ? by(cups * weight, 'g') : by(cups * 240, 'ml');
    }
    return null;
  }
  if (family === 'ml') return by(ML[unit] / 240, 'cup');
  if (family === 'g') return weight ? by(SIZE[unit] / weight, 'cup') : by(SIZE[unit] / OZ.oz, 'oz');
  return null;
}

/**
 * Lines with their amounts in grams and ml ('metric') or in cups, spoons and ounces ('us'). An amount the recipe already gives
 * in that system is used as it is. Lines that can't be converted keep their unit.
 */
export function convertLines(lines, system) {
  if (system !== 'metric' && system !== 'us') return lines;
  const fits = (unit) => (system === 'metric' ? ['g', 'ml'].includes(FAMILY[unit]) : ['us', 'oz'].includes(FAMILY[unit]));
  return lines.map((line) => {
    if (line.qty == null || !line.unit) return line;
    if (fits(line.unit)) return { ...line, also: [] };
    const given = line.also.find((entry) => fits(entry.unit));
    const amount = given ?? convertedAmount(line, line.name, system);
    return amount ? { ...line, ...amount, also: [] } : line;
  });
}

/** Lines ready to show: { ...line, amount, text, about, note }. */
export function scaleRecipe(lines, factor) {
  return lines.map((line) => {
    if (line.status !== 'ok' && line.status !== 'check') return { ...line, amount: '', text: line.name };
    const main = scaledText(line, factor);
    const also = line.also.map((entry) => scaledText(entry, factor).text);
    const amount = also.length ? `${main.text} (${also.join(', ')})` : main.text;
    return { ...line, amount, about: main.about, text: `${amount} ${line.name}`.trim(), note: scalingNote(line.name, factor) };
  });
}

/** Multiplier from servings, or null when either is missing. */
export function servingsFactor(from, to) {
  return from > 0 && to > 0 ? to / from : null;
}

/** Cost of one line at a factor. price: { buyPrice, buyQty, buyUnit } as typed. Whole items count as "each". */
export function scaledLineCost(line, factor, price) {
  if (line.qty == null || !price) return { cost: null, error: null };
  return ingredientLineCost(costingRow(line, factor, price));
}

// Everyday names for the ingredients in our cup weight chart
export const WEIGHT_NAMES = {
  'all-purpose flour': ['flour', 'plain flour', 'all purpose flour', 'ap flour'],
  'granulated sugar': ['sugar', 'white sugar'],
  butter: ['unsalted butter', 'salted butter', 'melted butter', 'softened butter'],
  'powdered sugar': ['icing sugar', 'confectioners sugar', 'confectioners’ sugar'],
  milk: ['whole milk'],
  'heavy cream': ['heavy whipping cream', 'whipping cream'],
  'cocoa powder': ['unsweetened cocoa powder', 'cocoa'],
  'vegetable oil': ['canola oil', 'sunflower oil'],
  'rolled oats': ['oats'],
  'chocolate chips': ['semi-sweet chocolate chips', 'semisweet chocolate chips', 'dark chocolate chips', 'milk chocolate chips'],
};

// Measured in spoons. Not kosher salt: its weight per spoon depends on the brand
export const SPOON_NAMES = { salt: ['salt', 'fine salt', 'fine sea salt', 'sea salt'], 'baking-soda': ['bicarbonate of soda'], yeast: ['instant dry yeast', 'yeast', 'active dry yeast', 'dry yeast'] };

/** Grams in a cup of this ingredient when its name is one we have a weight for, else null. */
export function cupWeight(name) {
  const plain = String(name ?? '').toLowerCase().replace(/[,(].*$/, '').replace(/\s+/g, ' ').trim();
  const item = [...INGREDIENTS, ...CHART_ONLY].find((entry) => entry.name === plain || WEIGHT_NAMES[entry.name]?.includes(plain));
  if (item) return item.exactGrams ?? item.gramsPerCup;
  const spoon = SPOON_ITEMS.find((entry) => entry.name.toLowerCase() === plain || SPOON_NAMES[entry.id]?.includes(plain));
  return spoon ? spoon.gramsPerTbsp * 16 : null;
}

const LIQUID = /\b(milk|buttermilk|cream|oil|water|syrup)\b/i;

/** Units this line can be bought in. Cups and spoons of an ingredient we have a weight for can also be bought by weight. */
export function buyUnitOptions(line) {
  const family = compatibleUnitOptions(line.unit ?? 'each');
  if (unitFamily(line.unit ?? 'each') !== 'volume' || !cupWeight(line.name)) return family;
  // Milk and oil are sold by volume, flour and salt by weight: the likelier one comes first
  return LIQUID.test(line.name) && !/coconut oil|cream cheese|sour cream/i.test(line.name) ? [...family, ...compatibleUnitOptions('g')] : [...compatibleUnitOptions('g'), ...family];
}

/** The scaled line as a costing row (all strings), the shape every CostMyDish calculator uses. */
export function costingRow(line, factor, price) {
  const middle = (line.qtyMax == null ? line.qty : (line.qty + line.qtyMax) / 2) * factor;
  const unit = line.unit ?? 'each';
  const byWeight = unitFamily(unit) === 'volume' && unitFamily(price.buyUnit) === 'weight' ? cupWeight(line.name) : null;
  const useQty = byWeight ? (middle * TEASPOONS_ANY[unit] * byWeight) / 48 : middle;
  return {
    name: line.name,
    buyPrice: price.buyPrice,
    buyQty: price.buyQty,
    buyUnit: price.buyUnit,
    useQty: String(Number(useQty.toFixed(4))),
    useUnit: byWeight ? 'g' : unit,
    wastePercent: '',
  };
}
