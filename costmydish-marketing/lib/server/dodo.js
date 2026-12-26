// Server-only: Dodo Payments for CostMyDish web subscriptions. Never import this from a client component.
//
// One Dodo account serves several brands, and every webhook endpoint receives every brand's events,
// so anything whose product isn't one of the four CostMyDish products below is ignored.

import { Webhook } from 'standardwebhooks';

// The Starter products were the Hobbyist ones before, so their settings kept that name
const PLAN_ENV = {
  starter: { monthly: 'DODO_PAYMENTS_PRODUCT_HOBBYIST_MONTHLY', annual: 'DODO_PAYMENTS_PRODUCT_HOBBYIST_YEARLY' },
  business: { monthly: 'DODO_PAYMENTS_PRODUCT_BUSINESS_MONTHLY', annual: 'DODO_PAYMENTS_PRODUCT_BUSINESS_YEARLY' },
};

export const PLANS = Object.keys(PLAN_ENV);
export const PERIODS = ['monthly', 'annual'];

/** null when billing isn't configured on this deployment. A dodo_test_ key uses the sandbox. */
export function dodoConfig() {
  const key = process.env.DODO_PAYMENTS_API_KEY;
  if (!key || !/^dodo_(live|test)_/.test(key)) return null;
  const products = {};
  for (const plan of PLANS) {
    for (const period of PERIODS) {
      const id = process.env[PLAN_ENV[plan][period]];
      if (!id) return null;
      products[id] = { plan, period };
    }
  }
  return {
    key,
    base: key.startsWith('dodo_live_') ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com',
    products,
    brandId: process.env.DODO_PAYMENTS_BRAND_ID || null,
  };
}

export function productIdFor(config, plan, period) {
  return Object.keys(config.products).find((id) => {
    const p = config.products[id];
    return p.plan === plan && p.period === period;
  });
}

/**
 * What profiles.subscription_tier gets for a CostMyDish product, null for anything else (other brands).
 * Starter is stored as hobbyist, the only capped plan the phone app knows (planOf in lib/plans.js tells them apart).
 */
export function tierForProduct(config, productId) {
  const plan = config.products[productId]?.plan;
  return plan === 'starter' ? 'hobbyist' : plan ?? null;
}

export class DodoError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function dodo(config, path, { method = 'GET', body } = {}) {
  const response = await fetch(`${config.base}${path}`, {
    method,
    headers: { authorization: `Bearer ${config.key}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 300);
    throw new DodoError(response.status, `Dodo ${method} ${path.split('?')[0]} failed (${response.status}): ${detail}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export function createCheckout(config, { productId, user, plan, period, returnUrl }) {
  return dodo(config, '/checkouts', {
    method: 'POST',
    body: {
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: { email: user.email, name: user.name },
      metadata: { user_id: user.id, plan, period, app: 'costmydish' },
      return_url: returnUrl,
    },
  });
}

export function getSubscription(config, subscriptionId) {
  return dodo(config, `/subscriptions/${encodeURIComponent(subscriptionId)}`);
}

export function changePlan(config, subscriptionId, productId) {
  return dodo(config, `/subscriptions/${encodeURIComponent(subscriptionId)}/change-plan`, {
    method: 'POST',
    body: { product_id: productId, quantity: 1, proration_billing_mode: 'prorated_immediately' },
  });
}

export function createPortalSession(config, customerId) {
  return dodo(config, `/customers/${encodeURIComponent(customerId)}/customer-portal/session`, { method: 'POST' });
}

/** Dodo customers (shared by every brand) with this email. */
async function customersByEmail(config, email) {
  const page = await dodo(config, `/customers?email=${encodeURIComponent(email)}&page_size=10`);
  return (page?.items ?? []).filter((c) => c.email?.toLowerCase() === email.toLowerCase());
}

/**
 * This user's live CostMyDish subscription (active, on hold or past due), or null.
 * Matched on our products and on the Supabase user id we put in the checkout metadata.
 */
export async function findUserSubscription(config, user) {
  const customers = await customersByEmail(config, user.email);
  for (const customer of customers) {
    const query = new URLSearchParams({ customer_id: customer.customer_id, page_size: '50' });
    if (config.brandId) query.set('brand_id', config.brandId);
    const page = await dodo(config, `/subscriptions?${query}`);
    const match = (page?.items ?? []).find(
      (s) =>
        tierForProduct(config, s.product_id)
        && s.metadata?.user_id === user.id
        && ['active', 'on_hold', 'past_due'].includes(s.status),
    );
    if (match) return match;
  }
  return null;
}

/** Any CostMyDish Dodo customer record for this user, for the billing portal. */
export async function findCustomerId(config, user) {
  const sub = await findUserSubscription(config, user);
  if (sub) return sub.customer?.customer_id ?? null;
  const customers = await customersByEmail(config, user.email);
  return customers[0]?.customer_id ?? null;
}

/** Dodo signs webhooks with the Standard Webhooks scheme. Throws on a bad signature. */
export function verifyWebhook(rawBody, headers) {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!secret) throw new Error('DODO_PAYMENTS_WEBHOOK_KEY is not set');
  return new Webhook(secret).verify(rawBody, {
    'webhook-id': headers.get('webhook-id') ?? '',
    'webhook-signature': headers.get('webhook-signature') ?? '',
    'webhook-timestamp': headers.get('webhook-timestamp') ?? '',
  });
}
