'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckField, Field, PrintButton, TextArea, ToolShell, useToolTracking } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { countryOf } from '@/lib/country';
import { isBusinessTier, loadAccountCurrency, loadDishes, loadTier } from '@/lib/dashboard-data';
import { loadLabelSettings } from '@/lib/dish-label-store';
import { formatPercent } from '@/lib/food-cost';
import { fullCost } from '@/lib/full-cost';
import { withoutFees } from '@/lib/selling-fees';
import { readLocalDraft, writeLocalDraft } from '@/lib/local-draft';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { EMPTY_LIST, normalizeList, priceListHtml } from '@/lib/price-list';
import { quoteMoney } from '@/lib/quote';
import { loadQuoteBusiness } from '@/lib/quote-store';
import { localDate } from '@/lib/stock';
import { loadAllWholesale } from '@/lib/wholesale';
import { useDashboardUser } from '../../DashboardGate';
import { EmptyState, ErrorState, ListSkeleton, LockIcon, PageBody, UpgradePrompt, unitWord } from '../../ui';

/** The dish as a line of the list, with what only the cook sees. */
function toItem(dish, price) {
  const { main, totalCost, lines } = dish.cost;
  const known = lines.every((line) => line.cost != null);
  const full = fullCost(withoutFees(dish.extras), { ingredientCost: totalCost, makes: main.quantity, price });
  return { id: dish.id, name: dish.name, unit: unitWord(main.unitName, main.unitLabel), price, retail: main.price, profit: known ? full.realProfit : null };
}

function PriceList({ user, data }) {
  const { items, without, canPrint, currency, payment, logo, start } = data;
  const { markUsed, event } = useToolTracking('price-list', 'Wholesale price list');
  const [list, setList] = useState(start);
  const country = countryOf(user);
  const money = quoteMoney(currency);
  const change = (patch) => setList((before) => {
    const next = { ...before, ...patch };
    writeLocalDraft('price-list', user.id, next);
    return next;
  });
  const set = (field) => (value) => change({ [field]: value });
  const shown = items.filter((item) => !list.off.includes(item.id));
  const build = () => priceListHtml({ items: shown, list, payment, currency, country, logo });

  return (
    <ToolShell title="Your price list" onUse={markUsed}>
      <div className="grid gap-6 @3xl/calc:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <fieldset>
            <legend className="text-sm font-bold text-text">Products on the list</legend>
            <ul className="mt-2 space-y-2">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border border-border bg-surface px-3 py-1" data-testid="price-list-item">
                  <CheckField
                    label={`${item.name}: ${money(item.price)} per ${item.unit}`}
                    checked={!list.off.includes(item.id)}
                    onChange={(on) => change({ off: on ? list.off.filter((id) => id !== item.id) : [...list.off, item.id] })}
                    hint={item.profit == null ? 'Only you see this: cost not known yet' : item.profit < 0 ? `Only you see this: you lose ${money(-item.profit)} on each` : `Only you see this: you keep ${money(item.profit)} (${formatPercent((item.profit / item.price) * 100)})`}
                  />
                </li>
              ))}
            </ul>
            {without.length ? (
              <details className="mt-2 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">Add another recipe</summary>
                <p className="text-xs text-text-secondary">Give it a wholesale price first. Then it shows here.</p>
                <ul>{without.map((dish) => <li key={dish.id}><Link href={`/dashboard/dishes/view?id=${dish.id}#wholesale`} className="inline-flex min-h-11 items-center font-semibold text-text underline [overflow-wrap:anywhere]">{dish.name}</Link></li>)}</ul>
              </details>
            ) : null}
            <CheckField label="Show my own price as the suggested shop price" checked={list.shopPrices} onChange={set('shopPrices')} />
          </fieldset>
          <TextArea label="Business name and contact details" rows={3} maxLength={600} value={list.business} onChange={set('business')} placeholder={'Business name\nPhone, email, address'} />
          <div className="grid grid-cols-1 items-end gap-3 @sm/calc:grid-cols-2">
            <Field label="Effective date (optional)" type="date" value={list.from} onChange={set('from')} />
            <Field label="Minimum order (optional)" type="text" value={list.minimum} onChange={set('minimum')} placeholder="e.g. 24 pieces" maxLength={100} />
            <Field className="@sm/calc:col-span-2" label="Lead time (optional)" type="text" value={list.lead} onChange={set('lead')} placeholder="e.g. 3 days before delivery" maxLength={100} />
          </div>
          <TextArea label="Notes for the shop (optional)" rows={3} maxLength={1000} value={list.notes} onChange={set('notes')} placeholder="Delivery days, shelf life, returns" />
        </div>
        <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-4 shadow-sm @3xl/calc:sticky @3xl/calc:top-20">
          <h3 className="mb-3 text-lg font-bold text-text">What the store gets</h3>
          <iframe title="Price list preview" sandbox="" srcDoc={build().replace('<body>', '<body style="padding:16px;zoom:.7">')} className="h-96 w-full rounded-lg border border-border bg-white" data-testid="price-list-preview" />
          <div className="mt-4">
            {canPrint ? (
              <PrintButton build={build} title="Wholesale price list" event={event} disabled={!shown.length || !list.business.trim()} />
            ) : (
              <UpgradePrompt title="Print this price list for your shops" message={PAID_FEATURE_COPY.priceList} upgradeHref={upgradePathFor('priceList')} billingEnabled={WEB_BILLING_ENABLED} reason="priceList" source="price_list" />
            )}
            {canPrint && !list.business.trim() ? <p className="mt-2 text-xs font-semibold text-text-secondary">Add your business name to print.</p> : null}
          </div>
          <p className="mt-3 flex items-start gap-1 text-xs text-text-secondary"><span className="mt-0.5 shrink-0"><LockIcon size={12} /></span> Your costs and profit are never on the list. What you type here stays in this browser.</p>
        </div>
      </div>
    </ToolShell>
  );
}

