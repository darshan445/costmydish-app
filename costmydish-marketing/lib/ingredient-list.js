/** The ingredient list: what a pound or a cup of each one costs, whatever the pack, and when its price last changed. item: a row of loadLibrary. */
import { convertQuantity, unitFamily } from './food-cost.js';
import { priceChanges } from './export-dish.js';

const RATE_UNITS = { imperial: { weight: ['lb', 'lb'], volume: ['cup', 'cup'] }, metric: { weight: ['kg', 'kg'], volume: ['l', 'liter'] } };

/** { price, per: 'lb' }: the price of one pound, kilo, cup, liter or piece, or null without a price. A dozen eggs is priced by the egg. */
export function unitRate(item, unitSystem) {
  const [price, quantity, unit] = [Number(item.purchase_price), Number(item.purchase_quantity), item.purchase_unit];
  if (!(price > 0) || !(quantity > 0) || !unit) return null;
  const family = unitFamily(unit);
  const [to, per] = RATE_UNITS[unitSystem === 'imperial' ? 'imperial' : 'metric'][family] ?? [];
  const size = to ? convertQuantity(quantity, unit, to) : null;
  if (size > 0) return { price: price / size, per };
  const pieces = convertQuantity(quantity, unit, 'piece');
  return pieces > 0 ? { price: price / pieces, per: 'each' } : { price: price / quantity, per: unit };
}

/** Map of ingredient id → its last price change (see priceChanges). A row that changed nothing for the same amount doesn't count. */
export function lastChanges(history) {
  const byItem = new Map();
  for (const row of history ?? []) byItem.set(row.ingredient_id, [...(byItem.get(row.ingredient_id) ?? []), row]);
  return new Map([...byItem].flatMap(([id, rows]) => {
    const change = priceChanges(rows).find((entry) => entry.per == null || entry.direction !== 'same');
    return change ? [[id, change]] : [];
  }));
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
export const INGREDIENT_SORTS = [
  ['name', 'A to Z', () => 0],
  ['changed', 'Price changed last', (a, b, changes) => String(changes.get(b.id)?.changedAt ?? '').localeCompare(String(changes.get(a.id)?.changedAt ?? ''))],
  ['used', 'Used in most recipes', (a, b) => b.dishCount - a.dishCount],
  ['newest', 'Newest first', (a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))],
];
export const sortIngredients = (items, key, changes = new Map()) => {
  const compare = (INGREDIENT_SORTS.find(([id]) => id === key) ?? INGREDIENT_SORTS[0])[2];
  return [...items].sort((a, b) => compare(a, b, changes) || byName(a, b));
};
