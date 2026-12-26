'use client';

// Quotes and invoices: website-only tables. The number comes from the database and never repeats.

import { track } from '@/lib/analytics';
import { quoteBusiness } from '@/lib/business';
import { loadBusiness } from '@/lib/business-store';
import { businessOf, normalizeQuote, quoteTotals } from '@/lib/quote';
import { getSupabase } from '@/lib/supabase';

const FIELDS = 'id, number, kind, status, customer_name, needed_on, total, doc, created_at, updated_at';
const table = () => getSupabase().from('web_quotes');

function ensure({ data, error }) {
  if (error) throw error;
  return data;
}

/** The free plan's saved quotes are used up. */
export class QuoteLimitError extends Error {}

const fromRow = (row) => ({ id: row.id, number: row.number, kind: row.kind, status: row.status, customer: row.customer_name, neededOn: row.needed_on ?? '', total: Number(row.total), doc: normalizeQuote(row.doc), updatedAt: row.updated_at });
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** The last changed first. */
export async function loadQuotes() {
  return (ensure(await table().select(FIELDS).order('updated_at', { ascending: false })) ?? []).map(fromRow);
}

/** Quotes and invoices needed on this day (YYYY-MM-DD) or later, the first one on top. */
export async function loadOrders(from) {
  return (ensure(await table().select(FIELDS).gte('needed_on', from).order('needed_on').limit(100)) ?? []).map(fromRow);
}

export async function countQuotes() {
  const { count, error } = await table().select('id', { count: 'exact', head: true });
  if (error) throw error;
  return count ?? 0;
}

/** null when it doesn't exist (any more). */
export async function loadQuote(id) {
  const row = ensure(await table().select(FIELDS).eq('id', id).maybeSingle());
  return row ? fromRow(row) : null;
}

/** What the columns of a quote hold. */
export function quoteColumns({ kind, status, customer, neededOn, doc }) {
  return { kind, status, customer_name: customer.trim().slice(0, 200), needed_on: isDay(neededOn) ? neededOn : null, total: Math.min(quoteTotals(doc).total, 999999999999), doc };
}

/** id: null for a new one. Returns { id, number }. */
export async function saveQuote(id, columns) {
  if (id) {
    ensure(await table().update(columns).eq('id', id));
    return { id };
  }
  const { data, error } = await table().insert(columns).select('id, number').single();
  if (error?.message?.includes('plan_limit_quotes')) throw new QuoteLimitError();
  if (error) throw error;
  track('quote_created', { line_count: columns.doc.lines.length, dish_count: columns.doc.lines.filter((line) => line.dishId).length, kind: columns.kind });
  return data;
}

export async function deleteQuote(id) {
  ensure(await table().delete().eq('id', id));
}

/** What every quote starts with: business details, terms, tax and deposit. null when none were saved. From My business (shared, with her logo), else what she typed on a quote. */
export async function loadQuoteBusiness(userId) {
  const mine = await loadBusiness(userId).catch(() => null);
  return mine ? { ...quoteBusiness(mine.profile), shared: true, logo: mine.logo } : loadOldQuoteBusiness(userId);
}

/** What she typed on a quote before there was a My business. */
export async function loadOldQuoteBusiness(userId) {
  const row = ensure(await getSupabase().from('web_quote_settings').select('business').eq('user_id', userId).maybeSingle());
  return row?.business && Object.keys(row.business).length ? row.business : null;
}

export async function saveQuoteBusiness(userId, doc) {
  ensure(await getSupabase().from('web_quote_settings').upsert({ user_id: userId, business: businessOf(doc) }, { onConflict: 'user_id' }));
}
