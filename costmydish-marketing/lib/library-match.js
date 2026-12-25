// Matching calculator rows to Library items by name, shared by the editor UI and the save logic.
// No Supabase here, so it can load on any page.

import { parseDecimal, parsePositive } from './food-cost.js';
import { decimalQuantity } from './recipe-scale.js';

export const normalizeName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim();
export const nameKey = (name) => normalizeName(name).toLowerCase();

/** Library item → calculator row purchase fields (strings, as the form holds them). */
export function libraryRowFields(item) {
  const waste = Number(item.waste_percent ?? 0);
  return {
    name: item.name,
    buyPrice: String(Number(item.purchase_price)),
    buyQty: String(Number(item.purchase_quantity)),
    buyUnit: item.purchase_unit,
    wastePercent: waste > 0 ? String(waste) : '',
    // Made from one of the person's own recipes
    ...(item.made ? { recipeId: item.made.recipeId } : {}),
  };
}

/** True when the row's purchase details equal the Library item's. */
export function sameAsLibrary(item, row) {
  return (
    Number(item.purchase_price) === parsePositive(row.buyPrice)
    && Number(item.purchase_quantity) === parsePositive(decimalQuantity(row.buyQty))
    && item.purchase_unit === row.buyUnit
    && Number(item.waste_percent ?? 0) === (parseDecimal(row.wastePercent) || 0)
  );
}

// ---- Loose matching, same as the app's lib/suggestIngredients.js ----

export function normalizeIngredientName(name) {
  return String(name ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function stripDescriptorWords(name) {
  return normalizeIngredientName(name)
    .replace(/^(all[- ]purpose|unsalted|salted|fresh|dried|ground|whole|plain|organic|raw)\s+/g, '')
    .replace(/\s+(powder|extract|fillets?|breasts?|thighs?|chips?)$/g, '')
    .trim();
}

/** Exact or light fuzzy match (flour ↔ all-purpose flour), same as the app. */
export function namesLooselyMatch(a, b) {
  const na = normalizeIngredientName(a);
  const nb = normalizeIngredientName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const sa = stripDescriptorWords(na);
  const sb = stripDescriptorWords(nb);
  if (!sa || !sb) return false;
  if (sa === sb) return true;
  const shorter = sa.length <= sb.length ? sa : sb;
  const longer = sa.length <= sb.length ? sb : sa;
  if (shorter.length < 3) return false;
  return longer.startsWith(`${shorter} `) || longer.endsWith(` ${shorter}`) || longer.includes(` ${shorter} `);
}

export function findLibraryMatch(name, library) {
  const key = normalizeIngredientName(name);
  return (library ?? []).find((item) => normalizeIngredientName(item.name) === key)
    ?? (library ?? []).find((item) => namesLooselyMatch(name, item.name))
    ?? null;
}
