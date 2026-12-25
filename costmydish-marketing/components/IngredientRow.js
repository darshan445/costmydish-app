'use client';

import { useState } from 'react';
import { UnitSelect } from '@/components/UnitSelect';
import { compatibleUnitOptions, formatMoney, priceError, typedError, wastePercentError } from '@/lib/food-cost';
import { usedText, usedUnitOptions, withFraction } from '@/lib/dish-rows';
import { quantityError } from '@/lib/recipe-scale';

// 16px on a phone, or its browser zooms in on every tap
export const rowInput = 'min-h-11 w-full min-w-0 rounded-lg border bg-surface px-2.5 text-base text-text outline-none transition focus:ring-2 @lg:min-h-10 @lg:text-sm';
const calm = 'border-border focus:border-primary focus:ring-primary/15';
const wrong = 'border-red-500 focus:ring-red-500/15';
export const nameInput = `${rowInput} ${calm} font-semibold`;
const quiet = 'text-xs text-text-secondary';

// name · amount · unit · cost · remove. On a phone the amount and unit go under the name
const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-center gap-x-2 gap-y-2 @lg:grid-cols-[minmax(0,1fr)_12rem_4.5rem_2.25rem]';

/** Column titles above the rows. A phone has no room for them, so there the boxes say it themselves. */
export function RowTitles() {
  return (
    <div aria-hidden="true" className={`${COLUMNS} mt-3 hidden px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-text-secondary @lg:grid`}>
      <span>Ingredient</span><span>Amount in recipe</span><span className="text-right">Cost</span>
    </div>
  );
}

const SPOON_UNITS = ['cup', 'tbsp', 'tsp'];
/** A phone's number pad has no "/", so the usual fractions are buttons on a touch screen. They float, so nothing moves under her finger. */
function FractionButtons({ value, onChange, name }) {
  return (
    <div className="absolute left-0 top-full z-20 mt-1 flex gap-1 rounded-xl border border-border bg-surface p-1 shadow-xl pointer-fine:hidden" role="group" aria-label={`Fractions for ${name || 'this ingredient'}`}>
      {['¼', '⅓', '½', '⅔', '¾'].map((glyph) => (
        <button
          key={glyph} type="button" tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => onChange(withFraction(value, glyph))}
          aria-label={`Set the fraction to ${glyph}`} className="h-11 w-11 rounded-lg text-lg font-semibold text-text transition hover:bg-primary/10 @lg:h-9 @lg:w-9 @lg:text-base"
        >
          {glyph}
        </button>
      ))}
    </div>
  );
}

/**
 * One ingredient on one line: its name, how much the recipe uses, and what that costs. What was paid for it is asked in PriceList, or in
 * children on the public calculators. name: the name box · status: a short line under it · onEnter: Enter in the amount goes on to the next.
 */
export function IngredientRow({ row, line, currency, name, status = null, onAmount, onUnit, onRemove, onEnter, tint = false, testId, children }) {
  const [typing, setTyping] = useState(false);
  const error = typedError(quantityError, row.useQty);
  return (
    <div className={`rounded-xl border bg-surface px-3 py-2.5 ${tint ? 'border-primary/30' : 'border-border'}`} data-row={row.id} data-testid={testId}>
      <div className={COLUMNS}>
        <div className="min-w-0">{name}</div>
        <div className="order-last col-span-3 grid grid-cols-2 gap-2 @lg:order-none @lg:col-span-1 @lg:grid-cols-[5.5rem_minmax(0,1fr)]">
          <div className="relative">
            <input
              aria-label="Amount in recipe" aria-invalid={error ? true : undefined} inputMode="decimal" placeholder="Amount" autoComplete="off"
              className={`${rowInput} ${error ? wrong : calm}`} value={row.useQty} onChange={(event) => onAmount(event.target.value)}
              onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
              onKeyDown={(event) => { if (event.key === 'Enter' && onEnter) { event.preventDefault(); onEnter(); } }}
            />
            {typing && SPOON_UNITS.includes(row.useUnit) ? <FractionButtons value={row.useQty} onChange={onAmount} name={row.name} /> : null}
          </div>
          <UnitSelect label="Amount unit" value={row.useUnit} onChange={onUnit} options={usedUnitOptions(row.buyUnit) ?? compatibleUnitOptions(row.buyUnit)} className={`${rowInput} ${calm}`} />
        </div>
        <span className="text-right text-sm font-bold text-text" data-testid="row-cost">{line?.cost != null ? formatMoney(line.cost, currency) : '—'}</span>
        <button type="button" onClick={onRemove} aria-label={`Remove ${row.name || 'ingredient'}`} className="flex h-11 w-9 items-center justify-center rounded-lg text-lg text-text-secondary transition hover:bg-red-50 hover:text-red-600">×</button>
      </div>
      {error ? <p className="mt-1 text-xs font-semibold text-red-600">{error}</p> : null}
      {status || line?.converted ? (
        <div className={`mt-1 flex flex-wrap items-center gap-x-2 ${quiet}`}>
          {status}
          {line?.converted ? <span data-testid="converted">about {usedText(line.converted.quantity, line.converted.unit)}</span> : null}
        </div>
      ) : null}
      {line?.error ? <p className="mt-1 text-xs font-semibold text-red-600">{line.error}</p> : null}
      {children}
    </div>
  );
}

