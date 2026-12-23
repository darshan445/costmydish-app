/**
 * Ingredients of a saved dish without a price from the user: estimated, or still to finish. They live in their own
 * website-only table (recipe_open_rows), so an estimate never becomes a price in the Library.
 *
 * Stored row: { name, amount, unit, raw_text, estimate: { price, pack_size, pack_unit } | null }, and when needed
 * pack: { price, size, unit } as typed so far · waste · unsure · reason: a line without a cost ("salt to taste"), not an ingredient.
 */
import { UNIT_OPTIONS, parsePositive } from './food-cost.js';
import { jsonbSize } from './jsonb-size.js';
import { nameKey, normalizeName } from './library-match.js';
import { isNotCosted } from './recipe-paste.js';

// The table takes less than 32768 bytes
const MAX_BYTES = 32000;
const UNITS = new Set(UNIT_OPTIONS.flatMap((group) => group.units.map(([value]) => value)));
const text = (value) => (typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '');
const unit = (value) => (UNITS.has(value) ? value : null);
const positive = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);

/** ingredients: editor rows without a confirmed price. unread: [{ text, reason }]. */
export function toOpenRows({ ingredients = [], unread = [] }) {
  const rows = [
    ...ingredients.map((row) => {
      const price = parsePositive(row.buyPrice);
      const size = parsePositive(row.buyQty);
      const estimate = row.priceFrom === 'estimate' && price && size && unit(row.buyUnit) ? { price, pack_size: size, pack_unit: row.buyUnit } : null;
      const waste = Number(row.wastePercent);
      return {
        name: normalizeName(row.name), amount: parsePositive(row.useQty), unit: unit(row.useUnit), raw_text: text(row.said).slice(0, 160), estimate,
        ...(estimate ? {} : { pack: { price: text(row.buyPrice).slice(0, 20), size: text(row.buyQty).slice(0, 20), unit: unit(row.buyUnit) } }),
        ...(waste > 0 && waste < 100 ? { waste } : {}),
        ...(row.unsure ? { unsure: true } : {}),
      };
    }),
    ...unread.filter((line) => text(line.text).trim()).map((line) => ({ name: '', amount: null, unit: null, raw_text: text(line.text).slice(0, 300), estimate: null, reason: text(line.reason) || 'check' })),
  ];
  // The recipe's own words are the only part a dish can do without
  return jsonbSize(rows) < MAX_BYTES ? rows : rows.map((row) => (row.reason ? row : { ...row, raw_text: '' }));
}

const list = (rows) => (Array.isArray(rows) ? rows.filter((row) => row && typeof row === 'object') : []);

/** Back to the editor's rows: { ingredients, unread }. */
export function fromOpenRows(rows) {
  return {
    ingredients: list(rows).filter((row) => !row.reason).map((row) => {
      const estimate = row.estimate && positive(row.estimate.price) ? row.estimate : null;
      const pack = estimate ? { price: estimate.price, size: estimate.pack_size, unit: estimate.pack_unit } : row.pack ?? {};
      return {
        name: text(row.name), buyPrice: text(pack.price), buyQty: text(pack.size), buyUnit: unit(pack.unit) ?? 'kg',
        useQty: text(row.amount), useUnit: unit(row.unit) ?? 'g', wastePercent: text(row.waste), said: text(row.raw_text),
        ...(estimate ? { priceFrom: 'estimate' } : {}), ...(row.unsure ? { unsure: true } : {}),
      };
    }),
    unread: list(rows).filter((row) => row.reason).map((row) => ({ text: text(row.raw_text), reason: text(row.reason) })),
  };
}

/**
 * Stored rows in the shape of recipe_ingredients, so the cost, batch and shopping list treat them alike. ingredient: like a
 * Library row, with the estimate as its price, or no price. open: true, estimated: it has an estimate.
 * lines: the dish's own recipe_ingredients. One that was added there since (in the phone app) isn't counted twice.
 */
export function openIngredients(rows, lines = []) {
  const known = new Set(lines.filter((line) => line.ingredient).map((line) => nameKey(line.ingredient.name)));
  return list(rows).flatMap((row, index) => {
    const amount = positive(row.amount);
    if (row.reason ? isNotCosted({ text: text(row.raw_text), reason: row.reason }) : amount && known.has(nameKey(row.name))) return [];
    const estimate = row.estimate && positive(row.estimate.price) && positive(row.estimate.pack_size) ? row.estimate : null;
    const name = text(row.name) || text(row.raw_text) || 'Unnamed ingredient';
    return [{
      id: `open-${index}`, open: true, estimated: Boolean(estimate), quantity: amount, unit: unit(row.unit) ?? 'g',
      ingredient: {
        id: `open:${nameKey(name)}`, name, purchase_price: estimate?.price ?? null, purchase_quantity: estimate?.pack_size ?? null,
        purchase_unit: estimate?.pack_unit ?? unit(row.unit) ?? 'g', waste_percent: row.waste ?? 0,
      },
    }];
  });
}

/** Names of everything in the dish that the label and the nutrition numbers don't have, "salt to taste" too. dish: from lib/dashboard-data.js. */
export function openNames(dish) {
  return [...(dish.open_ingredients ?? []).map((row) => row.ingredient.name), ...list(dish.open_rows).filter((row) => row.reason && isNotCosted({ text: text(row.raw_text), reason: row.reason })).map((row) => text(row.raw_text))].filter(Boolean);
}

/** What to say next to a cost that isn't built on the user's own prices alone, or ''. cost: from dishCost(). */
export function costNote({ estimates = 0, missing = 0, unchecked = false }) {
  if (unchecked) return 'Couldn’t check for unfinished ingredients. Reload the page';
  if (missing) return `Cost so far, ${missing} ${missing === 1 ? 'ingredient' : 'ingredients'} to finish`;
  return estimates ? `Includes ${estimates} estimated ${estimates === 1 ? 'price' : 'prices'}` : '';
}
