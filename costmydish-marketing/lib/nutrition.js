/**
 * Nutrition of a recipe from USDA values or packet numbers. Pure maths, no lookups: foods come from /api/foods.
 *
 * A missing value is never counted as 0 in silence: totals carry the names of the foods without a figure and the most they
 * could add, so the result and the label can say when a number isn't complete.
 */
import { CUP_SHARE, gramsPerCup } from './dish-rows.js';
import { unitFamily } from './food-cost.js';

/** key → { label, unit }. The order is the order on a Nutrition Facts label. */
export const NUTRIENTS = {
  calories: { label: 'Calories', unit: 'kcal' },
  fat: { label: 'Total fat', unit: 'g' },
  saturated: { label: 'Saturated fat', unit: 'g' },
  trans: { label: 'Trans fat', unit: 'g' },
  cholesterol: { label: 'Cholesterol', unit: 'mg' },
  sodium: { label: 'Sodium', unit: 'mg' },
  carbs: { label: 'Total carbohydrate', unit: 'g' },
  fiber: { label: 'Dietary fiber', unit: 'g' },
  sugars: { label: 'Total sugars', unit: 'g' },
  addedSugars: { label: 'Added sugars', unit: 'g' },
  protein: { label: 'Protein', unit: 'g' },
  vitaminD: { label: 'Vitamin D', unit: 'mcg' },
  calcium: { label: 'Calcium', unit: 'mg' },
  iron: { label: 'Iron', unit: 'mg' },
  potassium: { label: 'Potassium', unit: 'mg' },
};
export const NUTRIENT_KEYS = Object.keys(NUTRIENTS);

const GRAMS = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 };
const PACK_SIZE = /\((?:about\s+|x\s*)?(\d+(?:\.\d+)?)\s*-?\s*(g|grams?|kg|oz|ounces?|lbs?|pounds?|ml|l)\b[^)]*\)/i;
const PACK_UNITS = { gram: 'g', grams: 'g', ounce: 'oz', ounces: 'oz', lbs: 'lb', pound: 'lb', pounds: 'lb' };
const SIZE_IN_NAME = /\b(extra large|extra small|jumbo|large|medium|small)\b/i;

/** Which weight a line can need from the person: 'cup' (volumes), 'each' (counted) or 'loaf'. null for weights. */
export function weightBase(unit) {
  const family = unitFamily(unit);
  return family === 'volume' ? 'cup' : family === 'loaf' ? 'loaf' : family === 'count' ? 'each' : null;
}

/** Grams in one cup of the ingredient: our own chart first, then USDA. null when neither has it. */
function cupOf(name, food) {
  const known = gramsPerCup(name) ?? (food ? gramsPerCup(food.name) : null);
  return known ? { grams: known, source: 'chart' } : food?.cup ? { grams: food.cup, source: 'usda' } : null;
}

/**
 * Weight of a line. line: { name, qty, unit, food, one (grams of one, from the name match), typed: { cup, each, loaf } }
 * → { grams, source: 'weighed' | 'typed' | 'pack' | 'chart' | 'usda' } or { ask: 'cup' | 'each' | 'loaf' }
 */
export function lineWeight({ name, qty, unit, food, one, typed = {} }) {
  if (!(qty > 0)) return { ask: weightBase(unit) ?? 'each' };
  if (GRAMS[unit]) return { grams: qty * GRAMS[unit], source: 'weighed' };
  const base = weightBase(unit);
  const count = unit === 'dozen' ? qty * 12 : qty;
  const mine = Number(typed[base]);
  if (base === 'cup') {
    const cup = mine > 0 ? { grams: mine, source: 'typed' } : cupOf(name, food);
    return cup ? { grams: qty * CUP_SHARE[unit] * cup.grams, source: cup.source } : { ask: 'cup' };
  }
  if (mine > 0) return { grams: count * mine, source: 'typed' };
  if (base === 'loaf') return { ask: 'loaf' };
  // "Tomatoes can (14 oz)" says what one weighs
  const pack = String(name ?? '').match(PACK_SIZE);
  if (pack) {
    const packUnit = PACK_UNITS[pack[2].toLowerCase()] ?? pack[2].toLowerCase();
    const size = Number(pack[1]);
    if (GRAMS[packUnit]) return { grams: count * size * GRAMS[packUnit], source: 'pack' };
    const cup = cupOf(name, food);
    if (cup) return { grams: count * size * CUP_SHARE[packUnit] * cup.grams, source: 'pack' };
  }
  const size = String(name ?? '').match(SIZE_IN_NAME)?.[1].toLowerCase();
  const each = (size && food?.sizes?.[size]) || one || food?.one;
  return each ? { grams: count * each, source: 'usda' } : { ask: 'each' };
}

/** What `line` weighs, in words, for the note under it. */
export const WEIGHT_NOTES = {
  weighed: '',
  typed: 'your weight',
  pack: 'from the pack size in the name',
  chart: 'from our weight chart',
  usda: 'USDA average',
};

