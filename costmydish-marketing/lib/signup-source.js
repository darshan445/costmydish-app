'use client';

// First-touch attribution: where a visitor first landed, who referred them and any UTM tags.
// Saved once per browser, then sent with sign-up as Supabase user metadata.

const KEY = 'cmd-first-touch';
// The sign-up entry point (?from= on /signup, e.g. "template" or "calculator"), kept for the session
const FROM_KEY = 'cmd-signup-from';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
const MAX_LENGTH = 200;

function clip(value) {
  return typeof value === 'string' ? value.slice(0, MAX_LENGTH) : undefined;
}

function externalReferrer() {
  try {
    if (!document.referrer) return '';
    const ref = new URL(document.referrer);
    if (ref.hostname.replace(/^www\./, '') === window.location.hostname.replace(/^www\./, '')) return '';
    // Origin and path only: query strings can hold other sites' personal data
    return `${ref.origin}${ref.pathname}`;
  } catch {
    return '';
  }
}

/** Plain bucket for reports: utm source, else the referrer's site, else "direct". */
function sourceFrom(utm, referrer) {
  if (utm.utm_source) return utm.utm_source;
  if (!referrer) return 'direct';
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '');
    if (/google\./.test(host)) return 'google';
    if (/bing\./.test(host)) return 'bing';
    if (/chatgpt\.com|openai\.com/.test(host)) return 'chatgpt';
    if (/perplexity\.ai/.test(host)) return 'perplexity';
    return host;
  } catch {
    return 'referral';
  }
}

/** Call on every page view; only the first visit is kept. */
export function rememberFirstTouch() {
  try {
    if (window.localStorage.getItem(KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const utm = Object.fromEntries(UTM_KEYS.map((key) => [key, clip(params.get(key) ?? '')]).filter(([, value]) => value));
    const referrer = externalReferrer();
    window.localStorage.setItem(
      KEY,
      JSON.stringify({
        landing_page: clip(window.location.pathname),
        referrer: clip(referrer),
        source: clip(sourceFrom(utm, referrer)),
        utm,
        at: new Date().toISOString(),
      }),
    );
  } catch {
    // Private mode: no attribution, sign-up still works
  }
}

function readFirstTouch() {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** Call on /signup with its ?from= value; the last one before signing up is kept. */
export function rememberSignupFrom(from) {
  const value = typeof from === 'string' ? from.trim().toLowerCase() : '';
  if (!/^[a-z0-9-]{1,40}$/.test(value)) return;
  try {
    window.sessionStorage.setItem(FROM_KEY, value);
  } catch {
    // Private mode: no entry point recorded
  }
}

function readSignupFrom() {
  try {
    return window.sessionStorage.getItem(FROM_KEY) || null;
  } catch {
    return null;
  }
}

/** Fields added to Supabase user_metadata on sign-up. */
export function signupSourceMetadata() {
  const from = readSignupFrom();
  const touch = readFirstTouch();
  if (!touch) return { signup_source: 'unknown', ...(from ? { signup_from: from } : {}) };
  return {
    ...(from ? { signup_from: from } : {}),
    signup_source: touch.source || 'direct',
    signup_landing_page: touch.landing_page || '/',
    signup_referrer: touch.referrer || null,
    ...(touch.utm && Object.keys(touch.utm).length ? { signup_utm: touch.utm } : {}),
    signup_first_seen_at: touch.at,
  };
}
