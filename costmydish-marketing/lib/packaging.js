/**
 * Packaging saved once and used in many dishes (website only). saved: rows of web_packaging { id, name, cost, pack_price, pack_quantity }.
 * A dish keeps the name and the cost of one. While both are the same as the saved one it follows it: the database changes
 * the dishes when the saved price changes. A dish with another cost keeps its own.
 */
import { nameKey, normalizeName } from './library-match.js';
import { readNumber } from './tool-number.js';

export const PACKAGING_NAME_MAX = 80;

/** Cost of one, from what a pack costs: 24 for 50 boxes is 0.48. */
export const costOfOne = (price, quantity) => Number((price / quantity).toFixed(4));

/** The saved packaging with this name, or null. */
export const savedPackaging = (name, saved) => (nameKey(name) ? (saved ?? []).find((item) => nameKey(item.name) === nameKey(name)) ?? null : null);

/** How a row of the form compares with what is saved: { state: 'none' | 'new' | 'same' | 'own', item }. */
export function packagingState(row, saved) {
  const cost = readNumber(row.cost);
  if (!nameKey(row.name) || cost == null) return { state: 'none', item: null };
  const item = savedPackaging(row.name, saved);
  if (!item) return { state: cost > 0 ? 'new' : 'none', item: null };
  return { state: Number(item.cost) === cost ? 'same' : 'own', item };
}

/** Rows of a saved dish that aren't in the list yet: [{ name, cost }], once per name. record: packaging as stored. */
export function newPackaging(record, saved) {
  const out = new Map();
  for (const row of record ?? []) {
    const key = nameKey(row.name);
    if (!key || key === 'packaging' || !(row.cost > 0) || out.has(key) || savedPackaging(row.name, saved)) continue;
    out.set(key, { name: normalizeName(row.name).slice(0, PACKAGING_NAME_MAX), cost: row.cost });
  }
  return [...out.values()];
}

/** How many dishes follow this packaging. extras: Map of dish id → extra costs in the form shape. */
export const dishesWith = (item, extras) => [...extras.values()].filter((entry) => entry.packaging.some((row) => packagingState(row, [item]).state === 'same')).length;
