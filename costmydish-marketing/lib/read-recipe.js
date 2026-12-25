'use client';

// Asks the read-recipe edge function to split a text the normal reader can't. Only the pasted text is sent, and only then.

import { getSupabase } from '@/lib/supabase';

/** { answer } or { error }. The answer is checked against the text by readAiAnswer. guest: a visitor of a public calculator without an account. */
export async function askAiForRecipe(text, { guest = false } = {}) {
  try {
    const { data, error } = await getSupabase().functions.invoke('read-recipe', { body: { text, ...(guest ? { guest: true } : {}) } });
    if (!error && data && !data.error) return { answer: data };
    const body = typeof error?.context?.json === 'function' ? await error.context.json().catch(() => null) : data;
    return { error: body?.code === 'limit' ? body.error : 'failed' };
  } catch {
    return { error: 'failed' };
  }
}
