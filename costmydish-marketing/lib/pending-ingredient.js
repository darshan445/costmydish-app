// One pack price a visitor asked to save on /unit-price-calculator. It waits in this browser; the Library opens it in the
// "Add to library" form, where they check it and save.

import { NAME_MAX_LENGTH, UNIT_OPTIONS } from './food-cost.js';

const KEY = 'cmd-pending-ingredient:v1';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const LIBRARY_ADD_PATH = '/dashboard/library?add=kept';
const UNITS = new Set(UNIT_OPTIONS.flatMap((group) => group.units.map(([value]) => value)));
const positive = (value) => Number.isFinite(value) && value > 0;

export function parseIngredient(raw, now = Date.now()) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.v !== 1 || !(now - Number(saved.savedAt) <= MAX_AGE_MS)) return null;
    if (!positive(saved.price) || !positive(saved.quantity) || !UNITS.has(saved.unit)) return null;
    return {
      name: typeof saved.name === 'string' ? saved.name.trim().slice(0, NAME_MAX_LENGTH) : '',
      price: saved.price,
      quantity: saved.quantity,
      unit: saved.unit,
      currency: typeof saved.currency === 'string' ? saved.currency : '',
    };
  } catch {
    return null;
  }
}

/** ingredient: { name, price, quantity, unit, currency } with numbers for price and quantity. */
export function keepIngredient(ingredient) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...ingredient, v: 1, savedAt: Date.now() }));
  } catch {
    // Private mode or full storage: the form opens empty
  }
}

export function readIngredient() {
  try {
    return parseIngredient(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function dropIngredient() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to remove
  }
}
