'use client';

import { useEffect, useState } from 'react';
import { IngredientNameInput } from '@/components/IngredientNameInput';
import { rowNeeds, usedUnits, weightFromFood } from '@/lib/dish-rows';
import { NAME_MAX_LENGTH, UNIT_OPTIONS, formatMoney, positiveNumberError, priceError, typedError, unitFamily, wastePercentError } from '@/lib/food-cost';
import { sameAsLibrary } from '@/lib/library-match';
import { Field, RemoveButton, UnitSelect, inputClass, labelClass, linkButtonClass } from './fields';

const UNIT_LABELS = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));
const NEEDS_LABEL = { name: 'Needs a name', amount: 'Add amount', weight: 'Needs a weight', price: 'Needs price', fix: 'Check numbers' };
const PACKS = {
  metric: { weight: [['500', 'g'], ['1', 'kg'], ['2', 'kg']], volume: [['500', 'ml'], ['1', 'l'], ['2', 'l']], count: [['1', 'each'], ['1', 'dozen'], ['30', 'each']] },
  imperial: { weight: [['16', 'oz'], ['1', 'lb'], ['5', 'lb']], volume: [['16', 'fl_oz'], ['1', 'quart'], ['1', 'gallon']], count: [['1', 'each'], ['1', 'dozen'], ['30', 'each']] },
};

const quantityError = (value) => typedError((text) => positiveNumberError(text, 'quantity'), value);
const empty = (value) => !String(value).trim();

/** "each" and "piece" read better left out: "3", not "3 each". */
export function amountText(quantity, unit) {
  if (['each', 'piece'].includes(unit)) return String(quantity);
  return `${quantity} ${UNIT_LABELS[unit] ?? unit}${unit === 'cup' && Number(quantity) > 1 ? 's' : ''}`;
}
const packText = (quantity, unit) => (['each', 'piece'].includes(unit) ? (Number(quantity) === 1 ? 'one' : `${quantity} pieces`) : amountText(quantity, unit));

/** What a cup, or one, of the ingredient weighs in the USDA list, as a button that fills it in. */
function WeightIdea({ row, onUse }) {
  const [match, setMatch] = useState(null);
  const { name } = row;
  useEffect(() => {
    let current = true;
    fetch('/api/foods', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ names: [name] }) })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (current) setMatch(data?.matches?.[0]?.sure ? data.matches[0] : null); })
      .catch(() => {});
    return () => { current = false; };
  }, [name]);
  const grams = match && weightFromFood(row, match.food, match.one);
  if (!grams) return null;
  return (
    <button type="button" onClick={() => onUse(grams)} className="col-span-6 min-h-11 rounded-lg border border-primary bg-surface px-3 py-2 text-left text-sm font-semibold text-primary">
      Use {grams} g <span className="font-normal text-text-secondary">(about, from the USDA food list)</span>
    </button>
  );
}

