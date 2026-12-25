import { CUP_SHARE, anyGramsPerCup, isLiquid, plainName, rowCost, usedQuantity } from './dish-rows.js';
import { unitFamily } from './food-cost.js';

/**
 * The calculators' example recipes in the units an American buys and measures in: 5 lb of flour, 2 cups in the dough. The examples are written
 * in grams and kilos, and the pages around them quote what they cost, so every line keeps its cost: the pack price is worked out from it.
 */
const GRAMS = { g: 1, kg: 1000 };
const LITERS = { ml: 0.001, l: 1 };
const isMetric = (unit) => unit in GRAMS || unit in LITERS;

// What a pack usually is in a US store
const PACKS = [
  [/\b(almond|oat|soy|coconut) milk$/i, '64', 'fl_oz'], [/\b(almond|rice) flour\b/i, '1', 'lb'], [/\bbasil$/i, '1', 'oz'], [/\bflour\b/i, '5', 'lb'], [/\b(powdered|confectioners|icing|brown) sugar\b/i, '2', 'lb'], [/\bsugar\b/i, '4', 'lb'], [/\bmilk$/i, '1', 'gallon'],
  [/\b(cream cheese|parmesan|cocoa|chips?|chocolate|nuts?|walnuts?|pecans?|almonds?)\b/i, '12', 'oz'], [/\b(cream|half and half)$/i, '1', 'quart'],
  [/\b(baking (powder|soda)|yeast|spice|seasoning|cinnamon|cumin|paprika|pepper|masala|turmeric|powder)\b/i, '8', 'oz'], [/\bsalt\b/i, '26', 'oz'],
  [/\b(extract|vanilla|essence)\b/i, '8', 'fl_oz'], [/\boil$/i, '48', 'fl_oz'], [/\b(stock|broth)$/i, '32', 'fl_oz'],
];

const US_NAMES = [[/^Icing sugar/, 'Powdered sugar'], [/^Caster sugar/, 'Superfine sugar'], [/^Self-raising/, 'Self-rising'], [/^Takeaway cup/, 'To-go cup'], [/coriander$/, 'cilantro']];
// Measured in cups and spoons. Meat, vegetables, pasta and cheese are weighed
const BY_THE_CUP = /\b(flour|sugar|butter|rice|oats?|chips?|nuts?|walnuts?|pecans?|cocoa|powder|soda|salt|yeast|cream|yogh?urt|honey|jam|salsa|mayonnaise|sauce|blueberries|cinnamon)$/i;

const near = (value, steps) => steps.reduce((best, step) => (Math.abs(step - value) < Math.abs(best - value) ? step : best));
const parts = (max, ...shares) => Array.from({ length: max + 1 }, (_, whole) => shares.map((share) => whole + share)).flat().filter((step) => step > 0);
const CUPS = parts(40, 0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4);
const SPOONS = parts(12, 0, 1 / 2);
const PINCHES = [1 / 4, ...SPOONS];
const POUNDS = parts(60, 0, 1 / 4, 1 / 2, 3 / 4);
const OUNCES = parts(60, 0, 1 / 2);

/** The used amount in cups and spoons, or in ounces and pounds for what is weighed. */
function usedInUs(name, quantity, unit) {
  const cup = anyGramsPerCup(name);
  const cups = unit in LITERS ? quantity * CUP_SHARE[unit] : cup && BY_THE_CUP.test(plainName(name)) ? (quantity * GRAMS[unit]) / cup : null;
  if (cups != null && cups < 60) {
    if (cups >= 0.23) return [near(cups, CUPS), 'cup'];
    if (cups * 16 >= 0.9) return [near(cups * 16, SPOONS), 'tbsp'];
    return [near(cups * 48, PINCHES), 'tsp'];
  }
  if (unit in LITERS) return [near(quantity * LITERS[unit] * 1.0567, POUNDS), 'quart'];
  const ounces = (quantity * GRAMS[unit]) / 28.3495;
  if (ounces >= 15.5) return [near(ounces / 16, POUNDS), 'lb'];
  return ounces >= 0.4 ? [near(ounces, OUNCES), 'oz'] : [Number(ounces.toFixed(2)), 'oz'];
}

const rowOf = ([name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent = '']) => ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent });

/** One example row [name, price, pack, unit, used, unit, waste %]. Rows that aren't metric stay as they are. */
function usRow(row) {
  const [metricName, , buyQty, buyUnit, useQty, useUnit, ...waste] = row;
  const name = US_NAMES.reduce((text, [from, to]) => text.replace(from, to), metricName);
  const cost = rowCost(rowOf(row)).cost;
  if (!isMetric(buyUnit) || !isMetric(useUnit) || !(cost > 0)) return [name, ...row.slice(1)];
  const [quantity, unit] = usedInUs(name, Number(useQty), useUnit);
  const liquid = buyUnit in LITERS || (isLiquid(name) && unitFamily(unit) === 'volume');
  const known = PACKS.find(([words, , packUnit]) => words.test(plainName(name)) && (unitFamily(packUnit) === 'volume') === (buyUnit in LITERS));
  const [packQty, packUnit] = known ? known.slice(1) : liquid && buyUnit in LITERS ? ['1', 'quart'] : Number(buyQty) * (GRAMS[buyUnit] ?? 1) <= 400 ? ['12', 'oz'] : ['1', 'lb'];
  const used = usedQuantity(quantity, unit);
  const atOne = rowCost(rowOf([name, '1', packQty, packUnit, used, unit, ...waste])).cost;
  if (!(atOne > 0)) return [name, ...row.slice(1)];
  return [name, (cost / atOne).toFixed(2), packQty, packUnit, used, unit, ...waste];
}

const costAt = (row, price) => rowCost(rowOf([row[0], String(price), ...row.slice(2)])).cost ?? 0;
const CENTS = [1, -1, 2, -2, 5, -5];

/**
 * All example rows of a recipe. What rounding the pack prices adds or takes is put back in cents, so the total, and the price that is worked
 * out from it, are the ones the page talks about. It ends at or a hair under the real total, because a suggested price is rounded up.
 */
export function usRows(rows) {
  const result = rows.map(usRow);
  const total = rows.reduce((sum, row) => sum + costAt(row, row[1]), 0);
  const changed = result.map((row, index) => row[2] !== rows[index][2] || row[3] !== rows[index][3]);
  // A line costs its price times this
  const shares = result.map((row) => costAt(row, 1));
  const cents = result.map((row) => Math.round(Number(row[1]) * 100));
  const fixed = result.reduce((sum, row, index) => sum + (changed[index] ? 0 : costAt(row, row[1])), 0);
  let sum = fixed + cents.reduce((all, cent, index) => all + (changed[index] ? (cent / 100) * shares[index] : 0), 0);
  const off = (value) => (value > total + 1e-9 ? value - total + 0.001 : total - value);
  for (let step = 0; step < 40 && off(sum) > 0.00005; step += 1) {
    let best = null;
    changed.forEach((mine, index) => {
      if (!mine) return;
      for (const cent of CENTS) {
        const next = sum + (cent / 100) * shares[index];
        if (cents[index] + cent > 0 && off(next) < off(best?.sum ?? sum) - 1e-12) best = { index, cent, sum: next };
      }
    });
    if (!best) break;
    cents[best.index] += best.cent;
    sum = best.sum;
  }
  return result.map((row, index) => (changed[index] ? [row[0], (cents[index] / 100).toFixed(2), ...row.slice(2)] : row));
}
