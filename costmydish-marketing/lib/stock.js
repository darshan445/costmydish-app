/**
 * Stock count of Library ingredients. item: a Library row (purchase_price, purchase_quantity, purchase_unit).
 * entry: { quantity, unit, low_level, counted_at }, quantity and low_level both in unit. quantity null = never counted, which is not 0.
 */
import { compatibleUnitOptions, convertQuantity, ingredientLineCost } from './food-cost.js';
import { flatRows } from './made-recipes.js';

// Counting past midnight is still the same count
const SAME_COUNT_MS = 6 * 60 * 60 * 1000;
const EPSILON = 1e-6;
const number = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
/** Drops floating point dust: 1 − 0.7 is 0.3. */
export const tidy = (value) => Number(value.toFixed(6));

/** The person's own calendar day as YYYY-MM-DD, not the UTC one. */
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** "today", "yesterday" or "Dec 15", the way the browser's country writes it, for a moment, or for a saved YYYY-MM-DD. */
export function dayText(value, now = new Date()) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localDate(new Date(value));
  if (day === localDate(now)) return 'today';
  if (day === localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'yesterday';
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(year === now.getFullYear() ? {} : { year: 'numeric' }) });
}

/** "2.5", "0.125": what goes in an amount field. */
export function amountValue(value) {
  return value == null ? '' : String(Number(value.toFixed(3)));
}

/** Units this ingredient can be counted in, as a flat [[value, label]] list with its own pack unit first. */
export function stockUnits(purchaseUnit) {
  const units = compatibleUnitOptions(purchaseUnit).flatMap((group) => group.units);
  return [...units.filter(([value]) => value === purchaseUnit), ...units.filter(([value]) => value !== purchaseUnit)];
}

/** How many Library packs this amount is, or null when the units don't fit. */
export function packsOf(item, quantity, unit) {
  const size = number(item.purchase_quantity);
  const inPackUnits = quantity == null || !(size > 0) ? null : convertQuantity(quantity, unit, item.purchase_unit);
  return inPackUnits == null ? null : inPackUnits / size;
}

/**
 * One ingredient with its count. state: 'none' (never counted), 'counted', or 'unit' (counted, but the pack unit has changed kind since).
 * value: from today's Library price, null when it isn't known. low: below the low level, or out of it without a level.
 * short: packs missing up to that level; one pack when there is no level.
 */
export function stockRow(item, entry, now = new Date()) {
  const quantity = number(entry?.quantity);
  const lowLevel = number(entry?.low_level);
  const unit = entry?.unit ?? item.purchase_unit;
  const fits = convertQuantity(1, unit, item.purchase_unit) != null;
  const packs = packsOf(item, quantity, unit);
  const price = number(item.purchase_price);
  const lowPacks = packsOf(item, lowLevel, unit);
  const out = packs === 0;
  const low = packs != null && (lowPacks == null ? out : packs < lowPacks - EPSILON);
  const countedAt = entry?.counted_at ?? null;
  return {
    id: item.id,
    name: item.name,
    item,
    quantity,
    lowLevel,
    unit,
    countedAt,
    state: quantity == null ? 'none' : fits ? 'counted' : 'unit',
    fits,
    packs,
    value: packs != null && price > 0 ? packs * price : null,
    out,
    low,
    short: low ? (lowPacks ?? 1) - packs : 0,
    current: quantity != null && countedAt != null && (localDate(new Date(countedAt)) === localDate(now) || Math.abs(now - new Date(countedAt)) < SAME_COUNT_MS),
  };
}

/**
 * The sum behind the value: { quantity, unit, price, size, sizeUnit }, price paid for that size. The counted unit when quantity × price per unit,
 * as shown with two decimals, gives the same value; otherwise the whole pack (1500 g at $2.50 for 1 kg). null when there is no value.
 */
export function stockSum(row) {
  if (row.value == null) return null;
  const quantity = Number(amountValue(row.quantity));
  const each = packsOf(row.item, 1, row.unit) * number(row.item.purchase_price);
  const shown = cents(each);
  const same = shown > 0 && Math.abs(cents(quantity * shown) - cents(row.value)) < 0.005;
  return same
    ? { quantity, unit: row.unit, price: shown, size: 1, sizeUnit: row.unit }
    : { quantity, unit: row.unit, price: number(row.item.purchase_price), size: number(row.item.purchase_quantity), sizeUnit: row.item.purchase_unit };
}

