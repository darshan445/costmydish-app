'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Field, Row } from '@/components/ToolKit';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { countsWork, fullCost } from '@/lib/full-cost';
import { withoutFees } from '@/lib/selling-fees';
import { LOW_STORE_MARGIN, thinStoreMargin } from '@/lib/store-margin';
import { numberError, readNumber } from '@/lib/tool-number';
import { loadWholesale, saveWholesale } from '@/lib/wholesale';
import { secondaryButtonClass } from '../../ui';

const priceRule = { optional: true, allowZero: false, max: 10000000 };

/** A second price for shops and cafés, with its own profit. Hidden when it can't be loaded, so it never shows a price that isn't there. */
export function WholesalePrice({ user, dish, symbol, word }) {
  const [saved, setSaved] = useState(undefined);
  const [typed, setTyped] = useState('');
  const [state, setState] = useState('');

  useEffect(() => {
    let current = true;
    loadWholesale(dish.id).then((price) => {
      if (!current) return;
      setSaved(price);
      setTyped(price == null ? '' : String(price));
    }, () => {});
    return () => { current = false; };
  }, [dish.id]);

  // The section comes after the page has loaded, so a link to #wholesale has to scroll here itself
  const arrived = useCallback((section) => { if (section && window.location.hash === '#wholesale') section.scrollIntoView(); }, []);

  if (saved === undefined) return null;
  const { main, totalCost } = dish.cost;
  const error = numberError(typed, priceRule);
  const price = error ? null : readNumber(typed, priceRule);
  const full = fullCost(withoutFees(dish.extras), { ingredientCost: totalCost, makes: main.quantity, price });
  const thin = thinStoreMargin({ wholesale: price, retail: main.price, cost: full.perItem });
  const money = (value) => (value < 0 ? `−${formatMoney(-value, symbol)}` : formatMoney(value, symbol));

  async function save(event) {
    event.preventDefault();
    setState('saving');
    try {
      await saveWholesale({ userId: user.id, recipeId: dish.id, price });
      setSaved(price);
      setState('saved');
    } catch {
      setState('failed');
    }
  }

  return (
    <section id="wholesale" ref={arrived} className="mt-8 scroll-mt-20" aria-label="Wholesale price" data-testid="wholesale">
      <h2 className="text-lg font-bold text-text">Wholesale price</h2>
      <p className="mt-0.5 text-sm text-text-secondary">What a store or café pays you for one {word}. You can use it on quotes.</p>
      <div className="mt-3 grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
        <form onSubmit={save}>
          <Field label={`Wholesale price per ${word}`} prefix={symbol} value={typed} onChange={(value) => { setTyped(value); setState(''); }} error={error} placeholder="0.00" hint={`Below ${formatMoney(full.perItem, symbol)} you lose money.`} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={Boolean(error) || state === 'saving' || price === saved} className={secondaryButtonClass}>{state === 'saving' ? 'Saving…' : 'Save price'}</button>
            <span role="status" className="text-xs text-text-secondary">{state === 'saved' ? (saved == null ? 'Removed' : 'Saved') : ''}</span>
          </div>
          {saved == null ? null : <Link href="/dashboard/quotes/price-list" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">Price list for shops</Link>}
          {state === 'failed' ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Not saved. Please try again.</p> : null}
        </form>
        {price == null ? null : (
          <div aria-live="polite" data-testid="wholesale-result">
            <Row label={`Cost per ${word}`} value={formatMoney(full.perItem, symbol)} />
            <Row label={`You keep per ${word}`} value={money(full.realProfit)} strong tone={full.realProfit < 0 ? 'bad' : 'good'} />
            <Row label="Your margin" value={full.realProfit < 0 ? 'Loss' : formatPercent((full.realProfit / price) * 100)} />
            {main.price > price ? <Row label={`Store’s margin at ${formatMoney(main.price, symbol)}`} value={formatPercent((1 - price / main.price) * 100)} /> : null}
            {thin ? (
              <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="thin-margin">
                <p className="font-bold">The store keeps only {formatPercent(thin.percent)}</p>
                <p className="mt-1">Stores often sell at about twice what they pay, so many would say no. {thin.belowCost
                  ? `Leaving them ${LOW_STORE_MARGIN}% means ${formatMoney(thin.price, symbol)}, and that is less than one costs you. Raise your own price first.`
                  : `${formatMoney(thin.price, symbol)} or less leaves them ${LOW_STORE_MARGIN}%.`}</p>
              </div>
            ) : null}
            {main.price != null && main.price <= price ? <p className="mt-1 text-xs font-semibold text-amber-800">This isn’t lower than your normal price of {formatMoney(main.price, symbol)}.</p> : null}
            {countsWork(dish.extras) ? null : <p className="mt-1 text-xs text-text-secondary">Counts ingredients only. Add packaging and labor above to see what you really keep.</p>}
          </div>
        )}
      </div>
    </section>
  );
}
