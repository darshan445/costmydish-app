'use client';

// The website's calls for the AI recipe reader (Edge Function read-recipe). Off unless NEXT_PUBLIC_RECIPE_AI=on.

import { cleanAllowance, cleanAnswer, errorCode, readerRequest } from '@/lib/recipe-reader';
import { getSupabase } from '@/lib/supabase';

export const RECIPE_AI = process.env.NEXT_PUBLIC_RECIPE_AI === 'on';
const TIMEOUT_MS = 100_000;

/** { limit, remaining, period }, or null when that isn't known. */
export async function loadReaderAllowance() {
  if (!RECIPE_AI) return null;
  const { data, error } = await getSupabase().rpc('my_recipe_read_allowance');
  return error ? null : cleanAllowance(data);
}

/** { answer, allowance } or { error: { code, message }, allowance }. code 'cancelled' when signal stopped it. */
export async function readWithAi(source, options, signal) {
  let result;
  try {
    result = await getSupabase().functions.invoke('read-recipe', { body: readerRequest(source, options), signal, timeout: TIMEOUT_MS });
  } catch {
    result = { data: null, error: {} };
  }
  const { data, error } = result;
  if (signal.aborted) return { error: { code: 'cancelled', message: '' }, allowance: null };
  const answer = error ? null : cleanAnswer(data);
  if (answer) return { answer, allowance: cleanAllowance(data.allowance) };
  let body = error ? null : data;
  try {
    body = await error?.context?.json?.() ?? body;
  } catch {
    // Not from the function itself: no connection, or a page from something in between
  }
  return { error: { code: errorCode(body?.code), message: body?.error ? String(body.error) : '' }, allowance: cleanAllowance(body?.allowance) };
}
