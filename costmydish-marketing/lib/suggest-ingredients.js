'use client';

// Web port of the app's lib/suggestIngredients.js. Calls the same Supabase Edge Function
// (suggest-ingredients, which holds the OpenAI key) with the signed-in user's session, and keeps
// the app's rule: the first list for a dish name is fetched once and stored; later taps only offer
// names from that stored list that are not on the dish yet. Available on every plan, as in the app.

import { findLibraryMatch, namesLooselyMatch, normalizeIngredientName } from '@/lib/library-match';

export { findLibraryMatch, namesLooselyMatch, normalizeIngredientName };

const MAX_LIBRARY_HINTS = 80;
const STORAGE_PREFIX = 'suggest_ingredients_v1:';

function uniqueCleanNames(names) {
  const out = [];
  for (const raw of names ?? []) {
    const cleaned = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!cleaned || out.some((name) => namesLooselyMatch(name, cleaned))) continue;
    out.push(cleaned);
  }
  return out;
}

function missingFromList(names, existingNames) {
  const onDish = (existingNames ?? []).filter(Boolean);
  return uniqueCleanNames(names).filter((name) => !onDish.some((existing) => namesLooselyMatch(name, existing)));
}

export function browserRegion() {
  try {
    const locale = new Intl.Locale(navigator.language || 'en-US');
    const region = locale.maximize().region;
    if (region && /^[A-Z]{2}$/.test(region)) return region;
  } catch {
    // fall through
  }
  return 'US';
}

function storageKey(userId, dishName, region) {
  return `${STORAGE_PREFIX}${userId || 'anon'}:${region}:${normalizeIngredientName(dishName)}`;
}

function loadStored(key) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    const names = uniqueCleanNames(parsed?.names);
    return names.length ? names : null;
  } catch {
    return null;
  }
}

function saveStored(key, names) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ names: uniqueCleanNames(names), saved_at: new Date().toISOString() }));
  } catch {
    // Storage unavailable: the list still works for this visit
  }
}

/** True when this dish already has a stored list with names not on the dish ("Add from suggestions"). */
export function hasMoreStoredSuggestions({ userId, dishName, existingNames }) {
  const trimmed = String(dishName ?? '').trim();
  if (trimmed.length < 2) return false;
  const stored = loadStored(storageKey(userId, trimmed, browserRegion()));
  return Boolean(stored && missingFromList(stored, existingNames).length);
}

async function fetchFromFunction({ dishName, currency, unitSystem, libraryNames }) {
  // Loaded when it is needed: the public calculators share this form and must stay light
  const { getSupabase } = await import('@/lib/supabase');
  const { data, error } = await getSupabase().functions.invoke('suggest-ingredients', {
    body: {
      dish_name: dishName,
      category: null,
      region: browserRegion(),
      currency: currency || null,
      unit_system: unitSystem === 'imperial' ? 'imperial' : 'metric',
      language: (navigator.language || 'en').split('-')[0],
      mode: 'fill',
      existing_names: [],
      library_names: (libraryNames ?? []).filter(Boolean).slice(0, MAX_LIBRARY_HINTS),
    },
  });
  if (error) {
    let message = 'Could not suggest ingredients. Please try again.';
    try {
      const body = typeof error.context?.json === 'function' ? await error.context.json() : data;
      if (body?.error) message = String(body.error);
    } catch {
      // keep the default message
    }
    return { error: message };
  }
  if (data?.error && !data?.exhausted) return { error: String(data.error) };
  const names = uniqueCleanNames(data?.names);
  if (!names.length) return { error: 'No ingredient suggestions for that recipe. Try a clearer name.' };
  return { names };
}

/**
 * @returns {Promise<{ names: string[], exhausted?: boolean, fromStorage?: boolean } | { error: string }>}
 */
export async function resolveSuggestedIngredientNames({ userId, dishName, currency, unitSystem, existingNames = [], libraryNames = [] }) {
  const trimmed = String(dishName ?? '').replace(/\s+/g, ' ').trim();
  if (trimmed.length < 2) return { error: 'Enter a recipe name first so we can suggest ingredients.' };
  const key = storageKey(userId, trimmed, browserRegion());
  const stored = loadStored(key);
  if (stored) {
    const missing = missingFromList(stored, existingNames);
    return { names: missing, exhausted: missing.length === 0, fromStorage: true };
  }
  try {
    const result = await fetchFromFunction({ dishName: trimmed, currency, unitSystem, libraryNames });
    if (result.error) return result;
    saveStored(key, result.names);
    const missing = missingFromList(result.names, existingNames);
    return { names: missing, exhausted: missing.length === 0, fromStorage: false };
  } catch (error) {
    return { error: error?.message ?? 'Could not suggest ingredients. Please try again.' };
  }
}
