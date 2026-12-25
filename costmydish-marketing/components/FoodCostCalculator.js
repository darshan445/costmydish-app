'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MARGIN_LABELS,
  NAME_MAX_LENGTH,
  SELLING_UNITS,
  UNIT_OPTIONS,
  cakePrice,
  compatibleUnitOptions,
  defaultUsedUnit,
  dishSummary,
  foodCostPercentError,
  formatMoney,
  formatPercent,
  parsePositive,
  portionCost,
  positiveNumberError,
  priceError,
  sellingUnitWord,
  toSellingUnit,
  typedError,
  unitFamily,
  wastePercentError,
  wholeNumberError,
} from '@/lib/food-cost';
import { CurrencySelect } from '@/components/CurrencySelect';
import { IngredientNameInput } from '@/components/IngredientNameInput';
import { PasteRecipeDialog } from '@/components/PasteRecipeDialog';
import { PublicExtraCosts } from '@/components/PublicExtraCosts';
import { RecipeIngredientCard } from '@/components/RecipeIngredientCard';
import { RecipePickerDialog } from '@/components/RecipePickerDialog';
import { PublicSaveDish, SaveLosingDish } from '@/components/PublicSaveDish';
import { SuggestIngredientsDialog } from '@/components/SuggestIngredientsDialog';
import { track } from '@/lib/analytics';
import { rowCost, unitCanStay, usedText, usedUnitOptions, withFraction } from '@/lib/dish-rows';
import { NOT_COUNTED } from '@/lib/dish-status';
import { canSaveEarly, isCostedRow, isFilledRow, unfinishedRowCount } from '@/lib/dish-save-rule';
import { EMPTY_EXTRAS, extrasAreValid, fullCost as countFullCost, fullPrice, hasExtras } from '@/lib/full-cost';
import { libraryRowFields, nameKey, sameAsLibrary } from '@/lib/library-match';
import { findLibraryMatch, hasMoreStoredSuggestions, namesLooselyMatch, resolveSuggestedIngredientNames } from '@/lib/suggest-ingredients';
import { recipeRow } from '@/lib/made-recipes';
import { pastedRows } from '@/lib/paste-recipe';
import { BASE_CURRENCY, getCurrency, localPriceText, localizeRows } from '@/lib/currency';
import { CAKE_EXTRAS, PRESETS } from '@/lib/presets';
import { decimalQuantity, quantityError } from '@/lib/recipe-scale';
import { startUnits, unitSystemFor } from '@/lib/unit-system';
import { useCurrencyCode } from '@/lib/use-currency';

let rowId = 0;
function nextRowId() {
  rowId += 1;
  return `row-${rowId}`;
}

function makeRow([name = '', buyPrice = '', buyQty = '1', buyUnit = 'kg', useQty = '', useUnit = 'g', wastePercent = '', pasted = '', recipeId = ''] = [], id = nextRowId()) {
  // pasted: the person's own words, when the row came from a pasted recipe · recipeId: one of the person's own recipes
  return { id, name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, pasted, recipeId };
}

/** An example value that follows the visitor's currency until they type over it. */
function useExampleValue(example, code, from = BASE_CURRENCY) {
  const [typed, setTyped] = useState(null);
  return [typed ?? localPriceText(example, code, from), setTyped];
}

const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
const labelClass = 'mb-1 block text-xs font-semibold text-text-secondary';
const sectionLabelClass = 'mb-2 block text-[11px] font-bold uppercase tracking-wider text-primary';

/** Text or number field with the app's inline error style (red border + message under the box). */
function Field({ label, value, onChange, error, hint, placeholder, numeric = 'decimal', prefix, suffix, maxLength, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>{label}</span>
      <span className={`flex items-center rounded-lg border bg-surface transition focus-within:ring-2 ${error ? 'border-red-500 focus-within:ring-red-500/15' : 'border-border focus-within:border-primary focus-within:ring-primary/15'}`}>
        {prefix ? <span className="pl-3 text-sm font-medium text-text">{prefix}</span> : null}
        <input
          inputMode={numeric === 'integer' ? 'numeric' : numeric === 'decimal' ? 'decimal' : 'text'}
          className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2.5 text-sm text-text outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
        />
        {suffix ? <span className="pr-3 text-sm text-text-secondary">{suffix}</span> : null}
      </span>
      {error ? (
        <span className="mt-1 block text-xs font-semibold text-red-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-text-secondary">{hint}</span>
      ) : null}
    </label>
  );
}

