'use client';

// A quote typed on a public form, kept in this browser until it is opened in an account.

import { normalizeQuote } from '@/lib/quote';

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const PENDING_KEY = 'cmd-pending-quote:v1';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const PENDING_QUOTE_PATH = '/dashboard/quotes/edit?import=1';

export function keepPendingQuote(quote) {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify({ savedAt: Date.now(), quote }));
  } catch {
    // Private mode or full storage: it has to be typed again
  }
}

/** Takes it out of storage: { kind, customer, neededOn, doc } or null. */
export function takePendingQuote() {
  try {
    const { savedAt, quote } = JSON.parse(window.localStorage.getItem(PENDING_KEY)) ?? {};
    window.localStorage.removeItem(PENDING_KEY);
    if (!quote || !(Date.now() - savedAt < MAX_AGE_MS)) return null;
    return { kind: quote.kind === 'invoice' ? 'invoice' : 'quote', customer: String(quote.customer ?? '').slice(0, 200), neededOn: isDay(quote.neededOn) ? quote.neededOn : '', doc: normalizeQuote(quote.doc) };
  } catch {
    return null;
  }
}
