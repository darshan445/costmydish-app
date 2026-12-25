'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { loadTier } from '@/lib/dashboard-data';
import { countryOf, countryRules } from '@/lib/country';
import { labelDate } from '@/lib/food-label';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, planLimits, upgradePathFor } from '@/lib/plans';
import { documentName, quoteMoney } from '@/lib/quote';
import { statusText, statusTone } from '@/lib/quote-status';
import { loadQuotes } from '@/lib/quote-store';
import { useDashboardUser } from '../DashboardGate';
import { EmptyState, ErrorState, ListSkeleton, PageBody, PageHeader, UpgradePrompt, primaryButtonClass, secondaryButtonClass } from '../ui';

// Without ?new the router can take it for the quote that was open before
const EDIT = '/dashboard/quotes/edit';
const NEW = `${EDIT}?new=1`;

function QuoteRow({ quote }) {
  const { dates } = countryRules(countryOf(useDashboardUser()));
  return (
    <li>
      <Link href={`${EDIT}?id=${quote.id}`} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition hover:border-primary/30 hover:shadow-sm">
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-text [overflow-wrap:anywhere]">{quote.customer || quote.doc.eventName || 'No customer yet'}</span>
          <span className="block text-xs text-text-secondary">{documentName(quote)}{labelDate(quote.neededOn) ? ` · for ${labelDate(quote.neededOn, dates)}` : ''}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="font-extrabold text-text">{quoteMoney(quote.doc.currency)(quote.total)}</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusTone(quote.kind, quote.status)}`}>{statusText(quote.kind, quote.status)}</span>
        </span>
      </Link>
    </li>
  );
}

export function QuotesClient() {
  const user = useDashboardUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [quotes, tier] = await Promise.all([loadQuotes(), loadTier(user.id)]);
      setData({ quotes, tier });
    } catch {
      setFailed(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const quotes = data?.quotes ?? [];
  const limit = planLimits(data?.tier).quotes;
  const full = Boolean(data) && quotes.length >= limit;
  return (
    <PageBody>
      <div className="ph-no-capture">
        <PageHeader
          title="Quotes & invoices"
          subtitle={data && Number.isFinite(limit) ? `${Math.min(quotes.length, limit)} of ${limit} quotes used` : 'Prices for a customer’s order or event, with your profit next to it'}
          action={quotes.length && !full ? <Link href={NEW} className={primaryButtonClass}>+ New quote</Link> : null}
        />
        <Link href="/dashboard/quotes/price-list" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">Wholesale price list for shops</Link>
        <div className="mt-4 space-y-4">
          {failed ? <ErrorState message="Couldn’t load your quotes." onRetry={refresh} />
            : !data ? <ListSkeleton rows={3} />
              : !quotes.length ? <EmptyState title="No quotes yet" description="Add your saved recipes or type your own lines, such as “Custom cake”. You see your cost and profit; your customer sees only the price. Print it, save a PDF or copy it as a message." actionLabel="+ New quote" actionHref={NEW} />
                : (
                  <>
                    {full ? (
                      <div className="space-y-2">
                        <UpgradePrompt title={`You’ve used your ${limit} quotes`} message={PAID_FEATURE_COPY.quotes} upgradeHref={upgradePathFor('quotes')} billingEnabled={WEB_BILLING_ENABLED} reason="quotes" source="quotes_list" />
                        <Link href={NEW} className={secondaryButtonClass}>Make one without saving it</Link>
                      </div>
                    ) : null}
                    <ul className="space-y-3">{quotes.map((quote) => <QuoteRow key={quote.id} quote={quote} />)}</ul>
                  </>
                )}
        </div>
      </div>
    </PageBody>
  );
}
