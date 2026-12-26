// The new dish a signed-in user is working on at /dashboard/calculate, kept in this browser
// (one per user) so a reload, a closed tab or the next sign-in picks up where they left off.
// Web only: the app's food_cost_drafts rows point at Library ingredient ids, which a web dish
// doesn't have until it is saved, so the two formats can't be shared.

import { keepsExtras, normalizeExtras } from './full-cost.js';
import { MAX_STEPS_TEXT } from './steps.js';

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
  return {
    ...pick(dish, DISH_FIELDS),
    ...(keepsExtras(dish?.extras) ? { extras: normalizeExtras(dish.extras) } : {}),
    ...(text(dish?.steps).trim() ? { steps: text(dish.steps).slice(0, MAX_STEPS_TEXT) } : {}),
    ingredients: ingredients.filter((row) => row && typeof row === 'object').map((row) => ({ ...pick(row, ROW_FIELDS), ...(text(row.pasted) ? { pasted: text(row.pasted).slice(0, 300) } : {}), ...(text(row.recipeId) ? { recipeId: text(row.recipeId).slice(0, 100) } : {}) })),
  };
}

/** Nothing worth keeping: no name, yield, price or started ingredient. */
export function isEmptyWizardDish(dish) {
  const d = normalizeWizardDish(dish);
  const started = d.ingredients.some((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim());
  return !(d.name.trim() || d.yieldQty.trim() || d.sellingPrice.trim() || started);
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
