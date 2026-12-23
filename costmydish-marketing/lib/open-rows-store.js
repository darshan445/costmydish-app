'use client';

// Keeps the open rows of a dish (lib/open-rows.js) in the account. They are written to this browser first and leave it
// once the account has them, so a failed request loses nothing: the next time the dish is opened it is tried again.

import { getSupabase } from './supabase';
import { toOpenRows } from './open-rows';
import { readLeftovers, writeLeftovers } from './wizard-draft';

const keyFor = (userId, recipeId) => `cmd-open-rows:${userId}:${recipeId}`;

/** Rows this browser still has to send, or null. [] means: they were all finished. */
function readLocal(userId, recipeId) {
  try {
    const kept = JSON.parse(window.localStorage.getItem(keyFor(userId, recipeId)));
    if (Array.isArray(kept?.rows)) return kept.rows;
  } catch {
    // Unreadable or no storage: nothing to send
  }
  // Kept by an earlier version of this page
  const older = toOpenRows(readLeftovers(userId, recipeId));
  return older.length ? older : null;
}

export function clearLocalOpenRows(userId, recipeId) {
  try {
    window.localStorage.removeItem(keyFor(userId, recipeId));
  } catch {
    // Nothing to clear
  }
  writeLeftovers(userId, recipeId, {});
}

async function send(recipeId, userId, rows) {
  const table = getSupabase().from('recipe_open_rows');
  const { error } = rows.length
    ? await table.upsert({ recipe_id: recipeId, user_id: userId, rows }, { onConflict: 'recipe_id' })
    : await table.delete().eq('recipe_id', recipeId);
  if (error) throw error;
}

/** Saves what is left open after the dish itself was saved. Returns false when only this browser has it for now. */
export async function saveOpenRows(userId, recipeId, left) {
  const rows = toOpenRows(left);
  let kept = true;
  try {
    window.localStorage.setItem(keyFor(userId, recipeId), JSON.stringify({ rows }));
  } catch {
    kept = false;
  }
  try {
    await send(recipeId, userId, rows);
    clearLocalOpenRows(userId, recipeId);
    return true;
  } catch (error) {
    if (!kept) throw error;
    return false;
  }
}

async function currentUserId() {
  const { data } = await getSupabase().auth.getSession();
  return data.session?.user?.id ?? null;
}

/** { rows, local, failed } of one dish. local: only this browser has them. Rows still waiting here are sent first. */
export async function loadOpenRows(recipeId) {
  const userId = await currentUserId();
  const waiting = readLocal(userId, recipeId);
  if (waiting) {
    try {
      await send(recipeId, userId, waiting);
      clearLocalOpenRows(userId, recipeId);
      return { rows: waiting, local: false, failed: false };
    } catch {
      return { rows: waiting, local: true, failed: false };
    }
  }
  const { data, error } = await getSupabase().from('recipe_open_rows').select('rows').eq('recipe_id', recipeId).maybeSingle();
  return { rows: data?.rows ?? [], local: false, failed: Boolean(error) };
}

/** Function from a dish id to its open rows, and whether they couldn't be loaded. */
export async function loadAllOpenRows() {
  const userId = await currentUserId();
  const { data, error } = await getSupabase().from('recipe_open_rows').select('recipe_id, rows');
  const saved = new Map((data ?? []).map((record) => [record.recipe_id, record.rows]));
  return { failed: Boolean(error), rowsOf: (recipeId) => readLocal(userId, recipeId) ?? saved.get(recipeId) ?? [] };
}