function PriceForm({ row, needs, symbol, unitSystem, libraryItem, fromLibrary, onChange, onPick, onNext, nextLabel }) {
  const label = row.name.trim() || 'this ingredient';
  const estimate = row.priceFrom === 'estimate';
  const onEnter = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    onNext();
  };
  const family = unitFamily(row.buyUnit);
  const packs = PACKS[unitSystem][['cup', 'tbsp', 'tsp'].includes(row.buyUnit) ? 'weight' : family] ?? [];
  const showPacks = row.packGuess || (empty(row.buyQty) && empty(row.buyPrice)) || needs === 'price';
  return (
    <>
      <div className="grid grid-cols-6 items-start gap-2 sm:gap-3">
        <Field className="col-span-2" label="I paid" prefix={symbol} value={row.buyPrice} onChange={(value) => onChange({ buyPrice: value })} error={typedError(priceError, row.buyPrice)} missing={empty(row.buyPrice)} placeholder="0.00" aria-label={`Price you paid for ${label}`} data-f="price" enterKeyHint="next" onKeyDown={onEnter} />
        <Field className="col-span-2" label="Pack size" value={row.buyQty} onChange={(value) => onChange({ buyQty: value })} error={quantityError(row.buyQty)} missing={empty(row.buyQty)} placeholder="Size" aria-label={`Pack size of ${label}`} data-f="size" enterKeyHint="next" onKeyDown={onEnter} />
        <UnitSelect className="col-span-2" label="Unit" name={`Pack unit of ${label}`} value={row.buyUnit} onChange={(value) => onChange({ buyUnit: value })} />
        {showPacks && packs.length ? (
          <div className="col-span-6 flex flex-wrap items-center gap-2" role="group" aria-label="Common pack sizes">
            {packs.map(([size, unit]) => {
              const on = row.buyQty === size && row.buyUnit === unit;
              return (
                <button key={`${size}${unit}`} type="button" aria-pressed={on} onClick={() => onChange({ buyQty: size, buyUnit: unit })} className={`min-h-11 rounded-full border px-3.5 text-sm font-semibold ${on ? 'border-primary bg-primary/10 text-primary-dark' : 'border-border bg-surface text-text-secondary'}`}>
                  {unit === 'each' ? (size === '1' ? 'One' : size) : unit === 'dozen' ? 'Dozen' : amountText(size, unit)}
                </button>
              );
            })}
          </div>
        ) : null}
        {row.packGuess && !empty(row.buyQty) ? <p className="col-span-6 text-xs leading-relaxed text-amber-800">{packText(row.buyQty, row.buyUnit)} is our guess. Change it if your pack is different.</p> : null}
        {needs === 'weight' ? (
          <>
            <p className="col-span-6 text-sm font-semibold leading-relaxed text-text">
              You buy this by {UNIT_LABELS[row.buyUnit]}. How much is {amountText(row.useQty, row.useUnit)}?
            </p>
            {unitFamily(row.buyUnit) === 'weight' ? <WeightIdea row={row} onUse={(grams) => onChange({ useQty: grams, useUnit: 'g' })} /> : null}
            <Field className="col-span-3" label="Amount used" value={row.useQty} onChange={(value) => onChange({ useQty: value })} error={quantityError(row.useQty)} missing aria-label={`Amount of ${label} used`} data-f="weight" enterKeyHint="next" onKeyDown={onEnter} />
            <UnitSelect className="col-span-3" label="Unit" name={`Unit of ${label} used`} value={row.useUnit} onChange={(value) => onChange({ useUnit: value })} options={usedUnits(row)} />
          </>
        ) : null}
      </div>
      {estimate ? <p className="mt-2 text-xs leading-relaxed text-text-secondary">This price is an estimate. Put in what you pay, or use it as it is.</p> : null}
      {fromLibrary ? <p className="mt-2 text-xs font-semibold text-primary">From your Library</p> : null}
      {libraryItem && !fromLibrary && !empty(row.buyPrice) ? (
        <p className="mt-2 text-xs leading-relaxed text-amber-800">
          Your Library has {formatMoney(Number(libraryItem.purchase_price), symbol)} for {packText(Number(libraryItem.purchase_quantity), libraryItem.purchase_unit)}. You can choose which price to keep when you save.{' '}
          <button type="button" onClick={() => onPick(libraryItem)} className="min-h-8 font-semibold underline">Use the Library price</button>
        </p>
      ) : null}
      <button type="button" onClick={onNext} className="mt-3 min-h-11 rounded-full bg-primary px-5 text-sm font-bold text-white">{estimate ? 'Use this price' : nextLabel}</button>
    </>
  );
}

function DetailsForm({ row, symbol, library, usedKeys, onChange, onPick, onNext, nextLabel }) {
  const label = row.name.trim() || 'this ingredient';
  const onEnter = (event) => {
    if (event.key !== 'Enter' || event.defaultPrevented) return;
    event.preventDefault();
    onNext();
  };
  return (
    <>
      <div className="grid grid-cols-6 items-start gap-2 sm:gap-3">
        <div className="col-span-6 sm:col-span-3">
          <span className={labelClass}>Ingredient</span>
          <IngredientNameInput value={row.name} onChange={(value) => onChange({ name: value })} onPick={onPick} library={library} usedKeys={usedKeys} currency={symbol} className={inputClass} maxLength={NAME_MAX_LENGTH} />
        </div>
        <Field className="col-span-3 sm:col-span-2" label="Amount used" value={row.useQty} onChange={(value) => onChange({ useQty: value })} error={quantityError(row.useQty)} missing={empty(row.useQty)} placeholder="e.g. 200" aria-label={`Amount of ${label} used`} data-f="amount" enterKeyHint="next" onKeyDown={onEnter} />
        <UnitSelect className="col-span-3 sm:col-span-1" label="Unit" name={`Unit of ${label} used`} value={row.useUnit} onChange={(value) => onChange({ useUnit: value })} options={usedUnits(row)} />
        <Field className="col-span-6 sm:col-span-3" label="Waste or trim (optional)" suffix="%" value={row.wastePercent} onChange={(value) => onChange({ wastePercent: value })} error={typedError(wastePercentError, row.wastePercent)} hint="Peel, bones or trim you throw away." placeholder="0" />
      </div>
      {row.said ? <p className="mt-2 text-xs leading-relaxed text-text-secondary [overflow-wrap:anywhere]">Recipe says “{row.said}”</p> : null}
      <button type="button" onClick={onNext} className="mt-3 min-h-11 rounded-full bg-primary px-5 text-sm font-bold text-white">{nextLabel}</button>
    </>
  );
}

/**
 * One ingredient on one line: name and amount on the left, cost and where its price comes from on the right.
 * open: '' | 'price' (what was paid) | 'details' (name, amount, unit, waste). Only one row is open at a time.
 */
