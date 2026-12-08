import { NextResponse } from 'next/server';
import { DodoError, PERIODS, PLANS, changePlan, createCheckout, dodoConfig, findUserSubscription, productIdFor, tierForProduct } from '@/lib/server/dodo';
import { loadBillingProfile, userFromRequest } from '@/lib/server/supabase-admin';

export const dynamic = 'force-dynamic';

const fail = (status, error) => NextResponse.json({ error }, { status });

/**
 * Starts a Hobbyist or Business subscription for the signed-in user.
 * The browser only says which plan and period; the product, customer and metadata are set here.
 * Answers { url } to send the browser to, or { changed: true } when an existing web
 * subscription was moved to the new plan in place.
 */
export async function POST(request) {
  const config = dodoConfig();
  if (!config) return fail(503, 'Online checkout isn’t available right now. Please try again later.');

  const user = await userFromRequest(request);
  if (!user) return fail(401, 'Please sign in again to upgrade.');

  const body = await request.json().catch(() => null);
  const plan = body?.plan;
  const period = body?.period;
  if (!PLANS.includes(plan) || !PERIODS.includes(period)) return fail(400, 'Choose a plan first.');
  const productId = productIdFor(config, plan, period);

  try {
    const profile = await loadBillingProfile(user.id);
    const tier = profile?.subscription_tier ?? 'free';
    const paidOnWeb = Boolean(tierForProduct(config, profile?.subscription_product_id));

    if (tier !== 'free' && !paidOnWeb) {
      return fail(409, 'Your plan is billed through the App Store or Google Play. Change it in the CostMyDish app.');
    }

    // Already subscribed on the web: move that subscription to the new plan instead of starting a second one.
    const current = tier !== 'free' ? await findUserSubscription(config, user) : null;
    if (current) {
      if (current.product_id === productId) return fail(409, 'You’re already on this plan.');
      await changePlan(config, current.subscription_id, productId);
      return NextResponse.json({ changed: true });
    }

    const origin = new URL(request.url).origin;
    const session = await createCheckout(config, {
      productId,
      user,
      plan,
      period,
      returnUrl: `${origin}/dashboard/settings?checkout=done`,
    });
    if (!session?.checkout_url) throw new Error('Dodo returned no checkout URL');
    return NextResponse.json({ url: session.checkout_url });
  } catch (error) {
    console.error('[billing] checkout failed:', error instanceof DodoError ? error.message : error);
    return fail(502, 'We couldn’t open the checkout. Please try again in a minute.');
  }
}