/** Low items first, then by name. */
export function sortRows(rows) {
  return [...rows].sort((a, b) => Number(b.low) - Number(a.low) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** unpriced: counted, but not in the total. never: not counted at all. todo: not counted in this count. */
export function stockTotals(rows) {
  const counted = rows.filter((row) => row.quantity != null);
  return {
    items: rows.length,
    counted: counted.length,
    never: rows.length - counted.length,
    todo: rows.filter((row) => !row.current).length,
    low: rows.filter((row) => row.low).length,
    unpriced: counted.filter((row) => row.value == null).length,
    total: counted.reduce((sum, row) => sum + (row.value ?? 0), 0),
  };
}

const cents = (value) => Math.round(value * 100) / 100;

/** What a finished count saves: names, amounts and values as they are now, so it stays right when the Library changes. */
export function snapshot(rows, date = new Date()) {
  const counted = sortRows(rows.filter((row) => row.quantity != null).map((row) => ({ ...row, low: false })));
  return {
    counted_on: localDate(date),
    total_value: cents(stockTotals(rows).total),
    items: counted.map((row) => ({ name: row.name, quantity: tidy(row.quantity), unit: row.unit, value: row.value == null ? null : cents(row.value) })),
  };
}

/** Saved counts, newest first, each with its change from the one before (null for the first). */
export function withChanges(counts) {
  const ordered = [...counts].sort((a, b) => b.counted_on.localeCompare(a.counted_on)).map((count) => ({ ...count, total_value: Number(count.total_value) }));
  return ordered.map((count, index) => ({ ...count, change: ordered[index + 1] ? cents(count.total_value - ordered[index + 1].total_value) : null }));
}

/** The entry after a new unit was picked. The low level keeps its meaning; the saved amount too, unless it was just typed. */
export function changeUnit(entry, unit, { typed = false } = {}) {
  const convert = (value) => { const next = value == null ? null : convertQuantity(value, entry.unit, unit); return next == null ? null : tidy(next); };
  return { ...entry, unit, low_level: convert(number(entry.low_level)), quantity: typed ? number(entry.quantity) : convert(number(entry.quantity)) };
}

/** Whole packs to buy to be back at the low level. */
export function packsToBuy(row) {
  return row.low ? Math.max(1, Math.ceil(row.short - EPSILON)) : 0;
}

// ---- Taking a batch off the count ----

/** The amount a recipe line takes off the shelf: trim is bought too, so waste counts. In packs, or null when the units don't fit. */
function linePacks(row) {
  const { purchase_quantity: size, purchase_unit: unit, waste_percent: waste } = row.ingredient;
  return ingredientLineCost({ buyPrice: '1', buyQty: String(size ?? ''), buyUnit: unit, useQty: String(row.quantity ?? ''), useUnit: row.unit, wastePercent: String(waste ?? 0) }).cost;
}

/**
 * plan: [{ dish, factor }]. stock: Map of ingredient id → entry.
 * changes: [{ id, name, unit, before, used, after, short }], after never below 0. skipped: [{ name, reason: 'none' | 'unit' }].
 */
export function batchStock(plan, stock) {
  const uses = new Map();
  for (const { dish, factor } of plan) {
    for (const row of flatRows(dish.recipe_ingredients, { waste: true })) {
      if (!row.ingredient) continue;
      const use = uses.get(row.ingredient.id) ?? { item: row.ingredient, packs: 0, waste: Number(row.ingredient.waste_percent) > 0 };
      const packs = linePacks(row);
      // One line that can't be converted makes the whole amount unknown
      use.packs = packs == null || use.packs == null ? null : use.packs + packs * factor;
      uses.set(row.ingredient.id, use);
    }
  }
  const changes = [];
  const skipped = [];
  for (const [id, { item, packs, waste }] of uses) {
    const row = stockRow(item, stock.get(id));
    const used = packs == null ? null : convertQuantity(packs * Number(item.purchase_quantity), item.purchase_unit, row.unit);
    if (row.state === 'none') skipped.push({ id, name: item.name, reason: 'none' });
    else if (row.state === 'unit' || used == null) skipped.push({ id, name: item.name, reason: 'unit' });
    else changes.push({ id, name: item.name, unit: row.unit, before: row.quantity, used: tidy(used), after: tidy(Math.max(0, row.quantity - used)), short: used > row.quantity + EPSILON, waste });
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  return { changes: changes.sort(byName), skipped: skipped.sort(byName) };
}

// ---- Address of the shopping list: ?low=<id>,<id>:<packs> ----

/** [{ id, packs }], packs null meaning "fill up to the low level". */
export function readLowParam(text) {
  const seen = new Set();
  return String(text ?? '').split(',').map((part) => {
    const [id, packs = ''] = part.split(':');
    return { id: id.trim(), packs: /^\d{1,4}$/.test(packs) ? Number(packs) : null };
  }).filter(({ id, packs }) => id && packs !== 0 && !seen.has(id) && seen.add(id));
}

export function lowParam(entries) {
  return entries.map(({ id, packs }) => (packs == null ? id : `${id}:${packs}`)).join(',');
}
