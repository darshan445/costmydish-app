'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { track } from '@/lib/analytics';
import { updateSellingPrice } from '@/lib/dashboard-data';
import { formatMoney, formatPercent, parseDecimal, priceError } from '@/lib/food-cost';
import { dishImpact, priceMoves } from '@/lib/price-impact';
import { primaryButtonClass, unitWord } from '../ui';

const FIRST = 5;
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
/** "cookie", or "box of 6" for another size of the same recipe. */
const wordOf = ({ title, unitName, unitLabel }) => title ?? unitWord(unitName, unitLabel);

/** "Butter 21.1%, Flour 13.2% and 2 more" */
function movesText(moves) {
  const names = moves.slice(0, 3).map(({ name, percent }) => `${name} ${Math.abs(percent).toFixed(1)}%`).join(', ');
  return moves.length > 3 ? `${names} and ${moves.length - 3} more` : names;
}

function Headline({ impact, moves, onDismiss }) {
  const less = impact.filter((dish) => dish.profit && dish.profit.after < dish.profit.before - 0.000001).length;
  const more = impact.filter((dish) => dish.profit && dish.profit.after > dish.profit.before + 0.000001).length;
  const [up, down] = [moves.filter(({ percent }) => percent > 0), moves.filter(({ percent }) => percent < 0)];
  const title = impact.length === 0 ? 'No recipe costs change'
    : less ? `${plural(less, 'recipe earns', 'recipes earn')} less${more ? `, ${more} ${more === 1 ? 'earns' : 'earn'} more` : ''}`
      : more ? `${plural(more, 'recipe earns', 'recipes earn')} more` : `${plural(impact.length, 'recipe changes', 'recipes change')}`;
  return (
    <div className="flex items-start justify-between gap-3 p-4 pb-3">
      <div className="min-w-0">
        <h2 className="font-bold text-text">{title}</h2>
        {impact.length === 0 ? <p className="mt-0.5 text-xs text-text-secondary">None of your recipes use these prices, or the cost stays the same.</p> : null}
        {impact.length && up.length ? <p className="mt-0.5 text-xs text-text-secondary [overflow-wrap:anywhere]"><span className="font-semibold text-red-700">Went up:</span> {movesText(up)}</p> : null}
        {impact.length && down.length ? <p className="mt-0.5 text-xs text-text-secondary [overflow-wrap:anywhere]"><span className="font-semibold text-emerald-700">Went down:</span> {movesText(down)}</p> : null}
      </div>
      {onDismiss ? <button type="button" onClick={onDismiss} className="-my-2 min-h-11 shrink-0 text-xs font-semibold text-text-secondary underline">Close</button> : null}
    </div>
  );
}

function offerText({ full }, { offer, earned }, money) {
  if (offer.keeps) return `${money(offer.price)} keeps the ${money(earned)} ${full ? 'you earned on' : 'left from'} each.`;
  return `You already lost money on each. ${money(offer.price)} ${full ? 'covers everything and leaves a profit' : 'brings it back to your food cost target'}.`;
}

