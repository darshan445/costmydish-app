'use client';

// Web subscriptions through Dodo Payments. The server routes under /api/dodo create the checkout
// and the webhook writes profiles.subscription_tier — the same field the mobile app reads — so a
// plan bought here works in the app too.

import { planOf } from '@/lib/plans';
import { getSupabase } from '@/lib/supabase';

const TIER_POLL_INTERVAL_MS = 2000;
const TIER_POLL_ATTEMPTS = 15;

export class BillingError extends Error {}

async function call(path, body) {
  const { data } = await getSupabase().auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new BillingError('Please sign in again to continue.');
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new BillingError('Check your connection and try again.');
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new BillingError(json.error || 'Something went wrong. Please try again.');
  return json;
}

/**
 * Starts checkout for plan 'starter' | 'business' and period 'monthly' | 'annual'.
 * Resolves 'redirecting' when the browser is leaving for the Dodo checkout page,
 * or 'changed' when an existing web subscription was switched to the new plan.
 */
export async function startCheckout(plan, period) {
  const result = await call('/api/dodo/checkout', { plan, period });
  if (result.url) {
    window.location.assign(result.url);
    return 'redirecting';
  }
  return 'changed';
}

/** Opens the Dodo billing portal (card, invoices, cancel) for a web subscription. */
export async function openBillingPortal() {
  const { url } = await call('/api/dodo/portal');
  window.location.assign(url);
}

/**
 * The webhook updates the profile a few seconds after payment. Waits until the plan is `wanted`
 * (or any paid plan when omitted); resolves false if it takes longer than ~30 seconds.
 */
export async function waitForPlan(userId, wanted) {
  const supabase = getSupabase();
  for (let attempt = 0; attempt < TIER_POLL_ATTEMPTS; attempt += 1) {
    const { data } = await supabase.from('profiles').select('subscription_tier, subscription_product_id').eq('id', userId).maybeSingle();
    const plan = planOf(data);
    if (wanted ? plan === wanted : plan !== 'free') return true;
    await new Promise((resolve) => setTimeout(resolve, TIER_POLL_INTERVAL_MS));
  }
  return false;
}
