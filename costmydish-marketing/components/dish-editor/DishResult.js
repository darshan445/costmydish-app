'use client';

import { StatusPill } from '@/app/dashboard/ui';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { Field, cardClass } from './fields';

function Row({ label, value, strong = false, tone, hint }) {
  const toneClass = tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text';
  return (
    <div className="border-b border-border/70 py-2.5 last:border-0">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-text-secondary">{label}</span>
        <span className={`${strong ? 'text-xl font-extrabold' : 'text-base font-bold'} ${toneClass}`}>{value}</span>
      </div>
      {hint ? <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{hint}</p> : null}
    </div>
  );
}

/**
 * Cost, price and profit of the dish. state: costState() of the rows. A cost that misses an ingredient is only ever
 * "so far", and a price or profit waits until every ingredient has a cost and we know how many the dish makes.
 * full: lib/full-cost.js result, shown when showFull. children: the save panel.
 */
export function DishResult({ name, word, currency, totalCost, makesSet, summary, full, showFull, target, onTarget, targetError, price, onPrice, priceError, state, onNext, onMakes, children }) {
  const { final } = state;
  const ready = final && makesSet;
  const money = (amount) => formatMoney(ready ? amount : null, currency);
  const priceUsed = price.trim() && !priceError ? 'your price' : 'the suggested price';
  const waiting = [
    state.open ? `${state.open} ${state.open === 1 ? 'needs' : 'need'} a price or amount` : '',
    state.unsure ? `${state.unsure} to check` : '',
  ].filter(Boolean).join(', ');
  return (
    <section id="calculator-result" aria-label="Cost and price" className={`${cardClass} scroll-mt-20`} data-final={ready || undefined}>
      <h2 className="text-base font-bold text-text [overflow-wrap:anywhere]">{name.trim() || 'Your dish'}</h2>
      {state.count > 0 && !final ? (
        <div className="mt-2 rounded-lg bg-amber-50 px-3 pt-2 text-amber-900" data-testid="cost-so-far">
          <p className="flex items-baseline justify-between gap-3 text-sm font-bold"><span>{state.priced} of {state.count} priced</span><span>{formatMoney(state.priced ? totalCost : null, currency)} so far</span></p>
          <button type="button" onClick={onNext} className="min-h-11 pb-2 text-left text-sm font-semibold underline">{waiting}. Go to the next one</button>
        </div>
      ) : null}
      {final && !makesSet ? (
        <button type="button" onClick={onMakes} className="mt-2 block min-h-11 w-full rounded-lg bg-amber-50 px-3 py-2 text-left text-sm font-semibold text-amber-900 underline">How many does it make? Fill that in to see the cost of one.</button>
      ) : null}
      {final && state.estimates ? (
        <p className="mt-2 rounded-lg bg-surface-alt px-3 py-2 text-xs leading-relaxed text-text" data-testid="estimate-note">
          <strong>{state.estimates} of {state.count} {state.count === 1 ? 'price is' : 'prices are'} {state.count === 1 ? 'an estimate' : 'estimates'}.</strong> The real cost changes when you put in what you pay.
        </p>
      ) : null}
      <div className="mt-1">
        <Row label={`Cost per ${word}`} value={money(summary.costPerUnit)} strong />
        <Row label="Whole batch" value={formatMoney(final ? totalCost : null, currency)} />
      </div>
      <div className="grid grid-cols-2 items-start gap-3 py-3">
        <Field label="Food cost target" suffix="%" value={target} onChange={onTarget} error={targetError} placeholder="30" />
        <Field label="Your price" prefix={currency} value={price} onChange={onPrice} error={priceError} placeholder="Optional" aria-label={`Your price per ${word}`} />
      </div>
      <Row label={`Suggested price per ${word}`} value={money(summary.suggestedPrice)} strong tone="good" />
      {ready && summary.foodCostPercent != null ? (
        <>
          <Row label="Food cost" value={formatPercent(summary.foodCostPercent)} />
          {showFull ? null : <Row label={`Profit per ${word}`} value={formatMoney(summary.profit, currency)} tone={summary.profit < 0 ? 'bad' : 'good'} hint="After ingredients only." />}
          {state.estimates ? null : <div className="py-2"><StatusPill status={summary.status} /></div>}
        </>
      ) : ready ? <p className="py-2 text-xs leading-relaxed text-text-secondary">Leave your price empty to use the suggested one. Enter it to see food cost % and profit.</p> : null}

      {showFull && ready ? (
        <div className="mt-2 rounded-xl bg-surface-alt px-3 pb-1 pt-3" data-testid="full-cost">
          <h3 className="text-sm font-bold text-text">Every cost, per {word}</h3>
          <Row label="Ingredients" value={formatMoney(totalCost / summary.qty, currency)} />
          {full.packaging > 0 ? <Row label="Packaging" value={formatMoney(full.packaging / summary.qty, currency)} /> : null}
          {full.labour > 0 ? <Row label="Labour" value={formatMoney(full.labour / summary.qty, currency)} /> : null}
          {full.overhead > 0 ? <Row label="Overhead" value={formatMoney(full.overhead / summary.qty, currency)} /> : null}
          <Row label="Full cost" value={formatMoney(full.perItem, currency)} hint={`A price of ${formatMoney(full.breakEvenPrice, currency)} covers everything. Charge more to earn.`} />
          <Row label="Real profit" value={formatMoney(full.realProfit, currency)} strong tone={full.realProfit < 0 ? 'bad' : 'good'} hint={`At ${priceUsed}, after every cost.`} />
        </div>
      ) : null}
      {children}
    </section>
  );
}
