import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { supabase } from './supabase';
import { getDeviceRegion } from '../utils/localeCurrency';

const MAX_LIBRARY_HINTS = 80;
const STORAGE_PREFIX = 'suggest_ingredients_v1:';

/** Normalize for matching library / dish rows. */
export function normalizeIngredientName(name) {
  return String(name ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function stripDescriptorWords(name) {
  return normalizeIngredientName(name)
    .replace(/^(all[- ]purpose|unsalted|salted|fresh|dried|ground|whole|plain|organic|raw)\s+/g, '')
    .replace(/\s+(powder|extract|fillets?|breasts?|thighs?|chips?)$/g, '')
    .trim();
}

/** Exact or light fuzzy match (flour ↔ all-purpose flour). */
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
  if (longer === shorter) return true;
  if (longer.startsWith(`${shorter} `) || longer.endsWith(` ${shorter}`)) return true;
  if (longer.includes(` ${shorter} `)) return true;
  return false;
}

export function findLibraryMatch(name, libraryIngredients, usedIds = new Set()) {
  const list = libraryIngredients ?? [];
  const key = normalizeIngredientName(name);

  for (const ing of list) {
    if (!ing?.id || usedIds.has(ing.id)) continue;
    if (normalizeIngredientName(ing.name) === key) return ing;
  }

  for (const ing of list) {
    if (!ing?.id || usedIds.has(ing.id)) continue;
    if (namesLooselyMatch(name, ing.name)) return ing;
  }

  return null;
}

function uniqueCleanNames(names) {
  const out = [];
  for (const raw of names ?? []) {
    const cleaned = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    if (out.some((n) => namesLooselyMatch(n, cleaned))) continue;
    out.push(cleaned);
  }
  return out;
}

/** Names from the stored first list that are not currently on the dish. */
export function missingFromStoredList(storedNames, existingNames) {
  const onDish = (existingNames ?? []).filter(Boolean);
  return uniqueCleanNames(storedNames).filter((name) => (
    !onDish.some((onDishName) => namesLooselyMatch(name, onDishName))
  ));
}

export function suggestionListStorageKey({ userId, dishName, region }) {
  const dish = normalizeIngredientName(dishName);
  const uid = userId || 'anon';
  const reg = (region || getDeviceRegion() || 'XX').toUpperCase();
  return `${STORAGE_PREFIX}${uid}:${reg}:${dish}`;
}

export async function loadStoredSuggestionList(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const names = uniqueCleanNames(parsed?.names);
    return names.length > 0 ? names : null;
  } catch (_) {
    return null;
  }
}

export async function saveStoredSuggestionList(key, names) {
  const cleaned = uniqueCleanNames(names);
  if (cleaned.length === 0) return cleaned;
  try {
    await AsyncStorage.setItem(key, JSON.stringify({
      names: cleaned,
      saved_at: new Date().toISOString(),
    }));
  } catch (_) {
    // Storage full / unavailable — still return the list for this session
  }
  return cleaned;
}

async function fetchFromApi({
  dishName,
  category,
  currency,
  unitSystem,
  libraryNames = [],
}) {
  let language = null;
  try {
    language = getLocales()[0]?.languageCode ?? null;
  } catch (_) {
    language = null;
  }

  const { data, error } = await supabase.functions.invoke('suggest-ingredients', {
    body: {
      dish_name: dishName,
      category: category || null,
      region: getDeviceRegion(),
      currency: currency || null,
      unit_system: unitSystem === 'imperial' ? 'imperial' : 'metric',
      language,
      mode: 'fill',
      existing_names: [],
      library_names: (libraryNames ?? []).filter(Boolean).slice(0, MAX_LIBRARY_HINTS),
    },
  });

  if (error) {
    let message = 'Could not suggest ingredients. Please try again.';
    try {
      const body = typeof error.context?.json === 'function'
        ? await error.context.json()
        : data;
      if (body?.error) message = String(body.error);
    } catch (_) {
      if (typeof error.message === 'string' && error.message.trim()
        && !error.message.includes('non-2xx')) {
        message = error.message;
      }
    }
    return { error: message };
  }

  if (data?.error && !data?.exhausted) {
    return { error: String(data.error) };
  }

  const names = uniqueCleanNames(data?.names);
  if (names.length === 0) {
    return { error: 'No ingredient suggestions for that dish. Try a clearer name.' };
  }

  return { names };
}

/**
 * First Auto-fill for a dish calls the API once and stores that list forever (per user+region+dish name).
 * Later taps only return names from that stored list that are missing on the dish — no API.
 *
 * @returns {{ names: string[], fromStorage?: boolean, exhausted?: boolean } | { error: string }}
 */
export async function resolveSuggestedIngredientNames({
  userId,
  dishName,
  category,
  currency,
  unitSystem,
  existingNames = [],
  libraryNames = [],
}) {
  const trimmed = String(dishName ?? '').replace(/\s+/g, ' ').trim();
  if (trimmed.length < 2) {
    return { error: 'Enter a dish name first.' };
  }

  const key = suggestionListStorageKey({
    userId,
    dishName: trimmed,
    region: getDeviceRegion(),
  });

  const stored = await loadStoredSuggestionList(key);
  if (stored) {
    const missing = missingFromStoredList(stored, existingNames);
    if (missing.length === 0) {
      return { names: [], exhausted: true, fromStorage: true };
    }
    return { names: missing, fromStorage: true, exhausted: false };
  }

  try {
    const result = await fetchFromApi({
      dishName: trimmed,
      category,
      currency,
      unitSystem,
      libraryNames,
    });
    if (result.error) return { error: result.error };

    await saveStoredSuggestionList(key, result.names);
    const missing = missingFromStoredList(result.names, existingNames);
    if (missing.length === 0) {
      return { names: [], exhausted: true, fromStorage: false };
    }
    return { names: missing, fromStorage: false, exhausted: false };
  } catch (e) {
    return { error: e?.message ?? 'Could not suggest ingredients. Please try again.' };
  }
}

/**
 * Split selected suggestion names into library matches and brand-new names.
 * Uses exact + light fuzzy matching against the library.
 */
export function partitionSuggestedNames(selectedNames, {
  libraryIngredients,
  dishIngredientIds,
  dishNames = [],
}) {
  const onDish = new Set((dishIngredientIds ?? []).filter(Boolean));
  const namesOnDish = (dishNames ?? []).filter(Boolean);
  const usedLibraryIds = new Set(onDish);
  const libraryIds = [];
  const newNames = [];
  const seen = new Set();

  for (const raw of selectedNames ?? []) {
    const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
    const key = normalizeIngredientName(name);
    if (!key || seen.has(key)) continue;

    if (namesOnDish.some((onDishName) => namesLooselyMatch(name, onDishName))) {
      continue;
    }
    seen.add(key);

    const match = findLibraryMatch(name, libraryIngredients, usedLibraryIds);
    if (match) {
      usedLibraryIds.add(match.id);
      libraryIds.push(match.id);
      continue;
    }
    newNames.push(name);
  }

  return { libraryIds, newNames };
}
