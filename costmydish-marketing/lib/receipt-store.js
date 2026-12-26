'use client';

// The website's calls for receipt scanning. Prices are saved with the same functions as the Library's own form.

import { DashboardError, addIngredient, loadLibrary, updateIngredient } from '@/lib/dashboard-data';
import { nameKey } from '@/lib/library-match';
import { loadPackaging, savePackaging } from '@/lib/packaging-store';
import { alreadySaved, newIngredient, readAllowance } from '@/lib/receipt';
import { getSupabase } from '@/lib/supabase';

// The server stops after 90 seconds
const TIMEOUT_MS = 110_000;
const FAILED = 'Couldn’t read the receipt. Check your connection and try again.';

/** How many scans are left, or null when that isn't known (scanning still works then). */
export async function loadAllowance() {
  const { data, error } = await getSupabase().rpc('my_receipt_scan_allowance');
  return error ? null : readAllowance(data);
}

/** { result, allowance } or { error: { code, message }, allowance }. code 'cancelled' when signal stopped it. */
export async function scanReceipt(files, signal) {
  const { data, error } = await getSupabase().functions.invoke('scan-receipt', {
    body: { files: files.map(({ type, data: content }) => ({ type, data: content })) }, signal, timeout: TIMEOUT_MS,
  });
  if (signal.aborted) return { error: { code: 'cancelled', message: '' }, allowance: null };
  if (!error && Array.isArray(data?.items) && data.items.length) return { result: data, allowance: readAllowance(data.allowance) };
  let body = null;
  try {
    body = await error?.context?.json?.();
  } catch {
    // Not from the function itself: no connection, or a page from something in between
  }
  return { error: { code: body?.code ?? 'connection', message: body?.error ? String(body.error) : FAILED }, allowance: readAllowance(body?.allowance) };
}

/**
 * Saves the checked rows one by one; one that fails doesn't stop the rest. Saving again is safe: an update writes the same
 * values, and a new ingredient that got in on an earlier try is recognised instead of added twice.
 * Boxes and bags go to Packaging the same way, and recipes that use them follow.
 * Returns { library, packaging, results: { row id: { id } | { error, code } } }; packaging null when it couldn't be loaded again.
 */
export async function saveReceiptRows(userId, states, onProgress) {
  const { items } = await loadLibrary(userId);
  const results = {};
  for (const [index, state] of states.entries()) {
    onProgress(index + 1);
    const { row } = state;
    if (row.action === 'packaging') {
      try {
        if (state.status !== 'same') await savePackaging(userId, row.packagingId, state.values);
        results[row.id] = { id: row.packagingId, packagingName: nameKey(state.values.name) };
      } catch (error) {
        results[row.id] = { error: error.message, code: 'failed' };
      }
      continue;
    }
    try {
      if (row.action === 'new') {
        const twin = items.find((item) => nameKey(item.name) === nameKey(row.name));
        if (twin && !alreadySaved(twin, state.values)) throw new DashboardError('duplicate', `“${twin.name}” is already in your ingredients. Pick it to update its price.`);
        if (!twin) await addIngredient(userId, newIngredient(state));
        results[row.id] = { id: twin?.id ?? null, name: nameKey(row.name) };
      } else {
        const item = items.find((entry) => entry.id === row.libraryId);
        if (!item) throw new DashboardError('not_found', 'This ingredient is no longer in your ingredients.');
        // The name only goes into the error text
        if (state.status !== 'same') await updateIngredient(row.libraryId, state.values);
        results[row.id] = { id: row.libraryId };
      }
    } catch (error) {
      results[row.id] = { error: error instanceof DashboardError ? error.message : 'Couldn’t save this one. Check your connection.', code: error?.code ?? 'failed' };
    }
  }
  const library = await loadLibrary(userId).catch(() => null);
  const packaging = states.some(({ row }) => row.action === 'packaging') ? await loadPackaging().catch(() => null) : null;
  for (const result of Object.values(results)) {
    if (result.packagingName) result.id ??= packaging?.find((item) => nameKey(item.name) === result.packagingName)?.id ?? null;
    else if (result.id === null) result.id = library?.items.find((item) => nameKey(item.name) === result.name)?.id ?? null;
  }
  // The answer to a save can get lost after it worked: then the new ingredient is there already
  for (const state of states) {
    if (state.row.action !== 'new' || !results[state.row.id].error) continue;
    const twin = library?.items.find((item) => nameKey(item.name) === nameKey(state.row.name));
    if (twin && alreadySaved(twin, state.values)) results[state.row.id] = { id: twin.id };
  }
  return { library, packaging, results };
}

// ---- A receipt being checked. Kept in this tab, so a reload doesn't cost another scan. ----

const key = (userId) => `cmd-receipt:v1:${userId}`;

export function readReview(userId) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key(userId)));
    return Array.isArray(saved?.rows) && saved.rows.length ? saved : null;
  } catch {
    return null;
  }
}

export function writeReview(userId, review) {
  try {
    if (review) window.sessionStorage.setItem(key(userId), JSON.stringify(review));
    else window.sessionStorage.removeItem(key(userId));
  } catch {
    // No storage: the review still works until the page is closed
  }
}
