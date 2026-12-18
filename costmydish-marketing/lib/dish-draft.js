'use client';

// A dish a signed-out visitor asked to save on a public calculator (or a pricing guide's example
// recipe). It waits in this browser while they sign up or sign in, then /dashboard/calculate
// opens it for them to check and save. The format lives in lib/pending-dish.js.

import { parsePendingDish, serializePendingDish } from '@/lib/pending-dish';

const DRAFT_KEY = 'cmd-pending-dish:v1';
// Unversioned key used before; still read once so a dish stored just before a deploy isn't lost
const LEGACY_KEY = 'cmd-dish-draft';

/** options.source: 'calculator' (default) or 'example' (a pricing guide's example recipe to edit). */
export function saveDishDraft(dish, currencyCode, fromPath, { source = 'calculator' } = {}) {
  try {
    window.localStorage.setItem(DRAFT_KEY, serializePendingDish({ dish, currencyCode, fromPath, source }));
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Private mode or full storage: the dish just won't be waiting after sign-up
  }
}

/** Returns { dish, currencyCode, fromPath, source, savedAt } or null when there is no recent, usable draft. */
export function readDishDraft() {
  try {
    return parsePendingDish(window.localStorage.getItem(DRAFT_KEY)) ?? parsePendingDish(window.localStorage.getItem(LEGACY_KEY));
  } catch {
    return null;
  }
}

export function clearDishDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
    window.localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Nothing to clear
  }
}
