'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadAccountCurrency, loadDishes, loadTier } from '@/lib/dashboard-data';
import { loadLabelSettings } from '@/lib/dish-label-store';
import { readLocalDraft, writeLocalDraft } from '@/lib/local-draft';
import { takePendingQuote } from '@/lib/pending-quote';
import { planLimits } from '@/lib/plans';
import { businessOf, dishLine, emptyQuote, normalizeQuote } from '@/lib/quote';
import { countQuotes, loadQuote, loadQuoteBusiness, quoteColumns } from '@/lib/quote-store';
import { localDate } from '@/lib/stock';
import { loadAllWholesale } from '@/lib/wholesale';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody } from '../../ui';
import { QuoteEditor } from './QuoteEditor';

const fresh = (doc) => ({ kind: 'quote', status: 'draft', customer: '', neededOn: '', doc });

/** Where the quote starts: a saved one, a copy, one from the public forms, the one kept in this browser, or an empty one. */
async function startQuote(params, userId, { code, business }) {
  const saved = params.get('id') ?? params.get('copy');
  if (saved) {
    const found = await loadQuote(saved);
    if (!found) return null;
    const { id, number, kind, status, customer, neededOn, doc } = found;
    if (params.get('id')) return { quote: { kind, status, customer, neededOn, doc }, id, number };
    return { quote: { ...fresh({ ...doc, date: localDate(), validUntil: '', invoiceDate: '', dueDate: '', paid: '' }), customer }, note: 'A copy of your quote. Check the date, the customer and the prices.' };
  }
  const pending = params.has('import') ? takePendingQuote() : null;
  if (pending) {
    const quote = { ...pending, status: 'draft', doc: { ...pending.doc, business: pending.doc.business || business.details || '' } };
    writeLocalDraft('quote', userId, quote);
    return { quote, note: 'We brought over what you typed.' };
  }
  const kept = readLocalDraft('quote', userId);
  if (kept) return { quote: { ...fresh(null), ...kept, doc: normalizeQuote(kept.doc) }, note: params.has('import') ? 'We brought over what you typed.' : params.has('add') ? '' : 'We kept the quote you were working on.' };
  return { quote: fresh(emptyQuote({ code, business, today: localDate() })) };
}

export function QuoteClient() {
  const user = useDashboardUser();
  const params = useSearchParams();
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [round, setRound] = useState(0);
  // The address this page gave itself, so following it doesn't load the quote again
  const ownAddress = useRef(null);
  const search = params.toString();

  const setAddress = useCallback((next) => {
    ownAddress.current = next;
    window.history.replaceState(null, '', `/dashboard/quotes/edit${next ? `?${next}` : ''}`);
  }, []);
  const onId = useCallback((id) => setAddress(`id=${id}`), [setAddress]);

  useEffect(() => {
    if (ownAddress.current === search) return undefined;
    ownAddress.current = null;
    let current = true;
    const query = new URLSearchParams(search);
    async function load() {
      const [dishes, currency, tier, own, wholesale] = await Promise.all([loadDishes(), loadAccountCurrency(user.id), loadTier(user.id), loadQuoteBusiness(user.id), loadAllWholesale().catch(() => new Map())]);
      const business = own ?? { details: (await loadLabelSettings(user.id).catch(() => null))?.business ?? '' };
      const start = await startQuote(query, user.id, { code: currency.code, business });
      if (!start) return { error: 'not_found' };
      const limit = planLimits(tier).quotes;
      const full = !start.id && Number.isFinite(limit) && (await countQuotes()) >= limit;
      const stored = start.id ? quoteColumns(start.quote) : null;
      const added = dishes.find((dish) => dish.id === query.get('add'));
      const quote = added ? { ...start.quote, doc: { ...start.quote.doc, lines: [...start.quote.doc.lines, dishLine(added, { code: start.quote.doc.currency, guests: Number(start.quote.doc.guests) || null })] } } : start.quote;
      return { dishes, wholesale, tier, currency: currency.code, start: { ...start, quote, stored, full, shared: Boolean(own?.shared), logo: own?.logo, business: own ?? businessOf(emptyQuote({ business })) } };
    }
     
    setState(null);
    setError(null);
    load().then((next) => {
      if (!current) return;
      if (next.error) { setError(next.error); return; }
      // Going back or reloading must not add the dish a second time
      if (query.has('add') || query.has('import')) setAddress(next.start.id ? `id=${next.start.id}` : 'new=1');
      setState({ ...next, key: Date.now() });
    }, () => { if (current) setError('failed'); });
    return () => { current = false; };
  }, [search, user.id, round, setAddress]);

  return (
    <PageBody>
      <div className="ph-no-capture">
        <Link href="/dashboard/quotes" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to quotes</Link>
        {error === 'not_found' ? <div className="mt-4"><ErrorState message="This quote doesn’t exist or was deleted." /></div>
          : error ? <div className="mt-4"><ErrorState message="Couldn’t load your quote." onRetry={() => setRound(round + 1)} /></div>
            : !state ? <div className="mt-4"><ListSkeleton rows={4} /></div>
              : <QuoteEditor key={state.key} user={user} start={state.start} dishes={state.dishes} wholesale={state.wholesale} tier={state.tier} accountCurrency={state.currency} onId={onId} />}
      </div>
    </PageBody>
  );
}
