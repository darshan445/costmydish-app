'use client';

import Link from 'next/link';
import { useState } from 'react';
import { track } from '@/lib/analytics';
import { updateSellingPrice } from '@/lib/dashboard-data';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { unitWord } from '../ui';

const FIRST = 5;

/** Offers the price that brings the dish back to its target. Nothing changes until the person taps it, and it can be undone. */
function RaisePrice({ dish, symbol }) {
  const { formatId, from, to } = dish.raise;
  const [state, setState] = useState('');
  async function change(price, next) {
    setState('saving');
    try {
      await updateSellingPrice(formatId, price);
      setState(next);
      track(next ? 'dish_price_raised' : 'dish_price_raise_undone', { percent: Math.round((to / from - 1) * 100) });
    } catch {
      setState('failed');
    }
  }
  const done = state === 'done';
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-3 text-sm" data-testid="raise-price" role="status">
      <p className="text-text">{done ? `Price changed from ${formatMoney(from, symbol)} to ${formatMoney(to, symbol)}.` : `You charge ${formatMoney(from, symbol)}. ${formatMoney(to, symbol)} brings it back to ${formatPercent(dish.target)}.`}</p>
      <button type="button" disabled={state === 'saving'} onClick={() => (done ? change(from, '') : change(to, 'done'))} className={done ? 'min-h-11 font-semibold text-text-secondary underline' : 'min-h-11 rounded-full border border-border bg-surface px-4 font-bold text-text transition hover:border-primary/30'}>{state === 'saving' ? 'Saving…' : done ? 'Undo' : `Change price to ${formatMoney(to, symbol)}`}</button>
      {state === 'failed' ? <span role="alert" className="text-xs font-semibold text-red-700">Couldn’t change the price. Try again.</span> : null}
    </div>
  );
}

/** Which dishes cost more or less after a price change. impact: from dishImpact; an empty list says so. */
export function PriceImpact({ impact, symbol, onDismiss }) {
  const over = impact.filter((dish) => dish.over).length;
  const row = (dish) => {
    const up = dish.after > dish.before;
    return (
      <li key={dish.id} className="border-t border-border/70">
        <Link href={`/dashboard/dishes/view?id=${dish.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 text-sm transition hover:bg-surface-alt">
          <span className="min-w-0">
            <span className="block font-medium text-text [overflow-wrap:anywhere]">{dish.name}</span>
            {dish.broken ? (
              <span className="block text-xs font-semibold text-amber-700">An ingredient’s new unit doesn’t fit this recipe. Open it to fix the amount.</span>
            ) : dish.foodCost != null ? (
              <span className={`block text-xs ${dish.over ? 'font-semibold text-red-700' : 'text-text-secondary'}`}>{formatPercent(dish.foodCost)} food cost, target {formatPercent(dish.target)}{dish.newlyOver ? ' · now over' : ''}</span>
            ) : <span className="block text-xs text-text-secondary">No selling price yet</span>}
            {dish.note && !dish.broken ? <span className="block text-xs text-amber-800">{dish.note}</span> : null}
          </span>
          {dish.broken ? null : (
            <span className="shrink-0 text-right">
              <span className={`block font-bold ${up ? 'text-red-700' : 'text-emerald-700'}`}>{up ? '+' : '−'}{formatMoney(Math.abs(dish.after - dish.before), symbol)}</span>
              <span className="block text-xs text-text-secondary">{formatMoney(dish.before, symbol)} → {formatMoney(dish.after, symbol)} {dish.each ? `/ ${unitWord(dish.unitName, dish.unitLabel)}` : '/ batch'}</span>
            </span>
          )}
        </Link>
        {dish.raise ? <RaisePrice dish={dish} symbol={symbol} /> : null}
      </li>
    );
  };
  return (
    <section className="rounded-2xl border border-border bg-surface" data-testid="price-impact" aria-live="polite">
      <div className="flex items-start justify-between gap-3 p-4 pb-3">
        <div>
          <h2 className="font-bold text-text">{impact.length ? 'What this does to your dishes' : 'No dish costs change'}</h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            {impact.length === 0 ? 'None of your dishes use these prices, or the cost stays the same.' : `${impact.length === 1 ? '1 dish changes' : `${impact.length} dishes change`}. ${over ? `${over} ${over === 1 ? 'is' : 'are'} over the food cost target.` : 'All priced dishes are within their target.'} Ingredient costs only.`}
          </p>
        </div>
        {onDismiss ? <button type="button" onClick={onDismiss} className="-my-2 min-h-11 shrink-0 text-xs font-semibold text-text-secondary underline">Close</button> : null}
      </div>
      {impact.length ? <ul>{impact.slice(0, FIRST).map(row)}</ul> : null}
      {impact.length > FIRST ? (
        <details className="border-t border-border/70">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-primary">Show {impact.length - FIRST} more</summary>
          <ul>{impact.slice(FIRST).map(row)}</ul>
        </details>
      ) : null}
    </section>
  );
}
