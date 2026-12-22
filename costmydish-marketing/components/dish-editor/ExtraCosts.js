'use client';

import { useState } from 'react';
import { formatMoney } from '@/lib/food-cost';
import { MAX_PACKAGING_ROWS, extraCostError, hasExtras, packagingIngredients } from '@/lib/full-cost';
import { Field, RemoveButton, SelectField, cardClass, linkButtonClass } from './fields';

const EMPTY_PACKAGING = { name: '', cost: '', quantity: '1', per: 'item' };

/** Optional packaging, labour and overhead. extras: see lib/full-cost.js. full: the calculated costs. */
export function ExtraCosts({ extras, onChange, full, currency, word, ingredientNames, loadFailed, onRetry, startOpen = false }) {
  const [open, setOpen] = useState(startOpen || hasExtras(extras));
  const update = (patch) => onChange({ ...extras, ...patch });
  const packaging = extras.packaging.length ? extras.packaging : [EMPTY_PACKAGING];
  const updatePackaging = (index, patch) => update({ packaging: packaging.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const doubled = packagingIngredients(ingredientNames);
  const added = full.packaging + full.labour + full.overhead;
  const minutesWithoutRate = full.minutes > 0 && !(full.rate > 0) && !extraCostError(extras.labourRate, 'rate');

  return (
    <section id="extra-costs" className={`${cardClass} scroll-mt-20`}>
      <h2>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="extra-costs-fields" className="flex min-h-11 w-full items-center gap-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold text-text">Packaging, labour and overhead</span>
            <span className="block text-xs text-text-secondary">Optional. See your real profit, not just food cost.</span>
          </span>
          {added > 0 ? <span className="shrink-0 text-right text-sm font-bold text-text">{formatMoney(added, currency)}<span className="block text-xs font-normal text-text-secondary">per batch</span></span> : null}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={`shrink-0 text-text-secondary transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </h2>

      {open ? (
        <div id="extra-costs-fields" className="mt-4">
          {loadFailed ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              Couldn’t load the packaging, labour and overhead of this dish. They stay as they are if you save now.{' '}
              <button type="button" onClick={onRetry} className="font-semibold underline">Try again</button>
            </p>
          ) : (
            <div className="space-y-6">
              <fieldset>
                <legend className="text-sm font-bold text-text">Packaging</legend>
                {doubled.length ? (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                    {doubled.map((name) => `“${name}”`).join(', ')} {doubled.length === 1 ? 'is' : 'are'} already in your ingredients. Don’t add {doubled.length === 1 ? 'it' : 'them'} here too, or you count {doubled.length === 1 ? 'it' : 'them'} twice.
                  </p>
                ) : null}
                <ul className="mt-2 space-y-4 sm:space-y-3">
                  {packaging.map((row, index) => (
                    <li key={index} className="relative grid grid-cols-[1fr_0.8fr_1.3fr] items-start gap-2 @lg:grid-cols-[minmax(0,1.6fr)_1fr_0.8fr_1.1fr_auto]">
                      <Field className="col-span-3 pr-12 @lg:col-span-1 @lg:pr-0" label="What" numeric="text" value={row.name} onChange={(name) => updatePackaging(index, { name })} placeholder="e.g. Cake box" maxLength={80} />
                      <Field label="Cost each" prefix={currency} value={row.cost} onChange={(cost) => updatePackaging(index, { cost })} error={extraCostError(row.cost, 'cost')} placeholder="0.00" />
                      <Field label="How many" value={row.quantity} onChange={(quantity) => updatePackaging(index, { quantity })} error={extraCostError(row.quantity, 'quantity')} placeholder="1" />
                      <SelectField label="Used" value={row.per} onChange={(per) => updatePackaging(index, { per })} options={[['item', `per ${word}`], ['batch', 'per batch']]} />
                      <span className="absolute right-0 top-5 @lg:static @lg:pt-5"><RemoveButton label={`Remove packaging ${row.name || index + 1}`} onClick={() => update({ packaging: packaging.filter((_, i) => i !== index) })} /></span>
                    </li>
                  ))}
                </ul>
                {packaging.length < MAX_PACKAGING_ROWS ? (
                  <button type="button" onClick={() => update({ packaging: [...packaging, EMPTY_PACKAGING] })} className={linkButtonClass}>+ Add more packaging</button>
                ) : null}
              </fieldset>

              <fieldset>
                <legend className="text-sm font-bold text-text">Labour</legend>
                <div className="mt-2 grid grid-cols-2 items-start gap-3">
                  <Field label="Minutes per batch" value={extras.labourMinutes} onChange={(labourMinutes) => update({ labourMinutes })} error={extraCostError(extras.labourMinutes, 'minutes')} placeholder="e.g. 45" />
                  <Field label="Pay per hour" prefix={currency} value={extras.labourRate} onChange={(labourRate) => update({ labourRate })} error={extraCostError(extras.labourRate, 'rate')} placeholder="0.00" />
                </div>
                <p className={`mt-1 text-xs leading-relaxed ${minutesWithoutRate ? 'font-semibold text-amber-800' : 'text-text-secondary'}`}>
                  {minutesWithoutRate ? 'Add the pay per hour to count this time.' : 'We remember your hourly pay for the next dish.'}
                </p>
              </fieldset>

              <fieldset>
                <legend className="text-sm font-bold text-text">Overhead</legend>
                <p className="text-xs leading-relaxed text-text-secondary">Your share of rent, energy, fees and other running costs.</p>
                <div className="mt-2 grid grid-cols-2 items-start gap-3">
                  <SelectField label="Work it out as" value={extras.overheadType} onChange={(overheadType) => update({ overheadType })} options={[['amount', 'Per batch'], ['percent', '% of ingredients']]} />
                  <Field
                    label={extras.overheadType === 'percent' ? 'Percent' : 'Amount'}
                    prefix={extras.overheadType === 'percent' ? undefined : currency}
                    suffix={extras.overheadType === 'percent' ? '%' : undefined}
                    value={extras.overheadValue}
                    onChange={(overheadValue) => update({ overheadValue })}
                    error={extraCostError(extras.overheadValue, extras.overheadType)}
                    placeholder={extras.overheadType === 'percent' ? 'e.g. 10' : '0.00'}
                  />
                </div>
              </fieldset>
              <p className="border-t border-border pt-3 text-xs leading-relaxed text-text-secondary">
                These extra costs show on the website only, not in the phone app. Your food cost % still counts ingredients only.
              </p>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
