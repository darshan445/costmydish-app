'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { PasteReport } from '@/components/PasteReport';
import { PublicSaveDish } from '@/components/PublicSaveDish';
import { Field, quietButton, RemoveButton, Row, SelectField } from '@/components/ToolKit';
import { getCurrency, localizeRows } from '@/lib/currency';
import { editorRow, rowNeeds, useUnitOptions as usedUnitChoices, withBuyUnit } from '@/lib/dish-rows';
import { formatMoney, positiveNumberError, priceError, sellingUnitWord, SELLING_UNITS, toSellingUnit, typedError, UNIT_OPTIONS, wholeNumberError } from '@/lib/food-cost';
import { homeCost, recipeFromText, recipeText } from '@/lib/home-recipe';
import { keepWork, LABEL_KEY } from '@/lib/pending-nutrition';
import { PRESETS } from '@/lib/presets';
import { handOffRecipe } from '@/lib/recipe-handoff';
import { kindOf } from '@/lib/recipe-reader';
import { parseIngredientLine } from '@/lib/recipe-scale';
import { useCurrencyCode } from '@/lib/use-currency';

const EXAMPLE = PRESETS.cookies;
const FIELDS = ['name', 'buyPrice', 'buyQty', 'buyUnit', 'useQty', 'useUnit'];
const quantity = (value) => positiveNumberError(value, 'quantity');
const withChoose = (unit, options) => (unit ? options : [['', 'Unit'], ...options]);
const unitLabel = (unit) => UNIT_OPTIONS.flatMap((group) => group.units).find(([value]) => value === unit)?.[1] ?? '';

function start(text, imperial) {
  // Only a dish name: an empty list to type into
  if (text != null && kindOf(text) === 'name' && /[a-z]{2}/i.test(text)) return { name: text.trim().slice(0, 80), makes: '', yieldUnit: 'serving', rows: [], unread: [], tooLong: false, named: true };
  if (text != null) return recipeFromText(text, { imperial });
  return { name: EXAMPLE.dishName, makes: EXAMPLE.makes, yieldUnit: toSellingUnit(EXAMPLE.unitWord), rows: null, unread: [], tooLong: false };
}

/** One ingredient: what the recipe uses, and the two things only the cook knows: the price and the pack. */
function PriceRow({ row, symbol, onChange, onRemove }) {
  const needs = rowNeeds(row);
  const editUse = needs === 'weight' || needs === 'amount' || row.editUse;
  return (
    <li className="border-t border-border py-3 first:border-0" data-testid="price-row" data-needs={needs}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-bold text-text [overflow-wrap:anywhere]">
          {row.name} <span className="font-normal text-text-secondary">· uses {row.useQty} {row.useUnit === 'each' ? '' : unitLabel(row.useUnit)}</span>
        </p>
        <RemoveButton label={`Remove ${row.name}`} onClick={onRemove} />
      </div>
      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <Field label="You paid" prefix={symbol} value={row.buyPrice} onChange={(value) => onChange({ buyPrice: value })} error={typedError(priceError, row.buyPrice)} placeholder="0.00" />
        <Field label="For a pack of" value={row.buyQty} onChange={(value) => onChange({ buyQty: value })} error={typedError(quantity, row.buyQty)} placeholder="Size" />
        <SelectField label="Unit" value={row.buyUnit} onChange={(value) => onChange(withBuyUnit(row, value))} options={withChoose(row.buyUnit, UNIT_OPTIONS)} />
      </div>
      {editUse ? (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Field label={`${row.name}: amount used`} value={row.useQty} onChange={(value) => onChange({ useQty: value, editUse: true })} error={typedError(quantity, row.useQty)} hint={needs === 'weight' ? 'Type it in the same kind of unit as the pack.' : undefined} />
          <SelectField label="Unit used" value={row.useUnit} onChange={(value) => onChange({ useUnit: value, editUse: true })} options={withChoose(row.useUnit, usedUnitChoices(row))} />
        </div>
      ) : null}
    </li>
  );
}

/** One more ingredient, typed on one line. */
function AddLine({ onAdd, first }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  function add(submit) {
    submit.preventDefault();
    if (!text.trim()) return;
    if (!onAdd(text)) { setError('Type a name too, like “200 g butter”.'); return; }
    setText('');
  }
  return (
    <form onSubmit={add} className="mt-3">
      <div className="flex items-end gap-2">
        <Field className="min-w-0 flex-1" label={first ? 'Add the first ingredient' : 'Add an ingredient'} type="text" value={text} onChange={(value) => { setText(value); setError(''); }} placeholder="e.g. 200 g butter" maxLength={160} />
        <button type="submit" disabled={!text.trim()} className={quietButton}>Add</button>
      </div>
      {error ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p> : null}
    </form>
  );
}

