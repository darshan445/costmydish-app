'use client';

import { memo, useId, useRef, useState } from 'react';
import { formatMoney } from '@/lib/food-cost';
import { amountValue, changeUnit, dayText, stockRow, stockSum, stockUnits } from '@/lib/stock';
import { numberError, readNumber } from '@/lib/tool-number';
import { unitLabel } from '../ui';

const AMOUNT = { optional: true, max: 1000000 };
const boxClass = 'h-11 w-full min-w-0 rounded-lg border bg-surface text-text outline-none focus:ring-2';
const goodBox = 'border-border focus:border-primary focus:ring-primary/15';
const badBox = 'border-red-500 focus:ring-red-500/15';
const textButton = 'inline-flex min-h-11 items-center text-xs font-semibold text-primary underline-offset-2 hover:underline';

// The list measures itself: a table where it has the room, small cards on a phone or next to the sidebar of a small laptop
const columns = '@xl:grid-cols-[minmax(0,1fr)_12.5rem_5rem_6.5rem_2.75rem]';

export function StockHeader() {
  return (
    <div aria-hidden="true" className={`hidden gap-x-3 rounded-t-2xl border-b border-border bg-surface-alt px-4 py-2 text-xs font-semibold text-text-secondary @xl:grid ${columns}`}>
      <span>Ingredient</span><span>How much is left?</span><span className="text-right">Worth</span><span className="pl-2">Counted</span><span />
    </div>
  );
}

function focusNext(input) {
  const all = [...document.querySelectorAll('[data-stock-amount]')];
  const next = all[all.indexOf(input) + 1];
  if (next) next.focus();
  else input.blur();
}

/** "10 kg × $2.00 per kg = $20.00", so the value explains itself. */
function Sum({ row, symbol }) {
  const sum = stockSum(row);
  const have = `${amountValue(row.quantity)} ${unitLabel(row.unit)}`;
  if (!sum) return <>{have} · <span className="font-semibold text-text">No price</span></>;
  const price = formatMoney(sum.price, symbol);
  const rate = sum.size === 1 && sum.sizeUnit === sum.unit ? `× ${price} per ${unitLabel(sum.sizeUnit)}` : `at ${price} for ${amountValue(sum.size)} ${unitLabel(sum.sizeUnit)}`;
  return <>{have} {rate} = <span className="font-semibold text-text">{formatMoney(row.value, symbol)}</span></>;
}

