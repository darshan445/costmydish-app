'use client';

import { useId } from 'react';
import { EasyPrices } from '@/components/EasyPrices';
import { Field, Row } from '@/components/ToolKit';
import { MARGIN_LABELS, formatMoney, formatPercent } from '@/lib/food-cost';
import { NOT_COUNTED } from '@/lib/dish-status';

const WAYS = [['percent', 'Profit %'], ['amount', null], ['', 'Food cost %']];
const PILL = {
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  none: 'bg-surface-alt text-text-secondary border-border',
};
const GOAL_WORDS = { good: 'You get the profit you want', warning: 'Just under the profit you want', danger: 'Under the profit you want' };

function Pill({ tone, children }) {
  return <span className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${PILL[tone]}`}>{children}</span>;
}

/** How she wants to price it: a profit in % or in money, or a food cost target. type: '' is the food cost target. */
function PriceBy({ type, onType, currency }) {
  const name = useId();
  return (
    <fieldset className="mt-4 border-t border-border/70 pt-4">
      <legend className="float-left mb-2 w-full text-sm font-bold text-text">How do you want to set the price?</legend>
      <div className="clear-both grid grid-cols-3 gap-1 rounded-xl bg-surface-alt p-1">
        {WAYS.map(([value, label]) => (
          <label key={value} className={`flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-1 text-center text-xs font-bold transition focus-within:ring-2 focus-within:ring-primary/40 ${type === value ? 'bg-surface text-primary shadow-sm' : 'text-text-secondary hover:text-text'}`}>
            <input type="radio" name={name} value={value} checked={type === value} onChange={() => onType(value)} className="sr-only" />
            {label ?? `Profit ${currency}`}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The right side of the recipe screen: what it costs, the profit she wants, and the price that gives it.
 * price: { type, value, onType, onValue, error, target, onTarget, targetError } · cost: { each, ingredients, added, fees } for one item
 * selling: { text, onChange, error, price } · result: { suggested, profit, foodCost, status } · extras: the packaging and labor form.
 * page: on a public page, { costLabel, help, losing }: its word for the cost, a line under the price fields, and what to offer below a losing price.
 */
export function DishResult({ title, count, yieldSet, word, currency, totalCost, cost, counted, price, selling, result, onAddExtras, extras, page = null, children }) {
  const money = (amount) => formatMoney(amount, currency);
  const known = totalCost > 0;
  const { suggested } = result;
  const left = cost.fees > 0 ? 'Left after ingredients and fees' : 'Left after ingredients';
  const at = selling.price ?? suggested;
  const share = result.profit != null && at > 0 ? (result.profit / at) * 100 : null;
  return (
    <div className={`rounded-2xl border border-border bg-surface p-5 shadow-sm ${page ? '' : '@4xl/calc:max-h-[calc(100dvh-7rem)] @4xl/calc:overflow-y-auto'}`}>
      <p className="text-xs font-bold uppercase tracking-wider text-primary">{title || 'Your recipe'}</p>
      <p className="mt-1 text-xs text-text-secondary">
        {count === 0 ? 'Costs appear as soon as an ingredient has its amount and price.' : `${count} ${count === 1 ? 'ingredient' : 'ingredients'} costed${yieldSet ? `, ${money(totalCost)} for the whole recipe` : ` · add a yield for the cost per ${word}`}`}
      </p>
      {yieldSet ? null : <Row label="Cost so far" value={money(totalCost)} strong />}
      {yieldSet ? (
        <>
          {cost.added > 0 || cost.fees > 0 ? <Row label={`Ingredients per ${word}`} value={money(cost.ingredients)} /> : null}
          {cost.fees > 0 ? <Row label={`Selling fees per ${word}`} value={money(cost.fees)} /> : null}
          <Row label={cost.added > 0 || cost.fees > 0 ? `Full cost per ${word}` : page?.costLabel ?? `Cost per ${word}`} value={known ? money(cost.each) : '—'} strong />
        </>
      ) : null}
      {extras}

      {price.onType ? <PriceBy type={price.type} onType={price.onType} currency={currency} /> : null}
      <div className="grid grid-cols-2 gap-3 py-3">
        {price.type
          ? <Field label={price.type === 'percent' ? 'Profit you want' : `Profit per ${word}`} prefix={price.type === 'amount' ? currency : undefined} suffix={price.type === 'percent' ? '%' : undefined} value={price.value} onChange={price.onValue} error={price.error} placeholder={price.type === 'percent' ? '40' : '0.00'} />
          : <Field label="Food cost target" suffix="%" value={price.target} onChange={price.onTarget} error={price.targetError} placeholder="30" />}
        <Field label={`Your price per ${word}`} prefix={currency} value={selling.text} onChange={selling.onChange} error={selling.error} placeholder={suggested ? suggested.toFixed(2) : 'Optional'} />
      </div>
      {page?.help && !price.type ? <p className="-mt-1 mb-2 text-xs text-text-secondary">{page.help}</p> : null}
      <Row label={`Suggested per ${word}`} value={money(suggested)} strong tone="good" />
      {known ? (
        <p className="py-1.5 text-xs text-text-secondary" data-testid="suggested-note">
          {price.type && suggested && price.each != null
            ? `${money(suggested)} covers the ${money(suggested - price.each)} it costs and leaves you ${money(price.each)}.${counted ? '' : ' '}`
            : !price.type && (cost.added > 0 || cost.fees > 0) ? `Covers ingredients at ${formatPercent(price.targetValue)}, plus your ${[cost.added > 0 ? 'packaging, labor and overhead' : '', cost.fees > 0 ? 'selling fees' : ''].filter(Boolean).join(' and ')}. ` : null}
          {counted ? null : <>{price.type || cost.fees > 0 ? 'Your packaging and time aren’t in the cost yet. ' : 'Counts ingredients only. '}<button type="button" onClick={onAddExtras} className="inline-flex min-h-8 items-center font-semibold text-primary underline">Add packaging and your time</button></>}
        </p>
      ) : null}

      {known ? <EasyPrices suggested={suggested} price={selling.price} currency={currency} onPick={(easy) => selling.onChange(easy.toFixed(2))} /> : null}

      {known && at ? (
        <div className="border-t border-border/70">
          <Row label={selling.price == null ? (counted ? 'Your profit at that price' : left) : `${counted ? 'Profit' : left} per ${word}`} value={`${money(result.profit)}${share != null && result.profit >= 0 ? ` · ${formatPercent(share)}` : ''}`} tone={result.profit < 0 ? 'bad' : 'good'} />
          {selling.price != null ? <Row label="Food cost" value={formatPercent(result.foodCost)} /> : null}
          {result.status === 'loss' ? (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="status" data-testid="loses-money">
              <strong>You lose money at this price.</strong> One {word} costs you {money(cost.each)} and you charge {money(selling.price)}. We suggest {money(suggested)}.
              {page?.losing ? <div className="mt-3">{page.losing}</div> : null}
            </div>
          ) : result.status ? (
            <div className="mt-3">{result.status === 'good' && !counted ? <Pill tone="none">{NOT_COUNTED}</Pill> : <Pill tone={result.status}>{price.type ? GOAL_WORDS[result.status] : MARGIN_LABELS[result.status]}</Pill>}</div>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}
