'use client';

// "My business": a website-only table with one row per person.

import { normalizeBusiness } from '@/lib/business';
import { getSupabase } from '@/lib/supabase';

const table = () => getSupabase().from('web_business');

function ensure({ data, error }) {
  if (error) throw error;
  return data;
}

/** { profile, logo } or null before she saved one. */
export async function loadBusiness(userId) {
  const row = ensure(await table().select('profile, logo').eq('user_id', userId).maybeSingle());
  return row ? { profile: normalizeBusiness(row.profile), logo: row.logo || null } : null;
}

/** patch: { profile, logo }, either or both. */
export async function saveBusiness(userId, patch) {
  ensure(await table().upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' }));
}