export function IngredientRow({ row, open, cost, currency, unitSystem, library, libraryItem, usedKeys, hasNext, onChange, onOpen, onPick, onRemove, onNext, onSure }) {
  const needs = rowNeeds(row);
  const done = needs === 'done';
  const estimate = done && row.priceFrom === 'estimate';
  const label = row.name.trim() || 'New ingredient';
  const fromLibrary = Boolean(libraryItem) && sameAsLibrary(libraryItem, row);
  const tag = done ? (estimate ? 'Estimate' : 'Your price') : NEEDS_LABEL[needs];
  const tagClass = !done ? 'bg-amber-100 text-amber-900' : estimate ? 'border border-dashed border-text-secondary/60 text-text-secondary' : 'bg-primary/10 text-primary-dark';
  const wrongUse = needs === 'fix' && (quantityError(row.useQty) || typedError(wastePercentError, row.wastePercent));
  const tagOpens = ['name', 'amount'].includes(needs) || wrongUse ? 'details' : 'price';
  const amount = empty(row.useQty) ? '' : amountText(row.useQty, row.useUnit);
  const toggle = (which) => onOpen(row.id, open === which ? '' : which);
  // Done closes the row, so it only says Next when there is another one to go to
  const nextLabel = hasNext ? 'Next' : 'Done';

  return (
    <li data-row={row.id} data-testid="ingredient-row" data-needs={needs} data-price={done ? (estimate ? 'estimate' : 'own') : 'none'} className={open ? 'bg-surface-alt/70' : ''}>
      <div className="flex items-stretch">
        <button type="button" onClick={() => toggle('details')} aria-expanded={open === 'details'} aria-label={`Edit ${label}${amount ? `, ${amount}` : ''}`} className="min-h-14 min-w-0 flex-1 py-2 pl-3 pr-2 text-left sm:pl-4">
          <span className="block text-sm font-bold leading-snug text-text [overflow-wrap:anywhere]">{label}</span>
          <span className={`block text-xs leading-relaxed ${amount ? 'text-text-secondary' : 'font-semibold text-amber-800'}`}>
            {amount || 'No amount yet'}{Number(row.wastePercent) > 0 ? ` · ${row.wastePercent}% waste` : ''}
          </span>
        </button>
        <button type="button" onClick={() => toggle(tagOpens)} aria-expanded={open === tagOpens} aria-label={`${tag} for ${label}${done ? `, costs ${formatMoney(cost, currency)}` : ''}`} className="flex min-h-14 shrink-0 flex-col items-end justify-center gap-0.5 px-1 py-2">
          {done ? <span className="text-sm font-bold leading-tight text-text">{formatMoney(cost, currency)}</span> : null}
          <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold leading-tight ${tagClass}`}>{tag}</span>
        </button>
        <span className="flex items-center"><RemoveButton label={`Remove ${label}`} onClick={() => onRemove(row.id)} /></span>
      </div>
      {row.unsure && !amount ? (
        row.said ? <p className="px-3 pb-2 text-xs leading-relaxed text-text-secondary [overflow-wrap:anywhere] sm:px-4">Recipe says “{row.said}”</p> : null
      ) : row.unsure ? (
        <div className="flex flex-wrap items-center gap-x-4 px-3 pb-1 sm:px-4" data-testid="unsure">
          <p className="py-1 text-xs leading-relaxed text-amber-900 [overflow-wrap:anywhere]"><strong>Check this one.</strong> {row.said ? `Recipe says “${row.said}”` : 'We weren’t sure about it.'}</p>
          <button type="button" onClick={() => onSure(row.id)} aria-label={`${label} is right`} className={linkButtonClass}>It’s right</button>
        </div>
      ) : null}
      {open ? (
        <div className="px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
          {open === 'price' ? (
            <PriceForm row={row} needs={needs} symbol={currency} unitSystem={unitSystem} libraryItem={libraryItem} fromLibrary={fromLibrary} onChange={(patch) => onChange(row.id, patch)} onPick={(item) => onPick(row.id, item)} onNext={() => onNext(row.id)} nextLabel={nextLabel} />
          ) : (
            <DetailsForm row={row} symbol={currency} library={library} usedKeys={usedKeys} onChange={(patch) => onChange(row.id, patch)} onPick={(item) => onPick(row.id, item)} onNext={() => onNext(row.id)} nextLabel={nextLabel} />
          )}
        </div>
      ) : null}
    </li>
  );
}

/** "Salt to taste": part of the recipe, not of the cost. */
export function NotCostedRow({ text, onAmount, onRemove }) {
  return (
    <li className="flex items-center" data-testid="not-costed">
      <p className="min-w-0 flex-1 py-2 pl-3 pr-2 text-xs leading-relaxed text-text-secondary [overflow-wrap:anywhere] sm:pl-4">{text} · not costed</p>
      <button type="button" onClick={onAmount} aria-label={`Add an amount for ${text}`} className="min-h-11 shrink-0 px-2 text-xs font-semibold text-primary hover:underline">Add amount</button>
      <RemoveButton label={`Remove ${text}`} onClick={onRemove} />
    </li>
  );
}
