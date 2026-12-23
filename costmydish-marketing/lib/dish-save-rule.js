// When the dish editor may save: as soon as the dish has a name, how many it makes and at least one ingredient
// with the user's own price. Unfinished and estimated ingredients are left out of the save; the save panel asks first.

import { foodCostPercentError, ingredientLineCost, priceError, wholeNumberError } from './food-cost.js';

/** The user has typed something into this ingredient card. */
export function isFilledRow(row) {
  return Boolean(String(row.name ?? '').trim() || String(row.buyPrice ?? '').trim() || String(row.useQty ?? '').trim());
}

/** Named and complete enough to cost (valid price, quantities, units and waste). */
export function isCostedRow(row) {
  return Boolean(String(row.name ?? '').trim()) && ingredientLineCost(row).cost != null;
}

/** Costed with the user's own price. An estimate only shows the likely cost: it is never saved as a Library price. */
export function isConfirmedRow(row) {
  return isCostedRow(row) && row.priceFrom !== 'estimate';
}

/** What is still open in the ingredient list. `final`: every ingredient has a cost and nothing needs a look. */
export function costState(rows) {
  const filled = rows.filter(isFilledRow);
  const priced = filled.filter(isCostedRow);
  const unsure = filled.filter((row) => row.unsure).length;
  return {
    count: filled.length, priced: priced.length, open: filled.length - priced.length, unsure,
    estimates: priced.filter((row) => row.priceFrom === 'estimate').length,
    final: filled.length > 0 && priced.length === filled.length && unsure === 0,
  };
}

/**
 * What stops the dish from being saved, in plain words, or null. dishName, makes, target, sellingPrice and rows are as typed.
 * savedIds: rows that are already part of the saved dish; those must stay complete, so an edit never drops an ingredient by accident.
 */
export function saveBlocker({ dishName, makes, target, sellingPrice, rows, extrasValid = true, savedIds = null }) {
  if (!rows.some(isFilledRow)) return 'Add your ingredients to see the cost and save.';
  if (!rows.some(isConfirmedRow)) return rows.some(isCostedRow) ? 'Check at least one estimated price to save.' : 'Add the price of at least one ingredient to save.';
  if (!String(dishName ?? '').trim()) return 'Add a dish name to save.';
  if (!String(makes ?? '').trim()) return 'How many does it make? Fill that in to save.';
  const broken = rows.find((row) => savedIds?.has(row.id) && !isConfirmedRow(row));
  if (broken) return `Finish or remove “${broken.name.trim() || 'the unnamed ingredient'}” to save.`;
  const unsure = rows.find((row) => row.unsure && isConfirmedRow(row));
  if (unsure) return `Check the amount of “${unsure.name.trim()}” to save.`;
  if (!extrasValid) return 'Fix the marked packaging, labour or overhead field to save.';
  const fieldsOk = !wholeNumberError(makes) && !foodCostPercentError(target) && !(String(sellingPrice ?? '').trim() && priceError(sellingPrice));
  return fieldsOk ? null : 'Fix the marked field to save.';
}
