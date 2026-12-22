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

/** Cost, price and profit of the dish. full: lib/full-cost.js result, shown when showFull. children: the save panel. */
export function DishResult({ name, word, currency, totalCost, makesSet, summary, full, showFull, target, onTarget, targetError, price, onPrice, priceError, missingCount, onNext, children }) {
  const costed = totalCost > 0;
  const priceUsed = price.trim() && !priceError ? 'your price' : 'the suggested price';
  return (
    <section id="calculator-result" aria-label="Cost and price" className={`${cardClass} scroll-mt-20`}>
      <h2 className="text-base font-bold text-text [overflow-wrap:anywhere]">{name.trim() || 'Your dish'}</h2>
      {missingCount > 0 ? (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
          {missingCount === 1 ? '1 ingredient isn’t' : `${missingCount} ingredients aren’t`} in this cost yet.{' '}
          <button type="button" onClick={onNext} className="min-h-8 font-semibold underline">Go to the next one</button>
        </p>
      ) : null}
      <div className="mt-1">
        <Row label="Ingredient cost" value={formatMoney(costed ? totalCost : null, currency)} strong={!makesSet} />
        {makesSet
          ? <Row label={`Cost per ${word}`} value={formatMoney(costed ? summary.costPerUnit : null, currency)} strong />
          : <p className="border-b border-border/70 py-2 text-xs text-text-secondary">Fill in how many it makes to see the cost per {word}.</p>}
      </div>
      <div className="grid grid-cols-2 items-start gap-3 py-3">
        <Field label="Food cost target" suffix="%" value={target} onChange={onTarget} error={targetError} placeholder="30" />
        <Field label="Your price" prefix={currency} value={price} onChange={onPrice} error={priceError} placeholder="Optional" aria-label={`Your price per ${word}`} />
      </div>
      <Row label={`Suggested price per ${word}`} value={formatMoney(summary.suggestedPrice, currency)} strong tone="good" />
      {summary.foodCostPercent != null ? (
        <>
          <Row label="Food cost" value={formatPercent(summary.foodCostPercent)} />
          {showFull ? null : <Row label={`Profit per ${word}`} value={formatMoney(summary.profit, currency)} tone={summary.profit < 0 ? 'bad' : 'good'} hint="After ingredients only." />}
          <div className="py-2"><StatusPill status={summary.status} /></div>
        </>
      ) : <p className="py-2 text-xs leading-relaxed text-text-secondary">Leave your price empty to use the suggested one. Enter it to see food cost % and profit.</p>}

      {showFull ? (
        <div className="mt-2 rounded-xl bg-surface-alt px-3 pb-1 pt-3" data-testid="full-cost">
          <h3 className="text-sm font-bold text-text">Every cost, per {word}</h3>
          <Row label="Ingredients" value={formatMoney(costed ? totalCost / summary.qty : null, currency)} />
          {full.packaging > 0 ? <Row label="Packaging" value={formatMoney(full.packaging / summary.qty, currency)} /> : null}
          {full.labour > 0 ? <Row label="Labour" value={formatMoney(full.labour / summary.qty, currency)} /> : null}
          {full.overhead > 0 ? <Row label="Overhead" value={formatMoney(full.overhead / summary.qty, currency)} /> : null}
          <Row
            label="Full cost"
            value={formatMoney(costed ? full.perItem : null, currency)}
            hint={costed ? `A price of ${formatMoney(full.breakEvenPrice, currency)} covers everything. Charge more to earn.` : null}
          />
          <Row
            label="Real profit"
            value={formatMoney(costed ? full.realProfit : null, currency)}
            strong
            tone={full.realProfit < 0 ? 'bad' : 'good'}
            hint={costed ? `At ${priceUsed}, after every cost.` : null}
          />
        </div>
      ) : null}
      {children}
    </section>
  );
}