function UnitSelect({ value, onChange, label, options = UNIT_OPTIONS }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      {value ? null : <option value="" disabled>Choose unit</option>}
      {options.map((group) => (
        <optgroup key={group.group} label={group.group}>
          {group.units.map(([unitValue, unitLabel]) => (
            <option key={unitValue} value={unitValue}>{unitLabel}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function SellingUnitSelect({ value, onChange }) {
  return (
    <select aria-label="Unit" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      {SELLING_UNITS.map(([unitValue, unitLabel]) => (
        <option key={unitValue} value={unitValue}>{unitLabel}</option>
      ))}
    </select>
  );
}

/** partial: labor and packaging aren't in the cost yet, so "On target" would say too much. */
function StatusPill({ status, partial = false }) {
  if (!status) return null;
  if (partial && status === 'good') return <span className="inline-block rounded-full border border-border bg-surface-alt px-3 py-1 text-xs font-bold text-text-secondary">{NOT_COUNTED}</span>;
  const styles = {
    good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    loss: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${styles[status]}`}>
      {MARGIN_LABELS[status]}
    </span>
  );
}

const SPOON_UNITS = ['cup', 'tbsp', 'tsp'];
/** A phone's number pad has no "/", so the usual fractions are buttons. */
function FractionButtons({ value, onChange, name }) {
  return (
    <div className="mt-2 grid grid-cols-5 gap-1.5" role="group" aria-label={`Fractions for ${name || 'this ingredient'}`}>
      {['¼', '⅓', '½', '⅔', '¾'].map((glyph) => (
        <button key={glyph} type="button" onClick={() => onChange(withFraction(value, glyph))} aria-label={`Set the fraction to ${glyph}`} className="min-h-11 rounded-lg border border-border bg-surface text-base font-semibold text-text transition hover:border-primary/40 @2xl:min-h-9">
          {glyph}
        </button>
      ))}
    </div>
  );
}

/** Autosave state of the new-dish draft (dashboard). */
function DraftStatus({ status }) {
  if (!status) return null;
  const label = status === 'saving' ? 'Saving…' : status === 'saved' ? '✓ Draft saved' : 'Couldn’t save draft in this browser';
  return (
    <span role="status" aria-live="polite" className={`text-xs ${status === 'failed' ? 'text-amber-700' : 'text-text-secondary'}`}>
      {label}
    </span>
  );
}

function ResultRow({ label, value, strong = false, tone }) {
  const toneClass = tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text';
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`${strong ? 'text-xl font-extrabold' : 'text-base font-bold'} ${toneClass}`}>{value}</span>
    </div>
  );
}

function QuickCalculator({ currency, code }) {
  const [plateCost, setPlateCost] = useExampleValue('3.20', code);
  const [sellingPrice, setSellingPrice] = useExampleValue('12.00', code);
  const [target, setTarget] = useState('30');

  const costError = typedError(priceError, plateCost);
  const cost = costError ? 0 : (parsePositive(plateCost) ?? 0);
  const summary = dishSummary({ totalCost: cost, quantityMade: 1, targetPercent: target, sellingPrice });

  return (
    <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_320px]">
      <div className="grid gap-4 @xl:grid-cols-3">
        <Field label="Cost per plate" prefix={currency} value={plateCost} onChange={setPlateCost} error={costError} placeholder="0.00" />
        <Field label="Your price per plate" prefix={currency} value={sellingPrice} onChange={setSellingPrice} error={typedError(priceError, sellingPrice)} placeholder="Optional" />
        <Field label="Food cost target" suffix="%" value={target} onChange={setTarget} error={typedError(foodCostPercentError, target)} placeholder="30" hint="Most restaurants aim for 28–35%." />
        <p className="text-xs leading-relaxed text-text-secondary @xl:col-span-3">
          Food cost % = ingredient cost ÷ selling price × 100. Don’t know your plate cost yet? Use the recipe calculator below
          to add up each ingredient.
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <ResultRow label="Food cost" value={formatPercent(summary.foodCostPercent)} strong />
        <ResultRow
          label="Profit per plate"
          value={formatMoney(summary.profit, currency)}
          tone={summary.profit != null ? (summary.profit < 0 ? 'bad' : 'good') : undefined}
        />
        <ResultRow label="Suggested per plate" value={formatMoney(summary.suggestedPrice, currency)} />
        <div className="mt-3"><StatusPill status={summary.status} /></div>
      </div>
    </div>
  );
}

/** Period (actual) food cost from stock counts: (opening + purchases − closing) ÷ food sales × 100. */
function InventoryCalculator({ currency, code }) {
  const [opening, setOpening] = useExampleValue('8000', code);
  const [purchases, setPurchases] = useExampleValue('5000', code);
  const [closing, setClosing] = useExampleValue('7000', code);
  const [sales, setSales] = useExampleValue('20000', code);
  const [target, setTarget] = useState('30');

  // Stock can be 0 (a new kitchen), so these fields accept 0; sales must be above 0.
  const amountError = (text) => {
    const t = String(text ?? '').trim();
    if (t === '') return 'Enter an amount (0 if none)';
    if (t.includes(',')) return 'Remove the comma, e.g. 1500';
    const n = Number(t);
    if (!Number.isFinite(n)) return 'Enter a valid amount';
    if (n < 0) return 'Amount can’t be below 0';
    return null;
  };
  const errors = {
    opening: amountError(opening),
    purchases: amountError(purchases),
    closing: amountError(closing),
    sales: typedError(priceError, sales),
  };
  const o = errors.opening ? null : Number(String(opening).trim());
  const p = errors.purchases ? null : Number(String(purchases).trim());
  const c = errors.closing ? null : Number(String(closing).trim());
  const used = o != null && p != null && c != null ? o + p - c : null;
  const usedError = used != null && used < 0 ? 'Closing stock is more than opening stock plus purchases.' : null;
  const summary = dishSummary({ totalCost: used != null && used > 0 ? used : 0, quantityMade: 1, targetPercent: target, sellingPrice: sales });

  return (
    <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_320px]">
      <div className="grid gap-4 @xl:grid-cols-2">
        <Field label="Opening stock (start of period)" prefix={currency} value={opening} onChange={setOpening} error={errors.opening} placeholder="0.00" />
        <Field label="Food purchases in the period" prefix={currency} value={purchases} onChange={setPurchases} error={errors.purchases} placeholder="0.00" />
        <Field label="Closing stock (end of period)" prefix={currency} value={closing} onChange={setClosing} error={errors.closing ?? usedError} placeholder="0.00" />
        <Field label="Food sales in the period" prefix={currency} value={sales} onChange={setSales} error={errors.sales} placeholder="0.00" />
        <Field label="Food cost target" suffix="%" value={target} onChange={setTarget} error={typedError(foodCostPercentError, target)} placeholder="30" hint="Most restaurants aim for 28–35%." />
        <p className="text-xs leading-relaxed text-text-secondary @xl:col-span-2">
          Food cost % = (opening stock + purchases − closing stock) ÷ food sales × 100. Use the same period (a week or a month)
          for every number, and count stock at cost price.
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <ResultRow label="Food used (cost of goods sold)" value={formatMoney(used != null && used >= 0 ? used : null, currency)} />
        <ResultRow label="Food cost" value={formatPercent(usedError ? null : summary.foodCostPercent)} strong />
        <ResultRow
          label="Gross profit on food"
          value={formatMoney(usedError ? null : summary.profit, currency)}
          tone={summary.profit != null && !usedError ? (summary.profit < 0 ? 'bad' : 'good') : undefined}
        />
        <div className="mt-3"><StatusPill status={usedError ? null : summary.status} /></div>
      </div>
    </div>
  );
}

/** Portion cost of one ingredient: price paid ÷ pack × portion ÷ (1 − waste %), and the price at a target food cost %. */
function PortionCalculator({ currency, code }) {
  const [buyPrice, setBuyPrice] = useExampleValue('11.99', code);
  const [buyQty, setBuyQty] = useState('1');
  const [buyUnit, setBuyUnitValue] = useState('lb');
  const [portionQty, setPortionQty] = useState('8');
  const [portionUnit, setPortionUnit] = useState('oz');
  const [wastePercent, setWastePercent] = useState('10');
  const [target, setTarget] = useState('30');
  const setBuyUnit = (unit) => {
    setBuyUnitValue(unit);
    if (unitFamily(unit) !== unitFamily(portionUnit)) setPortionUnit(defaultUsedUnit(unit));
  };
  const result = portionCost({ buyPrice, buyQty, buyUnit, portionQty, portionUnit, wastePercent, targetPercent: target });

  return (
    <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_320px]">
      <div className="grid grid-cols-2 content-start gap-4 @xl:grid-cols-3">
        <Field label="Price paid for the pack" prefix={currency} value={buyPrice} onChange={setBuyPrice} error={typedError(priceError, buyPrice)} placeholder="0.00" className="col-span-2 @xl:col-span-1" />
        <Field label="Pack size" value={buyQty} onChange={setBuyQty} error={typedError((v) => positiveNumberError(v, 'quantity'), buyQty)} placeholder="1" />
        <label className="block">
          <span className={labelClass}>Pack unit</span>
          <UnitSelect label="Pack unit" value={buyUnit} onChange={setBuyUnit} />
        </label>
        <Field label="Portion size" value={portionQty} onChange={setPortionQty} error={typedError((v) => positiveNumberError(v, 'quantity'), portionQty)} placeholder="8" />
        <label className="block">
          <span className={labelClass}>Portion unit</span>
          <UnitSelect label="Portion unit" value={portionUnit} onChange={setPortionUnit} options={compatibleUnitOptions(buyUnit)} />
        </label>
        <Field label="Trim or waste" suffix="%" value={wastePercent} onChange={setWastePercent} error={typedError(wastePercentError, wastePercent)} placeholder="0" />
        <Field label="Food cost target" suffix="%" value={target} onChange={setTarget} error={typedError(foodCostPercentError, target)} placeholder="30" />
        <p className="col-span-2 text-xs leading-relaxed text-text-secondary @xl:col-span-3">
          Portion cost = price paid ÷ pack size × portion size ÷ (1 − waste %). The example is an 8 oz sirloin steak with 10% trim.
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-live="polite">
        <ResultRow label="Cost per portion" value={formatMoney(result.cost, currency)} strong />
        <ResultRow label="Whole portions per pack" value={result.portions ?? '—'} />
        <ResultRow label={`Price at ${foodCostPercentError(target) ? 30 : target}% food cost`} value={formatMoney(result.price, currency)} tone="good" />
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">
          This is one item on the plate. Add the sides, sauce and garnish for the full plate cost.
        </p>
      </div>
    </div>
  );
}

/** Analytics name of each calculator mode (calculator_used). */
const CALCULATOR_NAMES = { quick: 'food-cost-percent', inventory: 'food-cost-inventory', portion: 'portion-cost' };

function CakePricingPanel({ currency, code, totalCost, makes, word }) {
  const [packaging, setPackaging] = useExampleValue(CAKE_EXTRAS.packaging, code);
  const [hours, setHours] = useState(CAKE_EXTRAS.hours);
  const [hourlyRate, setHourlyRate] = useExampleValue(CAKE_EXTRAS.hourlyRate, code);
  const [overheadPercent, setOverheadPercent] = useState(CAKE_EXTRAS.overheadPercent);
  const [profitPercent, setProfitPercent] = useState(CAKE_EXTRAS.profitPercent);

  const result = useMemo(
    () => cakePrice({ ingredientCost: totalCost, packaging, hours, hourlyRate, overheadPercent, profitPercent, portions: makes }),
    [totalCost, packaging, hours, hourlyRate, overheadPercent, profitPercent, makes],
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-3 py-3">
        <Field label="Packaging" prefix={currency} value={packaging} onChange={setPackaging} error={typedError((v) => positiveNumberError(v, 'amount', 1000000), packaging)} placeholder="0" />
        <Field label="Hours of work" value={hours} onChange={setHours} error={typedError((v) => positiveNumberError(v, 'number', 10000), hours)} placeholder="0" />
        <Field label="Your hourly rate" prefix={currency} value={hourlyRate} onChange={setHourlyRate} error={typedError((v) => positiveNumberError(v, 'rate', 1000000), hourlyRate)} placeholder="0" />
        <Field label="Overhead" suffix="%" value={overheadPercent} onChange={setOverheadPercent} error={typedError((v) => positiveNumberError(v, '%', 1000), overheadPercent)} placeholder="0" />
        <Field label="Profit" suffix="%" value={profitPercent} onChange={setProfitPercent} error={typedError((v) => positiveNumberError(v, '%', 1000), profitPercent)} placeholder="0" className="col-span-2" />
      </div>
      <ResultRow label="Your time" value={formatMoney(result.labour, currency)} />
      <ResultRow label="Overhead" value={formatMoney(result.overhead, currency)} />
      <ResultRow label="Total cost" value={formatMoney(result.totalCost, currency)} />
      <ResultRow label="Profit" value={formatMoney(result.price != null ? result.profit : null, currency)} tone="good" />
      <ResultRow label="Price to charge" value={formatMoney(result.price, currency)} strong tone="good" />
      <ResultRow label={`Price per ${word}`} value={formatMoney(result.pricePerPortion, currency)} />
      {result.ingredientShare != null ? (
        <p className="mt-2 text-xs text-text-secondary">
          Ingredients are {formatPercent(result.ingredientShare)} of this price.
        </p>
      ) : null}
    </>
  );
}

// Dashboard: a new dish starts with no ingredient cards; the user adds or suggests them
const BLANK_START = { dishName: '', makes: '', unitWord: 'piece', rows: [] };

/** True when every visible field is valid and at least one ingredient is complete. */
function dishIsSaveable({ rows, lines, makes, target, sellingPrice }) {
  if (wholeNumberError(makes) || foodCostPercentError(target) || (sellingPrice.trim() && priceError(sellingPrice))) return false;
  const filled = rows.filter((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim());
  if (filled.length === 0) return false;
  return filled.every((row) => (
    row.name.trim()
    && !priceError(row.buyPrice)
    && !quantityError(row.buyQty)
    && !quantityError(row.useQty)
    && !wastePercentError(row.wastePercent)
    && lines[row.id]?.cost != null
  ));
}

/** A dish in the save shape (see renderSave) as calculator start values. */
function startFromDish(dish) {
  return {
    dishName: dish.name ?? '',
    makes: dish.yieldQty ?? '',
    unitWord: dish.yieldUnit,
    rows: dish.ingredients.map((row) => [row.name, row.buyPrice, row.buyQty, row.buyUnit, row.useQty, row.useUnit, row.wastePercent, row.pasted, row.recipeId]),
  };
}

/** Under a dashboard row: whether it uses a Library item as saved, differs from it, or is new. */
function LibraryNote({ row, item, currency, onUseLibrary }) {
  if (!row.name.trim()) return null;
  if (!item) {
    return <p className="mt-2 text-xs text-text-secondary">New ingredient — it will be added to your Library when you save.</p>;
  }
  if (item.made) {
    return (
      <p className="mt-2 text-xs text-text-secondary">
        This is one of your recipes, so its cost comes from there.{' '}
        <button type="button" onClick={() => onUseLibrary(row.id, item)} className="font-semibold underline">Use my recipe</button>
      </p>
    );
  }
  if (sameAsLibrary(item, row)) {
    return <p className="mt-2 text-xs font-semibold text-primary">✓ From your Library</p>;
  }
  const unit = UNIT_OPTIONS.flatMap((group) => group.units).find(([value]) => value === item.purchase_unit)?.[1] ?? item.purchase_unit;
  return (
    <p className="mt-2 text-xs text-amber-700">
      Your Library has {formatMoney(Number(item.purchase_price), currency)} per {Number(item.purchase_quantity)} {unit}
      {Number(item.waste_percent) > 0 ? `, ${Number(item.waste_percent)}% waste` : ''}. You’ll be asked whether to update it when you save.{' '}
      <button type="button" onClick={() => onUseLibrary(row.id, item)} className="font-semibold underline">
        Use Library price
      </button>
    </p>
  );
}

function RecipeCalculator({ currency, code, preset, recipe, recipeCurrency = BASE_CURRENCY, defaultTarget, pricing, costLabel, fullCost, startExtras, blank = false, initial, library, recipes, packaging, renderSave, suggest, draftMode = false, onDraftChange, draftStatus }) {
  const [initialStart] = useState(() => (initial ? startFromDish(initial) : null));
  const start = initialStart ?? (blank ? BLANK_START : recipe ?? PRESETS[preset] ?? PRESETS.cookies);
  const fixedPrices = blank || Boolean(initialStart);
  const from = recipe ? recipeCurrency : BASE_CURRENCY;
  const [dishName, setDishName] = useState(start.dishName);
  const [makes, setMakesText] = useState(String(start.makes));
  const [yieldUnit, setYieldUnit] = useState(() => toSellingUnit(start.unitWord));
  const [target, setTargetText] = useState(String(initial?.targetPercent || defaultTarget || 30));
  const [sellingPrice, setSellingPrice] = useState(initial?.sellingPrice ?? '');
  // As in the app: while a field shows an error, results keep its last valid value
  const [validMakes, setValidMakes] = useState(makes);
  const [validTarget, setValidTarget] = useState(target);
  const setMakes = (value) => {
    setMakesText(value);
    if (value.trim() !== '' && !wholeNumberError(value)) setValidMakes(value);
  };
  const setTarget = (value) => {
    setTargetText(value);
    if (value.trim() !== '' && !foodCostPercentError(value)) setValidTarget(value);
  };
  // Example rows show local prices until the visitor edits them; after that only the symbol changes, as in the app
  const exampleRows = useMemo(
    () => (fixedPrices ? start.rows : localizeRows(start.rows, code, from)).map((row, index) => makeRow(row, `example-${index}`)),
    [fixedPrices, start, code, from],
  );
  const [editedRows, setEditedRows] = useState(null);
  const typedRows = editedRows ?? exampleRows;
  // One of her own recipes costs what it costs now, also in a draft of last week. A recipe that was deleted is an ordinary ingredient again
  const choiceById = useMemo(() => new Map((recipes ?? []).map((choice) => [choice.id, choice])), [recipes]);
  const rows = useMemo(() => (recipes && typedRows.some((row) => row.recipeId) ? typedRows.map((row) => {
    if (!row.recipeId) return row;
    const choice = choiceById.get(row.recipeId);
    return choice ? { ...row, buyPrice: String(choice.cost) } : { ...row, recipeId: '' };
  }) : typedRows), [recipes, typedRows, choiceById]);
  const setRows = (update) => setEditedRows((current) => update(current ?? exampleRows));

  const updateRow = (id, field, value) =>
    setRows((current) => current.map((row) => {
      if (row.id !== id) return row;
      const next = { ...row, [field]: value };
      // Same as the app: changing the purchase unit resets the used unit to a matching one
      if (field === 'buyUnit' && !unitCanStay(row, value)) next.useUnit = defaultUsedUnit(value);
      return next;
    }));
  const removeRow = (id) => setRows((current) => current.filter((row) => row.id !== id));
  const libraryByKey = useMemo(() => new Map((library ?? []).map((item) => [nameKey(item.name), item])), [library]);
  const usedKeysExcept = (id) => new Set(rows.filter((row) => row.id !== id && row.name.trim()).map((row) => nameKey(row.name)));
  // Same as picking from the app's Library list: purchase details come from the Library item
  const pickLibraryItem = (id, item) =>
    setRows((current) => current.map((row) => {
      if (row.id !== id) return row;
      const next = { ...row, ...libraryRowFields(item) };
      if (!unitCanStay(next, next.buyUnit)) next.useUnit = defaultUsedUnit(next.buyUnit);
      return next;
    }));
  const patchRow = (id, patch) => setRows((current) => current.map((row) => {
    if (row.id !== id) return row;
    const next = { ...row, ...patch };
    if (patch.buyUnit && !unitCanStay(row, patch.buyUnit)) next.useUnit = defaultUsedUnit(patch.buyUnit);
    return next;
  }));
  const [picking, setPicking] = useState(false);
  const freeRecipes = (recipes ?? []).filter((choice) => !rows.some((row) => row.recipeId === choice.id));
  /** id: the row that turns into the recipe, or null for a new one. An amount that is there already stays when its unit fits. */
  function addRecipe(choice, id = null) {
    track('recipe_ingredient_added', { from: id ? 'name' : 'list', first_use: !choice.itemId, size_known: Boolean(choice.size.quantity) });
    setPicking(false);
    const fields = recipeRow(choice);
    if (!id) {
      setRows((current) => [...current.filter((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim()), { ...makeRow(), ...fields }]);
      return;
    }
    setRows((current) => current.map((row) => (row.id !== id ? row : { ...row, ...fields, ...(row.useQty.trim() && unitCanStay({ ...row, ...fields, useQty: row.useQty, useUnit: row.useUnit }, fields.buyUnit) ? { useQty: row.useQty, useUnit: row.useUnit } : {}) })));
  }
  // New rows start in the units the person buys in; read on the click, so the server and the browser agree on the first page
  const newRow = (name = '') => {
    const [buyUnit, useUnit] = startUnits(suggest?.unitSystem ?? unitSystemFor(code));
    return makeRow([name, '', '1', buyUnit, '', useUnit]);
  };
  const addRow = () => setRows((current) => [...current, newRow()]);
  const clearAll = () => {
    setDishName('');
    setSellingPrice('');
    setExtras(startExtras ?? EMPTY_EXTRAS);
    setEditedRows(blank ? [] : [newRow()]);
  };

  // AI ingredient suggestions (dashboard only): same Edge Function and stored-list rule as the app
  const [suggestion, setSuggestion] = useState(null);
  const existingNames = rows.map((row) => row.name).filter((name) => name.trim());
  const canSuggestMore = Boolean(suggest) && existingNames.length > 0 && typeof window !== 'undefined'
    && hasMoreStoredSuggestions({ userId: suggest.userId, dishName, existingNames });

  async function openSuggest() {
    const mode = existingNames.length > 0 ? 'more' : 'fill';
    track('dish_auto_fill_tapped', { ingredient_count: existingNames.length, has_name: dishName.trim().length >= 2, mode });
    if (dishName.trim().length < 2) {
      setSuggestion({ mode, names: [], error: 'Enter a dish name first so we can suggest ingredients.' });
      return;
    }
    setSuggestion({ mode, names: [], loading: true });
    const result = await resolveSuggestedIngredientNames({
      userId: suggest.userId,
      dishName,
      currency: suggest.currency,
      unitSystem: suggest.unitSystem,
      existingNames,
      libraryNames: (library ?? []).map((item) => item.name),
    });
    if (result.error) {
      track('dish_auto_fill_failed', { message: result.error, mode });
      setSuggestion({ mode, names: [], error: result.error });
      return;
    }
    track('dish_auto_fill_loaded', { count: result.names.length, exhausted: result.exhausted, mode, from_storage: Boolean(result.fromStorage) });
    setSuggestion({ mode, names: result.names, exhausted: result.exhausted });
  }

  const [pasting, setPasting] = useState(false);
  function openPaste() {
    track('recipe_paste_opened', { ingredient_count: existingNames.length });
    setPasting(true);
  }
  /** recipe: { name, yieldQty, yieldUnit, lines } as checked in the dialog. What is already filled in stays. */
  function addPasted(recipe) {
    const added = pastedRows(recipe.lines, library, suggest.unitSystem).map((row) => ({ ...makeRow(), ...row }));
    track('recipe_paste_added', { row_count: added.length, library_matches: added.filter((row) => row.buyPrice).length, unread_count: recipe.lines.filter((line) => line.reason).length });
    if (recipe.name && !dishName.trim()) setDishName(recipe.name.slice(0, NAME_MAX_LENGTH));
    if (recipe.yieldQty && !makes.trim()) {
      setMakes(recipe.yieldQty);
      if (recipe.yieldUnit) setYieldUnit(toSellingUnit(recipe.yieldUnit));
    }
    setRows((current) => [...current.filter((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim()), ...added]);
    setPasting(false);
  }

  function confirmSuggest(selected) {
    const picked = selected.filter((name) => !existingNames.some((existing) => namesLooselyMatch(existing, name)));
    const newRows = picked.map((name) => {
      const match = findLibraryMatch(name, library);
      if (!match) return newRow(name);
      const fields = libraryRowFields(match);
      return { ...makeRow(), ...fields, useUnit: defaultUsedUnit(fields.buyUnit) };
    });
    track('dish_auto_fill_confirmed', {
      selected_count: selected.length,
      library_matches: newRows.filter((row) => row.buyPrice).length,
      new_count: newRows.filter((row) => !row.buyPrice).length,
    });
    setSuggestion(null);
    if (newRows.length) setRows((current) => [...current.filter((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim()), ...newRows]);
  }

  const { lines, totalCost } = useMemo(() => {
    const computed = rows.map((row) => ({ id: row.id, ...rowCost(row) }));
    const total = computed.reduce((sum, line) => sum + (line.cost ?? 0), 0);
    return { lines: Object.fromEntries(computed.map((line) => [line.id, line])), totalCost: total };
  }, [rows]);

  const makesError = typedError(wholeNumberError, makes);
  const targetError = typedError(foodCostPercentError, target);
  const sellingPriceError = typedError(priceError, sellingPrice);

  const ingredientSummary = dishSummary({
    totalCost,
    quantityMade: validMakes,
    targetPercent: validTarget,
    sellingPrice: sellingPriceError ? '' : sellingPrice,
  });
  const word = sellingUnitWord(yieldUnit);
  // Packaging, labor and overhead are paid from the price too, so the suggested price covers them
  const [extras, setExtras] = useState(() => initial?.extras ?? startExtras ?? EMPTY_EXTRAS);
  const withExtras = pricing !== 'cake' && fullCost;
  const added = withExtras ? countFullCost(extras, { ingredientCost: totalCost, makes: ingredientSummary.qty, price: null }).total - totalCost : 0;
  const suggestedPrice = totalCost > 0 && added > 0 ? fullPrice(ingredientSummary.costPerUnit, ingredientSummary.target, added / ingredientSummary.qty) : ingredientSummary.suggestedPrice;
  const [extrasOpen, setExtrasOpen] = useState(fullCost === 'open' || hasExtras(extras));
  const losesMoney = ingredientSummary.profit != null && added > 0 && ingredientSummary.profit - added / ingredientSummary.qty < -0.000001;
  const summary = { ...ingredientSummary, suggestedPrice, status: losesMoney ? 'loss' : ingredientSummary.status };
  // One cost, as on the dish page: with packaging, labor and overhead once they are filled in
  const costEach = ingredientSummary.costPerUnit + added / ingredientSummary.qty;
  const costEachLabel = added > 0 ? `Full cost per ${word}` : `Cost per ${word}`;
  const keptExtras = withExtras && hasExtras(extras) ? { extras } : {};

  const filledRows = rows.filter(isFilledRow);
  const costedRows = rows.filter(isCostedRow);
  const yieldSet = makes.trim() !== '' && !makesError;
  const canSave = (!withExtras || extrasAreValid(extras)) && (dishIsSaveable({ rows, lines, makes, target, sellingPrice })
    || (draftMode && canSaveEarly({ dishName, makes, target, sellingPrice, rows })));

  const currentDish = {
    name: dishName,
    yieldQty: makes,
    yieldUnit,
    targetPercent: validTarget,
    sellingPrice: sellingPriceError ? '' : sellingPrice,
    suggestedPrice: summary.suggestedPrice,
    // undefined leaves saved extra costs alone, empty ones remove them
    extras: withExtras ? extras : undefined,
    ingredients: (draftMode ? costedRows : filledRows)
      .map(({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, recipeId }) => ({
        name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent,
        ...(recipeId ? { recipeId, batchGrams: choiceById.get(recipeId)?.grams ?? 0, batchMakes: choiceById.get(recipeId)?.makes.quantity ?? 0 } : {}),
      })),
  };

  // Counted once, and only when the price stays: on the way to "12" the "1" loses money too
  const losing = pricing !== 'cake' && summary.status === 'loss';
  const losingCounted = useRef(false);
  useEffect(() => {
    if (!losing || losingCounted.current) return undefined;
    const timer = setTimeout(() => {
      losingCounted.current = true;
      track('losing_price_shown', { page: window.location.pathname, with_extras: added > 0 });
    }, 1500);
    return () => clearTimeout(timer);
  }, [losing, added]);

  // Dashboard new dish: report every edit so the page can autosave the draft
  const draftKey = draftMode
    ? JSON.stringify({
      name: dishName,
      yieldQty: makes,
      yieldUnit,
      targetPercent: target,
      sellingPrice,
      ...keptExtras,
      ingredients: filledRows.map(({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, pasted, recipeId }) => ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, ...(pasted ? { pasted } : {}), ...(recipeId ? { recipeId } : {}) })),
    })
    : '';
  const onDraftChangeRef = useRef(onDraftChange);
  const lastDraftKey = useRef(draftKey);
  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
  });
  useEffect(() => {
    if (!draftMode || draftKey === lastDraftKey.current) return;
    lastDraftKey.current = draftKey;
    onDraftChangeRef.current?.(JSON.parse(draftKey));
  }, [draftMode, draftKey]);

  return (
    <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_340px]">
      <div className="@container">
        <div className="grid gap-4 @md:grid-cols-[1fr_120px_140px]">
          <Field
            label="What are you making?"
            numeric="text"
            value={dishName}
            onChange={setDishName}
            placeholder="e.g. Brownies"
            maxLength={NAME_MAX_LENGTH}
          />
          <Field
            label="Yield"
            numeric="integer"
            value={makes}
            onChange={setMakes}
            error={makesError}
            hint="How many this recipe makes"
            placeholder="e.g. 12"
            maxLength={6}
          />
          <label className="block">
            <span className={labelClass}>Unit</span>
            <SellingUnitSelect value={yieldUnit} onChange={setYieldUnit} />
          </label>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-text">Ingredients</h3>
          {draftMode ? <span className="ml-auto"><DraftStatus status={draftStatus} /></span> : null}
          <button type="button" onClick={clearAll} className="py-1.5 text-xs font-semibold text-text-secondary underline hover:text-primary">
            {blank ? 'Clear all' : 'Clear and start my own'}
          </button>
        </div>

        {suggest && existingNames.length === 0 ? (
          <button
            type="button"
            onClick={openSuggest}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark"
          >
            <span aria-hidden="true">✨</span> Suggest ingredients
          </button>
        ) : null}
        {suggest ? (
          <button
            type="button"
            onClick={openPaste}
            className={existingNames.length === 0
              ? 'mt-2 flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-primary/40 bg-surface px-5 py-3 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5'
              : 'mr-4 mt-2 min-h-8 text-xs font-semibold text-text-secondary underline hover:text-primary'}
          >
            {existingNames.length === 0 ? 'I have a recipe: paste it' : 'Paste a recipe'}
          </button>
        ) : null}
        {pasting ? <PasteRecipeDialog library={library} onAdd={addPasted} onClose={() => setPasting(false)} /> : null}
        {canSuggestMore ? (
          <button type="button" onClick={openSuggest} className="mt-2 text-xs font-semibold text-text-secondary underline hover:text-primary">
            ✨ Add from suggestions
          </button>
        ) : null}
        {suggestion ? (
          <SuggestIngredientsDialog
            key={`${suggestion.loading ? 'loading' : 'ready'}-${suggestion.names.join('|')}`}
            mode={suggestion.mode}
            loading={suggestion.loading}
            error={suggestion.error}
            exhausted={suggestion.exhausted}
            names={suggestion.names}
            onConfirm={confirmSuggest}
            onRetry={openSuggest}
            onClose={() => {
              track('dish_auto_fill_dismissed', { had_names: suggestion.names.length > 0, loading: Boolean(suggestion.loading), mode: suggestion.mode });
              setSuggestion(null);
            }}
          />
        ) : null}

        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-text-secondary">
            {suggest ? 'No ingredients yet. Suggest a list from the dish name, paste your recipe, or add one by one.' : 'No ingredients yet. Add one to start.'}
          </p>
        ) : null}

        <div className="mt-3 space-y-3">
          {rows.map((row) => {
            const line = lines[row.id];
            const fractions = SPOON_UNITS.includes(row.useUnit) ? <FractionButtons value={row.useQty} onChange={(v) => updateRow(row.id, 'useQty', v)} name={row.name} /> : null;
            if (row.recipeId) {
              return <RecipeIngredientCard key={row.id} row={row} line={line} choice={choiceById.get(row.recipeId) ?? null} currency={currency} onChange={(patch) => patchRow(row.id, patch)} onRemove={() => removeRow(row.id)}>{fractions}</RecipeIngredientCard>;
            }
            return (
              <div key={row.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center gap-3">
                  {library ? (
                    <IngredientNameInput
                      value={row.name}
                      onChange={(value) => updateRow(row.id, 'name', value)}
                      onPick={(item) => pickLibraryItem(row.id, item)}
                      onPickRecipe={(choice) => addRecipe(choice, row.id)}
                      library={library}
                      recipes={recipes}
                      usedKeys={usedKeysExcept(row.id)}
                      currency={currency}
                      className={`${inputClass} font-semibold`}
                      maxLength={NAME_MAX_LENGTH}
                    />
                  ) : (
                    <input
                      aria-label="Name"
                      className={`${inputClass} font-semibold`}
                      value={row.name}
                      onChange={(e) => updateRow(row.id, 'name', e.target.value)}
                      placeholder="e.g. Butter"
                      maxLength={NAME_MAX_LENGTH}
                    />
                  )}
                  <span className="w-20 shrink-0 text-right text-sm font-bold text-text">
                    {line?.cost != null ? formatMoney(line.cost, currency) : '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    aria-label={`Remove ${row.name || 'ingredient'}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg text-text-secondary transition hover:bg-red-50 hover:text-red-600"
                  >
                    ×
                  </button>
                </div>
                {library ? <LibraryNote row={row} item={libraryByKey.get(nameKey(row.name))} currency={currency} onUseLibrary={pickLibraryItem} /> : null}
                {row.pasted ? <p className="mt-2 text-xs text-text-secondary [overflow-wrap:anywhere]" data-testid="pasted">From your recipe: “{row.pasted}”</p> : null}
                <div className="mt-4 grid gap-4 @2xl:grid-cols-[3fr_2fr]">
                  <div>
                    <span className={sectionLabelClass}>What you bought</span>
                    <div className="grid grid-cols-2 gap-3 @xl:grid-cols-[1fr_1fr_1fr_1fr]">
                      <Field
                        label="Purchased cost"
                        prefix={currency}
                        value={row.buyPrice}
                        onChange={(v) => updateRow(row.id, 'buyPrice', v)}
                        error={typedError(priceError, row.buyPrice)}
                        placeholder="0.00"
                      />
                      <Field
                        label="Purchased quantity"
                        value={row.buyQty}
                        onChange={(v) => updateRow(row.id, 'buyQty', v)}
                        error={typedError(quantityError, row.buyQty)}
                        placeholder="0"
                      />
                      <label className="block">
                        <span className={labelClass}>Purchased unit</span>
                        <UnitSelect label="Purchased unit" value={row.buyUnit} onChange={(v) => updateRow(row.id, 'buyUnit', v)} />
                      </label>
                      <Field
                        label="Waste %"
                        value={row.wastePercent}
                        onChange={(v) => updateRow(row.id, 'wastePercent', v)}
                        error={typedError(wastePercentError, row.wastePercent)}
                        placeholder="0"
                        hint="optional"
                      />
                    </div>
                  </div>
                  <div>
                    <span className={sectionLabelClass}>Used in this dish</span>
                    <div className="grid grid-cols-2 gap-3">
                      <Field
                        label="Used quantity"
                        value={row.useQty}
                        onChange={(v) => updateRow(row.id, 'useQty', v)}
                        error={typedError(quantityError, row.useQty)}
                        placeholder="0"
                      />
                      <label className="block">
                        <span className={labelClass}>Used unit</span>
                        <UnitSelect
                          label="Used unit"
                          value={row.useUnit}
                          onChange={(v) => updateRow(row.id, 'useUnit', v)}
                          options={usedUnitOptions(row.buyUnit) ?? compatibleUnitOptions(row.buyUnit)}
                        />
                      </label>
                    </div>
                    {fractions}
                  </div>
                </div>
                {line?.converted ? <p className="mt-2 text-xs text-text-secondary" data-testid="converted">{usedText(decimalQuantity(row.useQty), row.useUnit)}, about {usedText(line.converted.quantity, line.converted.unit)}. The phone app shows the weight.</p> : null}
                {line?.error ? <p className="mt-2 text-xs font-semibold text-red-600">{line.error}</p> : null}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={addRow}
          className="mt-3 w-full rounded-xl border-2 border-dashed border-primary/30 py-3 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5"
        >
          + Add ingredient
        </button>
        {freeRecipes.length ? (
          <button type="button" onClick={() => setPicking(true)} className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-bold text-primary underline transition hover:bg-primary/5">
            + Use one of my recipes
          </button>
        ) : null}
        {picking ? <RecipePickerDialog recipes={freeRecipes} currency={currency} onPick={(choice) => addRecipe(choice)} onClose={() => setPicking(false)} /> : null}

        {draftMode ? (
          costedRows.length > 0 ? (
            <a
              href="#calculator-result"
              className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 mt-4 lg:bottom-3 flex items-center justify-between gap-3 rounded-2xl bg-primary-dark px-5 py-3 text-white shadow-lg @4xl/calc:hidden"
            >
              <span>
                <span className="block text-[11px] text-white/75">
                  Cost so far · {costedRows.length} {costedRows.length === 1 ? 'ingredient' : 'ingredients'}
                </span>
                <span className="block text-lg font-extrabold">{formatMoney(totalCost, currency)}</span>
              </span>
              {yieldSet ? (
                <span className="text-right">
                  <span className="block text-[11px] text-white/75">{costEachLabel}</span>
                  <span className="block text-lg font-extrabold">{formatMoney(costEach, currency)}</span>
                </span>
              ) : (
                <span className="max-w-[10rem] text-right text-[11px] leading-snug text-white/75">Add a yield to see the cost per {word}</span>
              )}
            </a>
          ) : null
        ) : (
          <a
            href="#calculator-result"
            className="sticky bottom-3 z-10 mt-4 flex items-center justify-between gap-3 rounded-2xl bg-primary-dark px-5 py-3 text-white shadow-lg @4xl/calc:hidden"
          >
            <span>
              <span className="block text-[11px] text-white/75">{costEachLabel}</span>
              <span className="block text-lg font-extrabold">{formatMoney(totalCost > 0 ? costEach : null, currency)}</span>
            </span>
            {pricing === 'cake' ? (
              <span className="text-right">
                <span className="block text-[11px] text-white/75">Ingredients total</span>
                <span className="block text-lg font-extrabold">{formatMoney(totalCost, currency)}</span>
              </span>
            ) : (
              <span className="text-right">
                <span className="block text-[11px] text-white/75">Suggested per {word}</span>
                <span className="block text-lg font-extrabold">{formatMoney(summary.suggestedPrice, currency)}</span>
              </span>
            )}
          </a>
        )}
      </div>

      <div id="calculator-result" className="scroll-mt-20 @4xl/calc:sticky @4xl/calc:top-24 @4xl/calc:self-start">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">{dishName || 'Your dish'}</p>
          {draftMode ? (
            <p className="mt-1 text-xs text-text-secondary">
              {costedRows.length === 0
                ? 'Costs appear as soon as an ingredient has its price and quantities.'
                : `${costedRows.length} ${costedRows.length === 1 ? 'ingredient' : 'ingredients'} costed${yieldSet ? '' : ' · add a yield for the cost per ' + word}`}
            </p>
          ) : null}
          <ResultRow label={draftMode ? 'Cost so far' : 'Total ingredient cost'} value={formatMoney(totalCost, currency)} strong={draftMode && !yieldSet} />
          {draftMode && !yieldSet ? null : (
            <ResultRow label={added > 0 ? `Ingredients per ${word}` : costLabel && word !== 'serving' ? `${costLabel} (${word})` : `Cost per ${word}`} value={formatMoney(totalCost > 0 ? summary.costPerUnit : null, currency)} strong />
          )}
          {pricing === 'cake' ? (
            <CakePricingPanel currency={currency} code={code} totalCost={totalCost} makes={validMakes} word={word} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 py-3">
                <Field
                  label="Food cost target"
                  suffix="%"
                  value={target}
                  onChange={setTarget}
                  error={targetError}
                  placeholder="30"
                />
                <Field
                  label={`Your price per ${word}`}
                  prefix={currency}
                  value={sellingPrice}
                  onChange={setSellingPrice}
                  error={sellingPriceError}
                  placeholder="Optional"
                />
              </div>
              <p className="-mt-1 mb-2 text-xs text-text-secondary">No price yet? Leave it empty and we suggest one at your target food cost %. Not sure of a target? Start at 30%.</p>
              <ResultRow label={`Suggested per ${word}`} value={formatMoney(summary.suggestedPrice, currency)} strong tone="good" />
              {withExtras && totalCost > 0 ? (
                <p className="mb-2 text-xs text-text-secondary" data-testid="suggested-note">
                  {added > 0 ? `Covers ingredients at ${formatPercent(summary.target)}, plus your packaging, labor and overhead.` : <>Counts ingredients only. <button type="button" onClick={() => setExtrasOpen(true)} className="inline-flex min-h-11 items-center font-semibold text-primary underline">Add packaging and your time</button></>}
                </p>
              ) : null}
              {summary.foodCostPercent != null ? (
                <>
                  <ResultRow label="Food cost" value={formatPercent(summary.foodCostPercent)} />
                  <ResultRow
                    label={added > 0 ? `Left per ${word} after ingredients` : `Profit per ${word}`}
                    value={formatMoney(summary.profit, currency)}
                    tone={summary.profit < 0 ? 'bad' : 'good'}
                  />
                  {summary.status === 'loss' ? (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="status" data-testid="loses-money">
                      <p><strong>You lose money at this price.</strong> One {word} costs you {formatMoney(ingredientSummary.costPerUnit + added / ingredientSummary.qty, currency)} and you charge {formatMoney(Number(sellingPrice), currency)}. We suggest {formatMoney(summary.suggestedPrice, currency)}.</p>
                      {renderSave ? null : <div className="mt-3"><SaveLosingDish dish={currentDish} currencyCode={code} /></div>}
                    </div>
                  ) : <div className="mt-3"><StatusPill status={summary.status} partial={Boolean(library) && withExtras && !hasExtras(extras)} /></div>}
                </>
              ) : (
                <p className="mt-2 text-xs text-text-secondary">Enter your price to see food cost % and profit.</p>
              )}
            </>
          )}
          {withExtras ? <PublicExtraCosts extras={extras} onChange={setExtras} currency={currency} ingredientCost={totalCost} makes={validMakes} price={sellingPriceError || !sellingPrice.trim() ? summary.suggestedPrice : Number(sellingPrice)} word={word} open={extrasOpen} onOpen={setExtrasOpen} saved={packaging} /> : null}
          {(renderSave ?? ((state) => <PublicSaveDish {...state} currencyCode={code} />))({
            canSave,
            // Started cards that can't be costed yet are left out of an early save
            unfinishedCount: draftMode ? unfinishedRowCount(rows) : 0,
            dish: currentDish,
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {'recipe'|'quick'|'inventory'|'portion'} [props.mode]
 * @param {string} [props.anchorId] id of the section, for pages with more than one calculator
 * @param {string} [props.costLabel] what one unit of the yield is called in the results, e.g. 'Cost per serving'
 * @param {'cookies'|'shortbread'|'cake'|'pasta'} [props.preset]
 * @param {{ dishName: string, makes: number|string, unitWord: string, rows: Array }} [props.recipe] overrides preset
 * @param {string} [props.recipeCurrency] currency code the recipe rows are priced in (default USD)
 * @param {number} [props.defaultTarget]
 * @param {string} [props.title]
 * @param {'food-cost'|'cake'} [props.pricing] 'cake' prices with packaging, time, overhead and profit
 * @param {boolean|'open'} [props.fullCost] optional packaging, labor and overhead under the result, counted in the suggested price
 * @param {object} [props.startExtras] packaging, labor and overhead to start from when `initial` has none (the saved hourly pay)
 * @param {boolean} [props.blank] start with an empty dish instead of an example (dashboard)
 * @param {string} [props.currencyCode] fixed currency (the signed-in user's), hides the currency picker
 * @param {(state: { canSave: boolean, dish: object }) => import('react').ReactNode} [props.renderSave]
 *   replaces the public save button (sign-up prompt when signed out)
 * @param {object} [props.initial] a dish in the renderSave `dish` shape to start from, prices as typed
 * @param {Array} [props.library] the signed-in user's Library items: name suggestions and price checks
 * @param {Array} [props.recipes] the signed-in user's own recipes that can go into this dish (recipeChoices in lib/made-recipes.js)
 * @param {Array} [props.packaging] the signed-in user's saved packaging
 * @param {{ userId: string, currency: string, unitSystem: string }} [props.suggest] signed-in only: shows
 *   "Suggest ingredients" (AI, through the suggest-ingredients Edge Function)
 * @param {boolean} [props.draftMode] dashboard new dish: running "cost so far" bar, save as soon as the dish
 *   has a name and one costed ingredient (unfinished cards are left out), and draft reporting
 * @param {(dish: object) => void} [props.onDraftChange] draftMode: called after each edit with the dish
 *   in the `initial` shape, including unfinished ingredient cards
 * @param {'saving'|'saved'|'failed'|null} [props.draftStatus] draftMode: autosave state to show
 */
export function FoodCostCalculator({
  mode = 'recipe',
  anchorId = 'calculator',
  costLabel,
  preset = 'cookies',
  recipe,
  recipeCurrency,
  defaultTarget,
  title,
  pricing = 'food-cost',
  fullCost = true,
  startExtras,
  blank = false,
  currencyCode,
  initial,
  library,
  recipes,
  packaging,
  renderSave,
  suggest,
  draftMode = false,
  onDraftChange,
  draftStatus,
}) {
  const visitorCode = useCurrencyCode();
  const code = currencyCode ?? visitorCode;
  const currency = getCurrency(code).symbol;
  const pathname = usePathname();
  const used = useRef(false);
  const heading = title ?? (mode === 'quick' ? 'Food cost % calculator' : mode === 'inventory' ? 'Food cost % calculator (stock method)' : mode === 'portion' ? 'Portion cost calculator' : 'Free recipe cost calculator');

  // One calculator_used per calculator per page view, on the visitor's first edit
  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: pricing === 'cake' ? 'cake-pricing' : CALCULATOR_NAMES[mode] ?? 'recipe-cost', title: heading, page: pathname });
  }

  return (
    <section id={anchorId} onChangeCapture={markUsed} className="@container/calc scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">{heading}</h2>
        {currencyCode ? null : <CurrencySelect />}
      </div>
      {mode === 'quick' ? (
        <QuickCalculator currency={currency} code={code} />
      ) : mode === 'inventory' ? (
        <InventoryCalculator currency={currency} code={code} />
      ) : mode === 'portion' ? (
        <PortionCalculator currency={currency} code={code} />
      ) : (
        <RecipeCalculator
          currency={currency}
          code={code}
          preset={preset}
          recipe={recipe}
          recipeCurrency={recipeCurrency}
          defaultTarget={defaultTarget}
          pricing={pricing}
          costLabel={costLabel}
          fullCost={fullCost}
          startExtras={startExtras}
          blank={blank}
          initial={initial}
          library={library}
          recipes={recipes}
          packaging={packaging}
          renderSave={renderSave}
          suggest={suggest}
          draftMode={draftMode}
          onDraftChange={onDraftChange}
          draftStatus={draftStatus}
        />
      )}
    </section>
  );
}
