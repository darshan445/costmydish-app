// Server-only Supabase client with the service-role key. Never import this from a client component.

import { createClient } from '@supabase/supabase-js';

let admin;

export function getAdminSupabase() {
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return admin;
}

/** The signed-in user behind an `Authorization: Bearer <supabase access token>` header, or null. */
export async function userFromRequest(request) {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  const { data, error } = await getAdminSupabase().auth.getUser(token);
  if (error || !data?.user?.email) return null;
  const meta = data.user.user_metadata ?? {};
  const name = (typeof meta.full_name === 'string' && meta.full_name.trim()) || data.user.email.split('@')[0];
  return { id: data.user.id, email: data.user.email, name };
}

export async function loadBillingProfile(userId) {
  const { data, error } = await getAdminSupabase()
    .from('profiles')
    .select('id, subscription_tier, subscription_product_id, subscription_expires_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not load the profile: ${error.message}`);
  return data;
}