/** One ingredient to count. entry: its saved or waiting count, undefined when there is none. onChange(id, entry) must be stable. */
export const StockRow = memo(function StockRow({ item, entry, symbol, onChange }) {
  const errorId = useId();
  const [typed, setTyped] = useState(null);
  const [typedLow, setTypedLow] = useState(null);
  const [open, setOpen] = useState(false);
  const edited = useRef(false);
  const before = useRef(null);
  const wrote = useRef(false);

  const row = stockRow(item, entry);
  const base = entry && row.fits ? entry : { quantity: null, unit: item.purchase_unit, low_level: null, counted_at: null };
  const unit = unitLabel(base.unit);
  const last = `${amountValue(row.quantity)} ${unitLabel(row.unit)}`;
  const text = typed ?? (row.current && row.fits ? amountValue(row.quantity) : '');
  const error = typed?.trim() ? numberError(typed, AMOUNT) : null;
  const lowText = typedLow ?? amountValue(base.low_level);
  const lowError = numberError(lowText, AMOUNT);

  const count = (quantity) => onChange(item.id, { ...base, quantity, counted_at: new Date().toISOString() });
  function type(value) {
    edited.current = true;
    setTyped(value);
    const quantity = readNumber(value, AMOUNT);
    if (quantity != null) { wrote.current = true; count(quantity); }
  }
  function leave() {
    if (error) return;
    // Emptying the field takes back what was typed in it; "Clear this count" is the way to remove a count
    if (typed != null && !typed.trim() && wrote.current) onChange(item.id, before.current);
    setTyped(null);
  }
  function setLow(value) {
    setTypedLow(value);
    if (!numberError(value, AMOUNT)) onChange(item.id, { ...base, low_level: readNumber(value, AMOUNT) });
  }

  const counted = row.state === 'none' ? '' : row.countedAt ? dayText(row.countedAt) : 'Receipt';
  // The same as last time: under the amount on a phone, under the date in the table
  const still = row.state === 'counted' && !row.current ? <button type="button" className={`${textButton} text-left @xl:!min-h-8`} onClick={() => count(row.quantity)}>Still {last}</button> : null;
  return (
    <li className="border-b border-border/70 px-4 py-2.5 last:border-0" data-testid="stock-row" data-state={row.state} data-low={row.low || undefined}>
      <div className={`grid grid-cols-[minmax(0,1fr)_auto_2.75rem] items-center gap-x-3 gap-y-1.5 ${columns}`}>
        <div className="order-1 min-w-0">
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="text-sm font-semibold text-text [overflow-wrap:anywhere]">{item.name}</span>
            {row.out ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">Out of stock</span> : row.low ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Low</span> : null}
          </p>
          <p className="text-xs text-text-secondary empty:hidden">
            {row.state === 'unit' ? <span className="font-semibold text-amber-700">Last count was {last}, but you now buy it in {unitLabel(item.purchase_unit)}. Count it again.</span> : null}
            {row.state === 'none' ? <span className="@xl:hidden">Not counted yet</span> : row.state === 'counted' ? <span className="@xl:hidden">{row.countedAt ? `Counted ${counted}` : 'From a receipt'}{base.low_level == null ? '' : ' · '}</span> : null}
            {base.low_level != null && row.state !== 'unit' ? `Buy more below ${amountValue(base.low_level)} ${unit}` : null}
          </p>
        </div>
        <div className="order-4 col-span-3 @xl:order-2 @xl:col-span-1">
          <div className="grid grid-cols-[minmax(0,1fr)_5.75rem] gap-1.5">
            <input
              data-stock-amount
              aria-label={`How much is left? ${item.name}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className={`${boxClass} ${error ? badBox : goodBox} scroll-mb-44 scroll-mt-24 px-3 text-lg font-bold placeholder:text-sm placeholder:font-normal placeholder:text-text-secondary`}
              inputMode="decimal"
              enterKeyHint="next"
              autoComplete="off"
              value={text}
              placeholder={row.state === 'counted' ? `Last: ${amountValue(row.quantity)}` : 'Amount'}
              onFocus={() => { before.current = base; wrote.current = false; }}
              onChange={(event) => type(event.target.value)}
              onBlur={leave}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); focusNext(event.currentTarget); } }}
            />
            <select aria-label={`How much is left? Unit for ${item.name}`} className={`${boxClass} ${goodBox} px-2 text-base sm:text-sm`} value={base.unit} onChange={(event) => { setTypedLow(null); if (!error) setTyped(null); onChange(item.id, changeUnit(base, event.target.value, { typed: edited.current })); }}>
              {stockUnits(item.purchase_unit).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {error ? <p id={errorId} className="mt-1 text-xs font-semibold text-red-600">{error}. Not saved.</p> : null}
          {still ? <div className="@xl:hidden">{still}</div> : null}
        </div>
        <p className="order-2 text-right text-sm font-bold text-text @xl:order-3" data-testid="stock-worth">{row.value != null ? formatMoney(row.value, symbol) : row.state === 'counted' ? <span className="text-xs font-semibold text-amber-700">No price</span> : <span className="font-normal text-text-secondary">—</span>}</p>
        <div className="order-4 hidden min-w-0 pl-2 text-xs text-text-secondary @xl:block">{counted || 'Not yet'}{still ? <div className="-mb-2">{still}</div> : null}</div>
        <button type="button" aria-label={`More for ${item.name}`} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="order-3 flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary transition hover:bg-surface-alt hover:text-primary @xl:order-5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
        </button>
      </div>
      {open ? (
        <div className="mb-1 mt-2 rounded-xl bg-surface-alt p-3">
          {row.state === 'counted' ? <p className="mb-2 text-xs text-text-secondary" data-testid="stock-note"><Sum row={row} symbol={symbol} /></p> : null}
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <label className="block w-60">
              <span className="mb-1 block text-xs font-semibold text-text-secondary">Tell me to buy when I have less than ({unit})</span>
              <input className={`${boxClass} ${lowError ? badBox : goodBox} px-3 text-base`} inputMode="decimal" autoComplete="off" value={lowText} placeholder="No level" onChange={(event) => setLow(event.target.value)} onBlur={() => { if (!lowError) setTypedLow(null); }} />
              {lowError ? <span className="mt-1 block text-xs font-semibold text-red-600">{lowError}</span> : null}
            </label>
            {!(row.current && row.out) ? <button type="button" className={textButton} aria-label={`${item.name} is out of stock`} onClick={() => { edited.current = true; setTyped(null); count(0); }}>Mark as out</button> : null}
            {base.quantity != null ? <button type="button" className={textButton} onClick={() => { edited.current = false; setTyped(null); count(null); }}>Clear this count</button> : null}
          </div>
        </div>
      ) : null}
    </li>
  );
});