export function PriceListClient() {
  const user = useDashboardUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [dishes, prices, tier, currency, own] = await Promise.all([loadDishes(), loadAllWholesale({ strict: true }), loadTier(user.id), loadAccountCurrency(user.id), loadQuoteBusiness(user.id).catch(() => null)]);
      const kept = readLocalDraft('price-list', user.id);
      const business = own?.details || (await loadLabelSettings(user.id).catch(() => null))?.business || '';
      setData({
        items: dishes.filter((dish) => prices.has(dish.id)).map((dish) => toItem(dish, prices.get(dish.id))),
        without: dishes.filter((dish) => !prices.has(dish.id)),
        canPrint: isBusinessTier(tier),
        currency: currency.code,
        payment: own?.payment ?? '',
        logo: own?.logo,
        start: kept ? { ...normalizeList(kept), business: normalizeList(kept).business || business } : { ...EMPTY_LIST, business, from: localDate() },
      });
    } catch {
      setFailed(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const counted = useRef(false);
  useEffect(() => {
    if (!data || counted.current) return;
    counted.current = true;
    track('price_list_viewed', { price_count: data.items.length, can_print: data.canPrint });
  }, [data]);

  return (
    <PageBody>
      <div className="ph-no-capture">
        <Link href="/dashboard/quotes" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to quotes</Link>
        <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Wholesale price list</h1>
        <p className="mt-1 text-sm text-text-secondary">One page with your wholesale prices, to give to shops and cafés.</p>
        <div className="mt-6">
          {failed ? <ErrorState message="Couldn’t load your prices." onRetry={refresh} />
            : !data ? <ListSkeleton rows={4} />
              : !data.items.length ? (
                <EmptyState
                  title="No wholesale prices yet"
                  description={data.without.length ? 'Open a recipe, scroll to “Wholesale price” and type what a shop pays you. It then shows here.' : 'Add a recipe first. Then give it a wholesale price and it shows here.'}
                  actionLabel={data.without.length ? 'Open my recipes' : '+ New recipe'}
                  actionHref={data.without.length === 1 ? `/dashboard/dishes/view?id=${data.without[0].id}#wholesale` : data.without.length ? '/dashboard/dishes' : '/dashboard/calculate'}
                />
              ) : <PriceList user={user} data={data} />}
        </div>
      </div>
    </PageBody>
  );
}