/** The recipe with a price field per ingredient, and its cost. text: null opens the example. */
export function HomeCosterResult({ text, event, onRestart }) {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const [first] = useState(() => start(text, code === 'USD'));
  const [name, setName] = useState(first.name);
  const [makes, setMakes] = useState(first.makes);
  const [yieldUnit, setYieldUnit] = useState(first.yieldUnit);
  const [edited, setEdited] = useState(first.rows);
  const heading = useRef(null);
  // Example prices follow the currency until one is changed
  const rows = edited ?? localizeRows(EXAMPLE.rows, code).map((values, index) => ({ wastePercent: '', ...Object.fromEntries(FIELDS.map((field, i) => [field, values[i]])), id: `example-${index}` }));
  const cost = homeCost(rows, makes);
  const word = sellingUnitWord(yieldUnit);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    event('home_recipe_read', { ingredient_count: first.rows?.length ?? EXAMPLE.rows.length, unread_count: first.unread.length, example: text == null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per recipe
  }, []);

  const change = (id, patch) => setEdited(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  function addLine(typed) {
    const row = editorRow(parseIngredientLine(typed), { unitSystem: code === 'USD' ? 'imperial' : 'metric' });
    if (!row.name) return false;
    setEdited([...rows, { ...row, id: `added-${Date.now()}` }]);
    return true;
  }
  const recipe = () => ({ name, text: recipeText(rows), servings: makes });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-extrabold text-text outline-none">{rows.length ? 'Now type what you paid' : first.named ? `What goes in ${first.name}?` : 'We found no ingredients'}</h2>
        <button type="button" onClick={onRestart} className="min-h-11 text-sm font-bold text-primary underline">{text == null ? 'Paste my own recipe' : 'Start again'}</button>
      </div>
      <div role="status">
        {text == null ? <p className="text-sm text-text-secondary">This is an example with example prices. Change any of them.</p> : null}
        {text != null && rows.length === 0 && first.rows.length === 0 && !first.named ? <p className="text-sm text-text-secondary">Put one ingredient on each line with its amount, like “2 cups flour”, or add them here.</p> : null}
        <PasteReport unread={first.unread} tooLong={first.tooLong} />
      </div>
      {rows.length ? null : <AddLine onAdd={addLine} first />}
      {rows.length ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 @md/calc:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <Field className="col-span-2 @md/calc:col-span-1" label="Dish name" type="text" value={name} onChange={setName} placeholder="What is it called?" maxLength={80} />
            <Field label="Yield" type="numeric" value={makes} onChange={setMakes} error={typedError(wholeNumberError, makes)} placeholder="How many" />
            <SelectField label="Yield unit" value={yieldUnit} onChange={setYieldUnit} options={SELLING_UNITS} />
          </div>
          <div className="mb-2 mt-3 flex flex-col gap-2 @md/calc:flex-row @md/calc:items-center @md/calc:justify-between @md/calc:gap-3">
            <p className="text-xs text-text-secondary">Remove water and anything else you don’t pay for.</p>
            <CurrencySelect />
          </div>
          <ul className="mt-1 max-h-[26rem] overflow-y-auto overscroll-contain rounded-xl border border-border px-3" tabIndex={0} aria-label="Ingredients and what you paid">
            {rows.map((row) => <PriceRow key={row.id} row={row} symbol={symbol} onChange={(patch) => change(row.id, patch)} onRemove={() => setEdited(rows.filter((other) => other.id !== row.id))} />)}
          </ul>
          <AddLine onAdd={addLine} />
          <div className="mt-3 rounded-2xl bg-surface-alt px-4 py-2" aria-live="polite" data-testid="home-cost">
            {cost.complete ? (
              <>
                <Row label="Whole recipe" value={formatMoney(cost.total, symbol)} />
                <Row label={`Cost per ${word}`} value={cost.perUnit == null ? '—' : formatMoney(cost.perUnit, symbol)} strong />
                <Row label="Price at 30% food cost" value={cost.suggested == null ? '—' : formatMoney(cost.suggested, symbol)} strong tone="good" />
                {cost.madeOk ? null : <p className="pb-2 text-xs font-semibold text-amber-800">Type how many the recipe makes to see the cost of one.</p>}
              </>
            ) : (
              <Row label={`${cost.priced} of ${rows.length} priced`} value={`${formatMoney(cost.total, symbol)} so far`} />
            )}
          </div>
          <p className="mt-3 text-sm text-text-secondary">
            Same recipe, next step:{' '}
            <Link href="/recipe-nutrition-calculator" onClick={() => handOffRecipe(recipe())} className="font-semibold text-primary underline">calories per serving</Link> or a{' '}
            <Link href="/nutrition-label-maker" onClick={() => keepWork(LABEL_KEY, { ...recipe(), finished: '', finishedUnit: 'g', choices: {} })} className="font-semibold text-primary underline">nutrition label</Link>.
          </p>
          <PublicSaveDish
            canSave={cost.complete && cost.madeOk}
            currencyCode={code}
            dish={{ name: name.trim() || 'My recipe', yieldQty: makes, yieldUnit, targetPercent: '30', sellingPrice: '', ingredients: rows }}
          />
        </>
      ) : null}
    </div>
  );
}