/**
 * The most of a nutrient 100 g of this food can hold when the figure is missing; null when we can't say.
 * Saturated and trans fat are part of the fat, fiber and sugars part of the carbs. Partly hydrogenated oils are no longer
 * allowed in US food, which leaves the trans fat of meat and dairy (up to about 6% of their fat in USDA's Foundation Foods)
 * and traces in plant oils (up to about 1%). Plants hold next to no cholesterol and vitamin D.
 */
export function missingLimit(food, key) {
  const p = food.per100;
  const rest = (whole, part) => (p[whole] == null ? null : Math.max(0, p[whole] - (p[part] ?? 0)));
  if (key === 'saturated') return p.fat;
  if (key === 'trans') return p.fat == null ? null : Math.min(rest('fat', 'saturated'), p.fat * (food.plant ? 0.025 : 0.08));
  if (key === 'fiber') return p.carbs;
  if (key === 'sugars') return rest('carbs', 'fiber');
  if (key === 'addedSugars') return p.sugars ?? p.carbs;
  if (key === 'cholesterol') return food.plant ? 5 : null;
  if (key === 'vitaminD') return food.plant ? 0.1 : null;
  return null;
}

/** Added sugars of 100 g: { value, sure }. `sure` is false when only part of the sugars may be added ones. */
function addedPer100(food) {
  const { addedSugars, sugars } = food.per100;
  if (addedSugars != null) return { value: addedSugars, sure: true };
  if (food.added === 'all') return { value: sugars, sure: true };
  if (food.added === 'some' || (food.packet && sugars !== 0)) return { value: sugars, sure: false };
  return { value: 0, sure: true };
}

/**
 * Totals of the lines that have a food and a weight.
 * items: [{ name, food, grams }] → { grams, values: { key: { value, extra, missing: [names] } }, addedFrom: [names], addedCheck: [names] }
 * `extra` is the most the missing figures could add, or null when there is no limit we know.
 */
export function recipeTotals(items) {
  const values = Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, { value: 0, extra: 0, missing: [] }]));
  const addedFrom = [];
  const addedCheck = [];
  let grams = 0;
  for (const { name, food, grams: weight } of items) {
    grams += weight;
    const share = weight / 100;
    for (const key of NUTRIENT_KEYS) {
      const total = values[key];
      let amount = food.per100[key];
      if (key === 'addedSugars') {
        const added = addedPer100(food);
        amount = added.value;
        if (added.value !== 0) (added.sure ? addedFrom : addedCheck).push(name);
      }
      if (amount != null) total.value += amount * share;
      else {
        const limit = missingLimit(food, key);
        if (limit === 0) continue;
        total.missing.push(name);
        total.extra = limit == null || total.extra == null ? null : total.extra + limit * share;
      }
    }
  }
  return { grams, values, addedFrom, addedCheck };
}

/** The totals for one serving, 100 g and so on: { key: { value, extra, missing } }. */
export function scaleValues(values, factor) {
  return Object.fromEntries(Object.entries(values).map(([key, item]) => [key, { ...item, value: item.value * factor, extra: item.extra == null ? null : item.extra * factor }]));
}

/** Factors for the three columns. finished: weight after baking in grams, or null. It changes weights, never calories. */
export function portions(totals, { servings, finished }) {
  const batch = finished > 0 ? finished : totals.grams;
  return {
    batchGrams: batch,
    servingGrams: servings > 0 ? batch / servings : null,
    perServing: servings > 0 ? scaleValues(totals.values, 1 / servings) : null,
    per100: batch > 0 ? scaleValues(totals.values, 100 / batch) : null,
    perBatch: totals.values,
  };
}

/** Salt in grams from sodium in milligrams, as UK and EU labels count it. */
export const saltFromSodium = (milligrams) => (milligrams * 2.5) / 1000;

/** "12.3 g", "410 mg": for reading, not for the label. */
export function amountWords(value, unit) {
  const digits = unit === 'kcal' || unit === 'mg' ? (value < 10 && value > 0 && unit === 'mg' ? 1 : 0) : value >= 100 ? 0 : 1;
  const text = Number(value.toFixed(digits)).toLocaleString('en-US');
  return text === '0' && value > 0.0001 ? `under ${digits ? 0.1 : 1} ${unit}` : `${text} ${unit}`;
}

/** True when the missing figures could change the shown amount by more than a trifle (2% or the last digit). */
export function isIncomplete({ value, extra, missing }, unit) {
  if (!missing.length) return false;
  return extra == null || extra > Math.max(value * 0.02, unit === 'g' ? 0.05 : unit === 'mcg' ? 0.05 : 0.5);
}

// ---- Packet numbers ----

/** Numbers typed from a packet, for `grams` of the food → values per 100 g. Blank fields stay missing. */
export function packetPer100(typed, grams) {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, typed[key] == null ? null : Number(((typed[key] * 100) / grams).toPrecision(6))]));
}

/** The food of a Library ingredient whose numbers were typed from the packet. */
export function packetFood(name, per100) {
  const number = (value) => (Number.isFinite(value) && value >= 0 ? value : null);
  return { id: null, packet: true, name: `${name} (your package numbers)`, per100: Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, number(per100?.[key])])) };
}
