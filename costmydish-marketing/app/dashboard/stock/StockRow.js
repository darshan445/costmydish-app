'use client';

import { memo, useId, useRef, useState } from 'react';
import { formatMoney } from '@/lib/food-cost';
import { amountValue, changeUnit, dayText, stockRow, stockSum, stockUnits } from '@/lib/stock';
import { numberError, readNumber } from '@/lib/tool-number';
import { unitLabel } from '../ui';

const AMOUNT = { optional: true, max: 1000000 };
const boxClass = 'h-14 w-full min-w-0 rounded-xl border bg-surface text-text outline-none focus:ring-2';
const goodBox = 'border-border focus:border-primary focus:ring-primary/15';
const badBox = 'border-red-500 focus:ring-red-500/15';
const textButton = 'inline-flex min-h-11 items-center text-xs font-semibold text-primary underline-offset-2 hover:underline';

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
  const amountId = useId();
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

  return (
    <li className="border-b border-border/70 px-4 py-3 last:border-0" data-testid="stock-row" data-state={row.state} data-low={row.low || undefined}>
      <div className="grid gap-x-4 sm:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-text [overflow-wrap:anywhere]">{item.name}</span>
            {row.out ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">Out of stock</span> : row.low ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Low</span> : null}
          </p>
          <p className="mt-0.5 text-xs text-text-secondary" data-testid="stock-note">
            {row.state === 'none' ? 'Not counted yet' : row.state === 'unit' ? (
              <span className="font-semibold text-amber-700">Last count was {last}, but you now buy it in {unitLabel(item.purchase_unit)}. Count it again.</span>
            ) : (
              <><Sum row={row} symbol={symbol} /> · {row.countedAt ? `counted ${dayText(row.countedAt)}` : 'from a receipt'}</>
            )}
          </p>
        </div>
        <div className="mt-2 sm:row-span-2 sm:mt-0">
          <label htmlFor={amountId} className="mb-1 block text-xs font-semibold text-text-secondary">How much is left?</label>
          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
            <input
              id={amountId}
              data-stock-amount
              aria-label={`How much is left? ${item.name}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className={`${boxClass} ${error ? badBox : goodBox} scroll-mb-44 scroll-mt-24 px-4 text-2xl font-bold placeholder:text-base placeholder:font-normal placeholder:text-text-secondary`}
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
            <select aria-label={`How much is left? Unit for ${item.name}`} className={`${boxClass} ${goodBox} px-3 text-base font-semibold`} value={base.unit} onChange={(event) => { setTypedLow(null); if (!error) setTyped(null); onChange(item.id, changeUnit(base, event.target.value, { typed: edited.current })); }}>
              {stockUnits(item.purchase_unit).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {error ? <p id={errorId} className="mt-1 text-xs font-semibold text-red-600">{error}. Not saved.</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-5">
          {row.state === 'counted' && !row.current ? <button type="button" className={textButton} onClick={() => count(row.quantity)}>Still {last}</button> : null}
          {!(row.current && row.out) ? <button type="button" className={textButton} aria-label={`${item.name} is out of stock`} onClick={() => { edited.current = true; setTyped(null); count(0); }}>Mark as out</button> : null}
          <button type="button" className={textButton} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {base.low_level == null ? 'Set low-stock alert' : `Buy more below ${amountValue(base.low_level)} ${unit}`}
          </button>
        </div>
      </div>
      {open ? (
        <div className="mb-1 flex flex-wrap items-end gap-3 rounded-xl bg-surface-alt p-3">
          <label className="block w-60">
            <span className="mb-1 block text-xs font-semibold text-text-secondary">Tell me to buy when I have less than ({unit})</span>
            <input className={`${boxClass} ${lowError ? badBox : goodBox} !h-11 px-3 text-base`} inputMode="decimal" autoComplete="off" value={lowText} placeholder="No level" onChange={(event) => setLow(event.target.value)} onBlur={() => { if (!lowError) setTypedLow(null); }} />
            {lowError ? <span className="mt-1 block text-xs font-semibold text-red-600">{lowError}</span> : null}
          </label>
          {base.quantity != null ? <button type="button" className={textButton} onClick={() => { edited.current = false; setTyped(null); count(null); }}>Clear this count</button> : null}
        </div>
      ) : null}
    </li>
  );
});
