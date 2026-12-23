// A recipe carried from one public tool to the next in the same tab ("See calories and macros" on the recipe converter).

import { ingredientRows } from './pending-nutrition.js';

const KEY = 'cmd-recipe-handoff:v2';
const MAX_AGE_MS = 30 * 60 * 1000;
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

export function parseHandoff(raw, now = Date.now()) {
  try {
    const saved = JSON.parse(raw);
    const rows = ingredientRows(saved?.rows).filter((row) => row.name.trim());
    if (!(now - Number(saved?.savedAt) <= MAX_AGE_MS) || !rows.length) return null;
    return { name: text(saved.name, 80), rows, servings: text(saved.servings, 20) };
  } catch {
    return null;
  }
}

/** recipe: { name, rows: [{ name, amount, unit }], servings } */
export function handOffRecipe(recipe) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ ...recipe, savedAt: Date.now() }));
  } catch {
    // Private mode: the next tool opens with its example
  }
}

/** The recipe waiting for this page, once. */
export function takeRecipe() {
  try {
    const recipe = parseHandoff(window.sessionStorage.getItem(KEY));
    window.sessionStorage.removeItem(KEY);
    return recipe;
  } catch {
    return null;
  }
}
