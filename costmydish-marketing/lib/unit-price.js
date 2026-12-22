/** Unit price comparison: price per oz, lb, g, kg, fl oz, L or piece for packs of any size, and the cheapest one. */
import { UNIT_OPTIONS, ingredientLineCost, unitFamily } from './food-cost.js';

/** Units a pack can be sold in (a loaf has no size to compare). */
export const PACK_UNITS = UNIT_OPTIONS.map((group) => ({ ...group, units: group.units.filter(([value]) => value !== 'loaf' && value !== 'each') }));

export const COMPARE_UNITS = {
  weight: [['oz', 'per oz'], ['lb', 'per lb'], ['g', 'per 100 g', 100], ['kg', 'per kg']],
  volume: [['fl_oz', 'per fl oz'], ['gallon', 'per gallon'], ['ml', 'per 100 ml', 100], ['l', 'per L']],
  count: [['piece', 'per piece'], ['dozen', 'per dozen']],
};

/** Price of `amount` × `unit` when `packs` packs of `size` `packUnit` cost `price` (numbers). Null for other unit families. */
export function pricePer(item, unit, amount = 1) {
  const total = (item.packs ?? 1) * item.size;
  if (!(item.price > 0) || !(total > 0)) return null;
  const { cost } = ingredientLineCost({ buyPrice: String(item.price), buyQty: String(total), buyUnit: item.unit, useQty: String(amount), useUnit: unit, wastePercent: '' });
  return cost;
}

/**
 * items: [{ id, name, price, packs, size, unit }]. Only packs of the same kind (weight, volume or count) can be compared,
 * so the result is one group per kind: { family, rows: [{ ...item, prices, base, best, moreThanBest }], saving }.
 * moreThanBest is how much dearer a pack is than the cheapest, in %; saving compares the dearest with the cheapest.
 */
export function compareUnitPrices(items) {
  return Object.keys(COMPARE_UNITS).flatMap((family) => {
    const units = COMPARE_UNITS[family];
    const rows = items
      .filter((item) => unitFamily(item.unit) === family)
      .map((item) => ({ ...item, prices: units.map(([unit, , amount]) => pricePer(item, unit, amount)) }))
      .filter((row) => row.prices[0] != null)
      .map((row) => ({ ...row, base: row.prices[0] }));
    if (rows.length === 0) return [];
    const low = Math.min(...rows.map((row) => row.base));
    const high = Math.max(...rows.map((row) => row.base));
    const same = (value) => Math.abs(value - low) <= low * 1e-9;
    return [{
      family,
      units,
      rows: rows.map((row) => ({ ...row, best: rows.length > 1 && same(row.base), moreThanBest: (row.base / low - 1) * 100 })),
      saving: same(high) ? 0 : (1 - low / high) * 100,
    }];
  });
}

/** Small prices need more digits: $0.0049 a gram, $0.125 an ounce, $2.40 a pound. */
export function unitPriceText(value, symbol) {
  if (value == null) return '—';
  const digits = value >= 1 ? 2 : value >= 0.1 ? 3 : 4;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })}`;
}