function DishLine({ dish, symbol, picked, typed, busy, error, onPick, onType, onUndo }) {
  const money = (value) => formatMoney(value, symbol);
  const word = dish.each ? wordOf(dish) : 'batch';
  const offers = dish.formats.filter((format) => format.offer);
  const changed = dish.formats.filter((format) => format.changed);
  const { profit, cost } = dish;
  const worse = profit && profit.after < profit.before - 0.000001;
  const losing = profit && cents(profit.after) < 0;
  return (
    <li className="border-t border-border/70 px-4 py-3 text-sm" data-testid="impact-dish">
      <div className="flex items-start gap-3">
        {offers.length ? (
          <label className="-m-2 flex h-11 w-9 shrink-0 cursor-pointer items-center justify-center">
            <input type="checkbox" checked={picked} disabled={busy} onChange={(event) => onPick(event.target.checked)} aria-label={`Change the price of ${dish.name}`} className="h-5 w-5 accent-[var(--color-primary)]" />
          </label>
        ) : null}
        <div className="min-w-0 flex-1">
          <Link href={`/dashboard/dishes/view?id=${dish.id}`} className="font-bold text-text underline-offset-2 hover:underline [overflow-wrap:anywhere]">{dish.name}</Link>
          {dish.broken ? <p className="mt-0.5 text-xs font-semibold text-amber-700">An ingredient’s new unit doesn’t fit this recipe. Open it to fix the amount.</p> : (
            <>
              {profit ? (
                <p className="mt-0.5 text-text" data-testid="impact-profit">
                  {dish.full ? 'Real profit' : 'Left after ingredients'} per {word}: {money(profit.before)} → <strong className={losing || worse ? 'text-red-700' : 'text-emerald-700'}>{money(profit.after)}</strong>
                </p>
              ) : null}
              <p className="mt-0.5 text-xs text-text-secondary">{dish.full ? 'Full cost' : 'Ingredients'} {money(cost.before)} → {money(cost.after)}{profit ? '' : ` per ${word}`}</p>
              {dish.missing ? <p className="mt-0.5 text-xs font-semibold text-amber-700">Another ingredient has no cost yet, so the profit isn’t known.</p> : null}
              {!dish.missing && dish.formats.length === 0 ? <p className="mt-0.5 text-xs text-text-secondary">No selling price yet.</p> : null}
              {dish.over ? <p className="mt-0.5 text-xs font-semibold text-red-700">{formatPercent(dish.over.foodCost)} food cost, target {formatPercent(dish.over.target)}</p> : null}
              {profit && !dish.full ? <p className="mt-0.5 text-xs text-text-secondary">Packaging and labor aren’t in this yet, so you really earn less. <Link href={`/dashboard/dishes/view?id=${dish.id}`} className="font-semibold text-primary underline">Add them</Link></p> : null}
            </>
          )}
          {worse && !losing && offers.length === 0 && changed.length === 0 ? <p className="mt-0.5 text-xs text-text-secondary">That’s less than 5%, so your price can stay.</p> : null}
          {offers.map((format) => {
            const value = typed[format.id] ?? format.offer.price.toFixed(2);
            const wrong = priceError(value);
            return (
              <div key={format.id} className="mt-2" data-testid="impact-offer">
                <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text">
                  <span>Price per {wordOf(format)}: {money(format.price)} →</span>
                  <span className={`flex items-center rounded-lg border bg-surface focus-within:ring-2 ${wrong ? 'border-red-500 focus-within:ring-red-500/15' : 'border-border focus-within:border-primary focus-within:ring-primary/15'}`}>
                    <span className="pl-2.5 text-text-secondary" aria-hidden>{symbol}</span>
                    <input inputMode="decimal" value={value} disabled={busy} onChange={(event) => onType(format.id, event.target.value)} aria-label={`New price per ${wordOf(format)} for ${dish.name}`} className="min-h-10 w-20 rounded-lg bg-transparent px-1.5 font-bold text-text outline-none" />
                  </span>
                </label>
                <p className={`mt-0.5 text-xs ${wrong ? 'font-semibold text-red-700' : 'text-text-secondary'}`}>
                  {wrong ?? offerText(dish, format, money)}
                </p>
              </div>
            );
          })}
          {changed.length ? (
            <p className="mt-1.5 text-xs text-text" role="status" data-testid="impact-changed">
              {changed.map((format) => `Price per ${wordOf(format)} changed from ${money(format.from)} to ${money(format.price)}.`).join(' ')}{' '}
              <button type="button" disabled={busy} onClick={() => onUndo(changed)} className="min-h-11 font-semibold text-text-secondary underline" aria-label={`Undo the new price of ${dish.name}`}>Undo</button>
            </p>
          ) : null}
          {error ? <p role="alert" className="mt-1 text-xs font-semibold text-red-700">{error}</p> : null}
        </div>
      </div>
    </li>
  );
}

const cents = (value) => Math.round(value * 100);

