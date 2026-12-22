// When the dashboard's new-dish calculator may save: as soon as the dish has a name and at least
// one ingredient that can be costed. Unfinished ingredient cards are left out of the save.

import { foodCostPercentError, ingredientLineCost, priceError, wholeNumberError } from './food-cost.js';

/** The user has typed something into this ingredient card. */
export function isFilledRow(row) {
  return Boolean(String(row.name ?? '').trim() || String(row.buyPrice ?? '').trim() || String(row.useQty ?? '').trim());
}

/** Named and complete enough to cost (valid price, quantities, units and waste). */
export function isCostedRow(row) {
  return Boolean(String(row.name ?? '').trim()) && ingredientLineCost(row).cost != null;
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

/**
 * What stops the dish from being saved, in plain words, or null. savedIds: rows that are already part of the saved
 * dish; those must stay complete, so an edit never drops an ingredient by accident.
 */
export function saveBlocker({ dishName, makes, target, sellingPrice, rows, extrasValid = true, savedIds = null }) {
  if (canSaveEarly({ dishName, makes, target, sellingPrice, rows }) && extrasValid && !rows.some((row) => savedIds?.has(row.id) && !isCostedRow(row))) return null;
  if (!rows.some(isFilledRow)) return 'Add your ingredients to see the cost and save.';
  if (!rows.some(isCostedRow)) return 'Add the price of at least one ingredient to save.';
  if (!String(dishName ?? '').trim()) return 'Add a dish name to save.';
  const broken = rows.find((row) => savedIds?.has(row.id) && !isCostedRow(row));
  if (broken) return `Finish or remove “${broken.name.trim() || 'the unnamed ingredient'}” to save.`;
  if (!extrasValid) return 'Fix the marked packaging, labour or overhead field to save.';
  return 'Fix the marked field to save.';
}
