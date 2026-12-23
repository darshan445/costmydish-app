// Nutrition work of a visitor without an account. "Save this free" keeps it in this browser until the dish is saved in the
// new account; the dish's nutrition page then starts from it. The same record carries a recipe from the calculator to the label page.

import { unitFamily } from './food-cost.js';
import { nameKey } from './library-match.js';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const SAVE_KEY = 'cmd-pending-nutrition:v1';
export const LABEL_KEY = 'cmd-nutrition-to-label:v1';

const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const text = (value, max = 200) => (typeof value === 'string' ? value.slice(0, max) : '');

/** Ingredient rows from browser storage: { id, name, amount, unit }, all text. */
export const ingredientRows = (rows) => (Array.isArray(rows) ? rows.slice(0, 100) : []).map(object).map((row, index) => ({ id: `kept-${index}`, name: text(row.name, 120), amount: text(row.amount, 20), unit: unitFamily(row.unit) ? row.unit : 'g' }));

export function parseWork(raw, now = Date.now()) {
  try {
    const work = JSON.parse(raw);
    const age = now - Number(work?.savedAt);
    if (work?.v !== 1 || !(age <= MAX_AGE_MS)) return null;
    return { name: text(work.name), rows: ingredientRows(work.rows), servings: text(work.servings, 20), finished: text(work.finished, 20), finishedUnit: text(work.finishedUnit, 5) || 'g', names: Array.isArray(work.names) ? work.names.filter((name) => typeof name === 'string') : [], choices: object(work.choices), label: object(work.label) };
  } catch {
    return null;
  }
}

export function keepWork(key, work) {
  try {
    (key === LABEL_KEY ? window.sessionStorage : window.localStorage).setItem(key, JSON.stringify({ ...work, v: 1, savedAt: Date.now() }));
  } catch {
    // Private mode or full storage: the recipe has to be typed again
  }
}

export function readWork(key) {
  try {
    return parseWork((key === LABEL_KEY ? window.sessionStorage : window.localStorage).getItem(key));
  } catch {
    return null;
  }
}

export function dropWork(key) {
  try {
    (key === LABEL_KEY ? window.sessionStorage : window.localStorage).removeItem(key);
  } catch {
    // Nothing to remove
  }
}

/** The kept work turned into a saved dish's terms, or null when it belongs to another recipe. lines: linesFromDish(dish). */
export function workForDish(work, lines) {
  if (!work) return null;
  // The dish may have been named only when it was saved, so the ingredients decide
  const shared = new Set(lines.map((line) => nameKey(line.name)).filter((name) => work.names.includes(name)));
  if (shared.size === 0 || shared.size < work.names.length * 0.6) return null;
  const choices = Object.fromEntries(lines.flatMap((line) => (work.choices[nameKey(line.name)] ? [[line.key, work.choices[nameKey(line.name)]]] : [])));
  return { ...work, choices };
}
