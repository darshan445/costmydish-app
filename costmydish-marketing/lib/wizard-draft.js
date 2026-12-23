// The new dish a signed-in user is working on at /dashboard/calculate, kept in this browser
// (one per user) so a reload, a closed tab or the next sign-in picks up where they left off.
// Web only: the app's food_cost_drafts rows point at Library ingredient ids, which a web dish
// doesn't have until it is saved, so the two formats can't be shared.

import { hasExtras, normalizeExtras } from './full-cost.js';
import { isNotCosted } from './recipe-paste.js';

const KEY_PREFIX = 'cmd-wizard-draft:';
const VERSION = 1;
export const WIZARD_DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const DISH_FIELDS = ['name', 'yieldQty', 'yieldUnit', 'targetPercent', 'sellingPrice'];
const ROW_FIELDS = ['name', 'buyPrice', 'buyQty', 'buyUnit', 'useQty', 'useUnit', 'wastePercent'];

function text(value) {
  return typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

function pick(source, fields) {
  return Object.fromEntries(fields.map((field) => [field, text(source?.[field])]));
}

/** The dish in the calculator's `initial` shape, with only known string fields. */
export function normalizeWizardDish(dish) {
  const ingredients = Array.isArray(dish?.ingredients) ? dish.ingredients : [];
  const unread = (Array.isArray(dish?.unread) ? dish.unread : [])
    .filter((line) => text(line?.text).trim()).map((line) => pick(line, ['text', 'reason']));
  return {
    ...pick(dish, DISH_FIELDS),
    ingredients: ingredients.filter((row) => row && typeof row === 'object')
      // said: the recipe's own words for a pasted ingredient · priceFrom 'estimate': not the user's own price yet · unsure: the reading still needs a look
      .map((row) => ({
        ...pick(row, ROW_FIELDS), ...(text(row.said) ? { said: row.said } : {}), ...(row.priceFrom === 'estimate' ? { priceFrom: 'estimate' } : {}), ...(row.unsure === true ? { unsure: true } : {}),
      })),
    // Pasted lines still to fix or skip, and packaging, labour and overhead: only when there are any
    ...(unread.length ? { unread } : {}),
    ...(hasExtras(dish?.extras) ? { extras: normalizeExtras(dish.extras) } : {}),
  };
}

/** Nothing worth keeping: no name, yield, price or started ingredient. */
export function isEmptyWizardDish(dish) {
  const d = normalizeWizardDish(dish);
  const started = d.ingredients.some((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim());
  return !(d.name.trim() || d.yieldQty.trim() || d.sellingPrice.trim() || started || d.unread || d.extras);
}

export function serializeWizardDraft(dish, now = Date.now()) {
  return JSON.stringify({ v: VERSION, savedAt: now, dish: normalizeWizardDish(dish) });
}

/** Returns { dish, savedAt } or null when the stored value is missing, unreadable, old or empty. */
export function parseWizardDraft(raw, now = Date.now()) {
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const savedAt = Number(parsed?.savedAt);
  if (parsed?.v !== VERSION || !Number.isFinite(savedAt) || now - savedAt > WIZARD_DRAFT_MAX_AGE_MS) return null;
  const dish = normalizeWizardDish(parsed.dish);
  if (isEmptyWizardDish(dish)) return null;
  return { dish, savedAt };
}

const keyFor = (userId) => `${KEY_PREFIX}${userId}`;

export function readWizardDraft(userId) {
  try {
    return parseWizardDraft(window.localStorage.getItem(keyFor(userId)));
  } catch {
    return null;
  }
}

/** Stores the dish, or removes the draft when there is nothing in it. Returns false if storage failed. */
export function writeWizardDraft(userId, dish) {
  try {
    if (isEmptyWizardDish(dish)) window.localStorage.removeItem(keyFor(userId));
    else window.localStorage.setItem(keyFor(userId), serializeWizardDraft(dish));
    return true;
  } catch {
    return false;
  }
}

export function clearWizardDraft(userId) {
  try {
    window.localStorage.removeItem(keyFor(userId));
  } catch {
    // Nothing to clear
  }
}

// ---- Ingredients left out of a saved dish because they had no price yet ----
// The database needs a price for every ingredient, so they wait in this browser for the next edit.

const leftoverKey = (userId, recipeId) => `cmd-dish-leftovers:${userId}:${recipeId}`;

/** { ingredients, unread } still to finish for this dish; removes the record when both are empty. */
export function writeLeftovers(userId, recipeId, { ingredients = [], unread = [] }) {
  try {
    const key = leftoverKey(userId, recipeId);
    if (ingredients.length + unread.length === 0) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, serializeWizardDraft({ ingredients, unread }));
  } catch {
    // Storage unavailable: the save panel already said they are not part of the saved dish
  }
}

/** How many of them make the saved cost too low. "Salt to taste" doesn't count. */
export const leftoverCount = ({ ingredients, unread }) => ingredients.length + unread.filter((line) => !isNotCosted(line)).length;

export function readLeftovers(userId, recipeId) {
  try {
    const { ingredients = [], unread = [] } = parseWizardDraft(window.localStorage.getItem(leftoverKey(userId, recipeId)))?.dish ?? {};
    return { ingredients, unread };
  } catch {
    return { ingredients: [], unread: [] };
  }
}