/**
 * After a receipt or a price changed by hand: what each dish earned and earns now, and a selling price that brings it back.
 * No selling price changes until the person ticks the dish and taps the button, and each one can be undone.
 */
export function PriceImpact({ report, dishes, library, symbol, onDismiss }) {
  // Selling prices changed here, by format id: the loaded dishes still have the old ones
  const [prices, setPrices] = useState({});
  const [picked, setPicked] = useState({});
  const [typed, setTyped] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const impact = useMemo(() => dishImpact(dishes, report, prices), [dishes, report, prices]);
  const moves = useMemo(() => priceMoves(report, library), [report, library]);

  const offered = impact.filter((dish) => dish.formats.some((format) => format.offer));
  const chosen = offered.filter((dish) => picked[dish.id]);
  const changes = chosen.flatMap((dish) => dish.formats.filter((format) => format.offer).map((format) => ({ dish, format, text: typed[format.id] ?? format.offer.price.toFixed(2) })));
  const wrong = changes.some(({ text }) => priceError(text));

  /** list: [{ dish, format, to }]. What is saved stays saved when another one fails. */
  async function write(list, undo = false) {
    if (busy || list.length === 0) return;
    setBusy(true);
    const failed = {};
    const saved = {};
    for (const { dish, format, to } of list) {
      try {
        await updateSellingPrice(format.id, to);
        saved[format.id] = to;
      } catch {
        failed[dish.id] = 'Couldn’t change the price. Try again.';
      }
    }
    setPrices((current) => ({ ...current, ...saved }));
    setTyped((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !(id in saved))));
    setPicked((current) => Object.fromEntries(Object.entries(current).filter(([id]) => failed[id])));
    setErrors(failed);
    setBusy(false);
    for (const { format, to } of list.filter((entry) => entry.format.id in saved)) track(undo ? 'dish_price_raise_undone' : 'dish_price_raised', { percent: Math.round((to / format.price - 1) * 100), from: 'price_report' });
  }

  const row = (dish) => (
    <DishLine
      key={dish.id}
      dish={dish}
      symbol={symbol}
      picked={Boolean(picked[dish.id])}
      typed={typed}
      busy={busy}
      error={errors[dish.id]}
      onPick={(on) => setPicked((current) => ({ ...current, [dish.id]: on }))}
      // Typing a price is choosing it
      onType={(id, value) => { setTyped((current) => ({ ...current, [id]: value })); setPicked((current) => ({ ...current, [dish.id]: true })); }}
      onUndo={(formats) => write(formats.map((format) => ({ dish, format, to: format.from })), true)}
    />
  );

  return (
    <section className="rounded-2xl border border-border bg-surface" data-testid="price-impact" aria-live="polite">
      <Headline impact={impact} moves={moves} onDismiss={onDismiss} />
      {impact.length ? <ul>{impact.slice(0, FIRST).map(row)}</ul> : null}
      {impact.length > FIRST ? (
        <details className="border-t border-border/70">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-primary">Show {impact.length - FIRST} more</summary>
          <ul>{impact.slice(FIRST).map(row)}</ul>
        </details>
      ) : null}
      {offered.length ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-4 py-3">
          <p className="text-xs text-text-secondary">
            {chosen.length ? 'Your selling prices change when you tap the button.' : `Select ${offered.length === 1 ? 'the recipe' : 'the recipes'} you want to change. Nothing changes by itself.`}{' '}
            {offered.length > 1 && chosen.length < offered.length ? <button type="button" disabled={busy} onClick={() => setPicked(Object.fromEntries(offered.map((dish) => [dish.id, true])))} className="min-h-11 font-semibold text-primary underline">Select all {offered.length}</button> : null}
          </p>
          <button type="button" disabled={busy || wrong || changes.length === 0} onClick={() => write(changes.map(({ dish, format, text }) => ({ dish, format, to: parseDecimal(text) })))} className={primaryButtonClass}>
            {busy ? 'Saving…' : changes.length ? `Change ${plural(changes.length, 'price', 'prices')}` : 'Change prices'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
