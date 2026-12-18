'use client';

// PostHog for the website. Loaded lazily, only when NEXT_PUBLIC_POSTHOG_KEY is set, so the
// site works the same without it. Events go through the /ingest rewrite in next.config.mjs.

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let client = null;
let loading = null;
const queue = [];

export const analyticsEnabled = Boolean(KEY);

function load() {
  if (!KEY || typeof window === 'undefined') return Promise.resolve(null);
  if (client) return Promise.resolve(client);
  if (!loading) {
    loading = import('posthog-js').then(({ default: posthog }) => {
      posthog.init(KEY, {
        api_host: '/ingest',
        ui_host: (process.env.NEXT_PUBLIC_POSTHOG_HOST ?? '').includes('eu.') ? 'https://eu.posthog.com' : 'https://us.posthog.com',
        capture_pageview: false, // sent on every client-side route change by AnalyticsProvider
        capture_pageleave: true,
        person_profiles: 'identified_only',
      });
      posthog.register({ product: 'costmydish', platform: 'web' });
      client = posthog;
      while (queue.length) queue.shift()(posthog);
      return posthog;
    }).catch(() => null);
  }
  return loading;
}

function withClient(fn) {
  if (!KEY || typeof window === 'undefined') return;
  if (client) {
    fn(client);
    return;
  }
  queue.push(fn);
  load();
}

export function initAnalytics() {
  return load();
}

export function track(event, properties = {}) {
  withClient((posthog) => posthog.capture(event, properties));
}

export function trackPageview() {
  withClient((posthog) => posthog.capture('$pageview'));
}

/** Ties events to the Supabase user. Email is stored on the person, not sent in URLs. */
export function identifyUser(user) {
  if (!user?.id) return;
  withClient((posthog) => {
    if (posthog.get_distinct_id() === user.id) return;
    posthog.identify(user.id, {
      email: user.email ?? undefined,
      name: user.user_metadata?.full_name ?? undefined,
      signup_platform: user.user_metadata?.signup_platform ?? undefined,
      signup_source: user.user_metadata?.signup_source ?? undefined,
      signup_from: user.user_metadata?.signup_from ?? undefined,
    });
  });
}

export function resetAnalytics() {
  withClient((posthog) => posthog.reset());
}

/** "/pricing/cupcakes" → "pricing-cupcakes", used for campaign names and event properties. */
export function pageKey(pathname) {
  return (pathname || '/').replace(/^\/+/, '').replace(/\//g, '-') || 'home';
}
