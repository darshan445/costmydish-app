'use client';

import Link from 'next/link';
import { Field, RemoveButton } from '@/components/ToolKit';
import { formatPercent } from '@/lib/food-cost';
import { amountRule, countRule } from '@/lib/quote';
import { numberError, readNumber } from '@/lib/tool-number';
import { LockIcon, yieldText } from '../../ui';

const link = 'inline-flex min-h-11 items-center font-semibold text-primary underline';

/** What the cook sees under a line and the customer never does. result: from quoteProfit. */
function Private({ line, result, money, unpriced, onChange }) {
  const { dish } = line;
  const known = dish?.cost != null;
  return (
    <div className="mt-3 rounded-lg bg-surface-alt px-3 py-2 text-xs text-text-secondary" data-testid="line-private">
      {result?.cost != null ? (
        <p className={result.below ? 'font-semibold text-red-700' : 'text-text'}>
          {result.below ? `Below cost: it costs you ${money(result.cost)}, so you lose ${money(-result.profit)}.`
            : <>Costs you {money(result.cost)}{result.profit == null ? '' : <> · Profit <strong>{money(result.profit)}</strong>{result.margin == null ? '' : ` (${formatPercent(result.margin)})`}</>}</>}
        </p>
      ) : <p className="font-semibold text-amber-800">{dish && !known ? <>Cost not known: {unpriced.length ? unpriced.join(', ') : 'an ingredient'} has no cost in this recipe. <Link href={`/dashboard/dishes/view?id=${line.dishId}`} className="inline-flex min-h-11 items-center underline">Open the recipe</Link></> : 'Cost not known, so no profit is shown.'}</p>}
      {known ? <p className="mt-0.5">{money(dish.cost)} for one. {dish.full ? 'Packaging, labor and other costs of the recipe are in it.' : dish.boxed ? 'Ingredients and its own box: no labor is saved with this recipe.' : 'Ingredients only: no packaging or labor is saved with this recipe.'}</p>
        : <Field className="mt-2 max-w-52" label="What one costs you (optional)" value={line.ownCost} onChange={(ownCost) => onChange({ ownCost })} error={numberError(line.ownCost, amountRule)} />}
      <p className="mt-1 flex items-center gap-1"><LockIcon size={12} /> Only you see this</p>
    </div>
  );
}

/** One line of the quote: a saved dish or something typed by hand. unpriced: names of the dish's ingredients without a cost. */
export function QuoteLine({ line, index, result, money, symbol, guests, wholesale, unpriced, onChange, onRemove }) {
  const { dish } = line;
  const price = readNumber(line.price, amountRule);
  const unit = line.unit ? yieldText(2, line.unit).replace(/^\S+ /, '') : '';
  const differs = (other) => other != null && Math.abs((price ?? -1) - other) >= 0.005;
  const asGuests = guests > 0 && !line.holds && String(guests) !== line.qty;
  return (
    <li className="rounded-xl border border-border bg-surface p-3" data-testid="quote-line">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 @xl/calc:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Field className="col-span-3 @xl/calc:col-span-1" label="Item" type="text" value={line.name} onChange={(name) => onChange({ name })} placeholder="e.g. Custom cake" maxLength={200} />
        <Field label={unit ? `How many (${unit})` : 'How many'} value={line.qty} onChange={(qty) => onChange({ qty })} />
        <Field label="Price each" prefix={symbol} value={line.price} onChange={(next) => onChange({ price: next })} />
        <RemoveButton label={`Remove ${line.name || `item ${index + 1}`}`} onClick={onRemove} />
      </div>
      {numberError(line.qty, countRule) || numberError(line.price, amountRule) ? <p className="mt-1 text-xs font-semibold text-red-600">{numberError(line.qty, countRule) ?? numberError(line.price, amountRule)}</p> : null}
      {differs(dish?.price) || differs(wholesale) || asGuests ? (
        <div className="flex flex-wrap gap-x-4 text-xs">
          {differs(dish?.price) ? <button type="button" className={link} onClick={() => onChange({ price: String(Number(dish.price.toFixed(2))) })}>{dish.own ? 'Use your usual price' : 'Use the suggested price'}: {money(dish.price)}</button> : null}
          {differs(wholesale) ? <button type="button" className={link} onClick={() => onChange({ price: String(wholesale) })}>Use your wholesale price: {money(wholesale)}</button> : null}
          {asGuests ? <button type="button" className={link} onClick={() => onChange({ qty: String(guests) })}>One per guest: {guests}</button> : null}
        </div>
      ) : null}
      <Private line={line} result={result} money={money} unpriced={unpriced} onChange={onChange} />
    </li>
  );
}
