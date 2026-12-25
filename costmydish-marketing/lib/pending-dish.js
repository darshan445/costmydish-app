// The dish a signed-out visitor asked to save on a public calculator ("Save this free"),
// as stored in this browser while they sign up. Pure functions only, so they can be tested in Node;
// lib/dish-draft.js does the localStorage side.

import { SELLING_UNITS, UNIT_OPTIONS, dishSummary, sellingUnitWord } from './food-cost.js';
import { rowCost } from './dish-rows.js';
import { hasExtras, normalizeExtras, profitGoal } from './full-cost.js';

export const PENDING_DISH_VERSION = 1;
export const PENDING_DISH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const KNOWN_UNITS = new Set(UNIT_OPTIONS.flatMap((group) => group.units.map(([value]) => value)));
const KNOWN_SELLING_UNITS = new Set(SELLING_UNITS.map(([value]) => value));
const ROW_FIELDS = ['name', 'buyPrice', 'buyQty', 'buyUnit', 'useQty', 'useUnit', 'wastePercent'];

function text(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/** A unit the dashboard's unit pickers offer, or '' so the user picks it instead of us guessing. */
export function dashboardUnit(unit) {
  const value = text(unit).trim();
  return KNOWN_UNITS.has(value) ? value : '';
}

/**
 * The dish in the calculator's `initial` shape, with only known string fields. Ingredient units the
 * dashboard doesn't offer are left empty; an unknown yield unit falls back to the calculator default.
 */
export function normalizePendingDish(dish) {
  const ingredients = Array.isArray(dish?.ingredients) ? dish.ingredients : [];
  const yieldUnit = text(dish?.yieldUnit).trim();
  return {
    name: text(dish?.name),
    yieldQty: text(dish?.yieldQty),
    yieldUnit: KNOWN_SELLING_UNITS.has(yieldUnit) ? yieldUnit : 'piece',
    targetPercent: text(dish?.targetPercent),
    sellingPrice: text(dish?.sellingPrice),
    ...(hasExtras(dish?.extras) || profitGoal(dish?.extras) ? { extras: normalizeExtras(dish.extras) } : {}),
    ingredients: ingredients
      .filter((row) => row && typeof row === 'object')
      .map((row) => {
        const clean = Object.fromEntries(ROW_FIELDS.map((field) => [field, text(row[field])]));
        return { ...clean, buyUnit: dashboardUnit(clean.buyUnit), useUnit: dashboardUnit(clean.useUnit) };
      }),
  };
}

/** Ingredients with a name and everything needed to cost them. */
export function costedIngredients(dish) {
  return (dish?.ingredients ?? []).filter((row) => text(row.name).trim() && rowCost(row).cost != null);
}

/** Worth offering "Save this free": it has a name or at least one costed ingredient. */
export function hasSaveableStart(dish) {
  return Boolean(text(dish?.name).trim()) || costedIngredients(dish).length > 0;
}

/**
 * Numbers for the sign-up summary card, from the same maths as the calculator:
 * { name, ingredientCount, totalCost, costPerUnit, unitWord }. costPerUnit is null when nothing is costed.
 */
export function pendingDishSummary(dish) {
  const d = normalizePendingDish(dish);
  const costed = costedIngredients(d);
  const totalCost = costed.reduce((sum, row) => sum + rowCost(row).cost, 0);
  const summary = dishSummary({ totalCost, quantityMade: d.yieldQty, targetPercent: d.targetPercent || '30', sellingPrice: '' });
  return {
    name: d.name.trim(),
    ingredientCount: d.ingredients.filter((row) => row.name.trim()).length,
    totalCost,
    costPerUnit: totalCost > 0 ? summary.costPerUnit : null,
    unitWord: sellingUnitWord(d.yieldUnit),
  };
}

/** The stored record: versioned, with the page it came from. */
export function serializePendingDish({ dish, currencyCode, fromPath, source = 'calculator' }, now = Date.now()) {
  return JSON.stringify({
    v: PENDING_DISH_VERSION,
    savedAt: now,
    dish: normalizePendingDish(dish),
    currencyCode: text(currencyCode),
    fromPath: text(fromPath),
    source: text(source) || 'calculator',
  });
}

/**
 * source: 'calculator' (the visitor's own dish) or 'example' (a pricing guide's example recipe).
 * Returns { dish, currencyCode, fromPath, source, savedAt } or null when the value is
 * missing, unreadable, too old or has no ingredients. Also reads the unversioned record the site
 * stored before (key cmd-dish-draft), so a dish saved just before a deploy isn't lost.
 */
export function parsePendingDish(raw, now = Date.now()) {
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  if (parsed.v != null && parsed.v !== PENDING_DISH_VERSION) return null;
  const savedAt = Number(parsed.savedAt);
  if (!Number.isFinite(savedAt) || now - savedAt > PENDING_DISH_MAX_AGE_MS) return null;
  if (!Array.isArray(parsed.dish?.ingredients)) return null;
  const dish = normalizePendingDish(parsed.dish);
  if (!hasSaveableStart(dish)) return null;
  return {
    dish,
    currencyCode: text(parsed.currencyCode),
    fromPath: text(parsed.fromPath),
    source: parsed.source === 'example' || parsed.autoSave === false ? 'example' : 'calculator',
    savedAt,
  };
}
