// When the dashboard's new-dish calculator may save: as soon as the dish has a name and at least
// one ingredient that can be costed. Unfinished ingredient cards are left out of the save.

import { foodCostPercentError, priceError, wholeNumberError } from './food-cost.js';
import { rowCost } from './dish-rows.js';

/** The user has typed something into this ingredient card. */
export function isFilledRow(row) {
  return Boolean(String(row.name ?? '').trim() || String(row.buyPrice ?? '').trim() || String(row.useQty ?? '').trim());
}

/** Named and complete enough to cost (valid price, quantities, units and waste). */
export function isCostedRow(row) {
  return Boolean(String(row.name ?? '').trim()) && rowCost(row).cost != null;
}

/**
 * dish: { dishName, makes, target, sellingPrice, rows } as typed.
 * An empty yield is allowed (the dish is saved as making 1); a typed yield, target or price must be valid.
 */
export function canSaveEarly({ dishName, makes, target, sellingPrice, rows }) {
  if (!String(dishName ?? '').trim()) return false;
  if (String(makes ?? '').trim() !== '' && wholeNumberError(makes)) return false;
  if (foodCostPercentError(target)) return false;
  if (String(sellingPrice ?? '').trim() && priceError(sellingPrice)) return false;
  return rows.some(isCostedRow);
}

/** Cards the user started but that can't be saved yet. */
export function unfinishedRowCount(rows) {
  return rows.filter((row) => isFilledRow(row) && !isCostedRow(row)).length;
}