const PRICE_COLUMNS = '@lg:grid-cols-[6.5rem_4.5rem_6rem_4.5rem]';
const smallLabel = 'mb-1 block text-[11px] font-semibold text-text-secondary';

/** What was paid for a package, and what is in it. titled: the labels stand above the list already on a wide screen. */
export function PriceFields({ row, currency, onChange, titled = false }) {
  const [askWaste, setAskWaste] = useState(!titled);
  const errors = { buyPrice: typedError(priceError, row.buyPrice), buyQty: typedError(quantityError, row.buyQty), wastePercent: typedError(wastePercentError, row.wastePercent) };
  const label = `${smallLabel} ${titled ? '@lg:sr-only' : ''}`;
  const input = (field, extra) => (
    <input
      aria-invalid={errors[field] ? true : undefined} inputMode="decimal" autoComplete="off" value={row[field]} onChange={(event) => onChange(field, event.target.value)}
      {...extra} className={`${rowInput} ${errors[field] ? wrong : calm} ${extra.className ?? ''}`}
    />
  );
  const message = errors.buyPrice ?? errors.buyQty ?? errors.wastePercent;
  return (
    <div className="min-w-0">
      <div className={`grid items-end gap-2 ${askWaste || row.wastePercent ? 'grid-cols-2' : 'grid-cols-3'} ${PRICE_COLUMNS}`}>
        <label className="block">
          <span className={label}>Price paid</span>
          <span className="relative block">
            <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm font-medium text-text">{currency}</span>
            {input('buyPrice', { placeholder: '0.00', style: { paddingLeft: `${currency.length * 0.6 + 0.85}rem` } })}
          </span>
        </label>
        <label className="block"><span className={label}>Package size</span>{input('buyQty', { placeholder: 'Size' })}</label>
        <label className="block"><span className={label}>Package unit</span><UnitSelect label="Package unit" value={row.buyUnit} onChange={(value) => onChange('buyUnit', value)} className={`${rowInput} ${calm}`} /></label>
        {askWaste || row.wastePercent ? <label className="block"><span className={label}>Waste %</span>{input('wastePercent', { placeholder: '0' })}</label> : (
          <button type="button" onClick={() => setAskWaste(true)} className="col-span-3 min-h-8 text-left text-xs font-semibold text-text-secondary underline @lg:col-span-1 @lg:min-h-10">+ Waste %</button>
        )}
      </div>
      {message ? <p className="mt-1 text-xs font-semibold text-red-600">{message}</p> : null}
    </div>
  );
}

const LIST_COLUMNS = '@lg:grid @lg:grid-cols-[minmax(0,1fr)_23rem] @lg:items-center @lg:gap-3';

/**
 * "What did you pay?": every ingredient whose price isn't in the Library, in one list after the recipe itself.
 * rows: [{ row, missing, note }] · note: shown under the name, when the Library has another price.
 */
export function PriceList({ rows, currency, onChange, link = null }) {
  if (rows.length === 0) return null;
  const left = rows.filter(({ missing }) => missing).length;
  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-4" data-testid="prices">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-base font-bold text-text">What did you pay?</h3>
        <p role="status" className={`text-xs font-semibold ${left ? 'text-amber-700' : 'text-primary'}`}>{left ? `${left} ${left === 1 ? 'price' : 'prices'} to add` : '✓ Every price is in'}</p>
      </div>
      <p className="mt-0.5 text-xs text-text-secondary">From the package or your receipt. It goes into your Library, so you type it once.{link}</p>
      <div aria-hidden="true" className={`mt-3 hidden text-[11px] font-bold uppercase tracking-wider text-text-secondary ${LIST_COLUMNS}`}>
        <span />
        <span className={`grid gap-2 ${PRICE_COLUMNS}`}><span>Price paid</span><span className="col-span-2">Package size</span></span>
      </div>
      <ul>
        {rows.map(({ row, note }) => (
          <li key={row.id} data-price={row.id} role="group" aria-label={`Price of ${row.name.trim()}`} className={`border-t border-border/70 py-3 first:border-0 last:pb-0 ${LIST_COLUMNS}`}>
            <div className="mb-2 min-w-0 @lg:mb-0">
              <p className="text-sm font-semibold text-text [overflow-wrap:anywhere]">{row.name}</p>
              {note}
            </div>
            <PriceFields row={row} currency={currency} onChange={(field, value) => onChange(row.id, field, value)} titled />
          </li>
        ))}
      </ul>
    </section>
  );
}
