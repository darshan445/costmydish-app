import { DodoError, dodoConfig, getSubscription, tierForProduct, verifyWebhook } from '@/lib/server/dodo';
import { getAdminSupabase, loadBillingProfile } from '@/lib/server/supabase-admin';

export const dynamic = 'force-dynamic';

// Statuses that keep paid access. on_hold / past_due: a renewal failed and Dodo is retrying.
const PAID_STATUSES = new Set(['active', 'on_hold', 'past_due']);

/**
 * Dodo Payments webhook. The signature is checked first; then the subscription is read back from
 * Dodo's API, so the profile always follows Dodo's current state whatever order events arrive in,
 * and a repeated delivery writes the same row again. Events for other brands' products are ignored.
 * Answering 500 makes Dodo deliver the event again.
 */
export async function POST(request) {
  const config = dodoConfig();
  if (!config || !process.env.DODO_PAYMENTS_WEBHOOK_KEY) return new Response('Not set up', { status: 503 });

  const rawBody = await request.text();
  let event;
  try {
    event = verifyWebhook(rawBody, request.headers);
  } catch {
    return new Response('Bad signature', { status: 401 });
  }

  const subscriptionId = event?.data?.subscription_id;
  if (!subscriptionId || !String(event?.type ?? '').match(/^(subscription|payment|refund)\./)) {
    return new Response(null, { status: 200 });
  }
  // A payment for another brand's one-time product carries no subscription; nothing to do.
  if (event.data.product_id && !tierForProduct(config, event.data.product_id)) {
    return new Response(null, { status: 200 });
  }

  let subscription;
  try {
    subscription = await getSubscription(config, subscriptionId);
  } catch (error) {
    if (error instanceof DodoError && error.status === 404) return new Response(null, { status: 200 });
    console.error('[billing] webhook could not read subscription:', error);
    return new Response('Try again', { status: 500 });
  }

  const tier = tierForProduct(config, subscription?.product_id);
  const userId = subscription?.metadata?.user_id;
  if (!tier || !userId) return new Response(null, { status: 200 }); // another brand, or not started from our checkout

  try {
    const profile = await loadBillingProfile(userId);
    if (!profile) return new Response(null, { status: 200 });

    const supabase = getAdminSupabase();
    let update;
    if (PAID_STATUSES.has(subscription.status)) {
      update = {
        subscription_tier: tier,
        subscription_product_id: subscription.product_id,
        subscription_expires_at: subscription.next_billing_date ?? null,
      };
    } else if (['cancelled', 'expired', 'failed'].includes(subscription.status)) {
      // Only drop access the web subscription gave; leave App Store / Google Play plans alone.
      if (!tierForProduct(config, profile.subscription_product_id)) {
        return new Response(null, { status: 200 });
      }
      update = { subscription_tier: 'free', subscription_expires_at: null, subscription_product_id: null };
    } else {
      return new Response(null, { status: 200 }); // pending / paused: no change yet
    }

    const { error } = await supabase.from('profiles').update({ ...update, updated_at: new Date().toISOString() }).eq('id', userId);
    if (error) throw new Error(error.message);
    console.log(`[billing] ${event.type} ${subscriptionId} (${subscription.status}) → ${update.subscription_tier} for ${userId}`);
    return new Response(null, { status: 200 });
  } catch (error) {
    console.error('[billing] webhook update failed:', error);
    return new Response('Try again', { status: 500 });
  }
}
