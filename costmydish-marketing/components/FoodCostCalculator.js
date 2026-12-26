'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { RecipeCalculator } from '@/components/RecipeCalculator';
import { UnitSelect } from '@/components/UnitSelect';
import { Field, ResultRow, StatusPill, labelClass, useExampleValue } from '@/components/calculator-parts';
import { track } from '@/lib/analytics';
import { getCurrency } from '@/lib/currency';
import {
  compatibleUnitOptions, defaultUsedUnit, dishSummary, foodCostPercentError, formatMoney, formatPercent, parsePositive, portionCost, priceError, typedError, unitFamily, wastePercentError,
} from '@/lib/food-cost';
import { decimalQuantity, quantityError } from '@/lib/recipe-scale';
import { useCurrencyCode } from '@/lib/use-currency';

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
  const result = portionCost({ buyPrice, buyQty: decimalQuantity(buyQty), buyUnit, portionQty: decimalQuantity(portionQty), portionUnit, wastePercent, targetPercent: target });

  return (
    <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_320px]">
      <div className="grid grid-cols-2 content-start gap-4 @xl:grid-cols-3">
        <Field label="Price paid" prefix={currency} value={buyPrice} onChange={setBuyPrice} error={typedError(priceError, buyPrice)} placeholder="0.00" className="col-span-2 @xl:col-span-1" />
        <Field label="Package size" value={buyQty} onChange={setBuyQty} error={typedError(quantityError, buyQty)} placeholder="1" />
        <label className="block">
          <span className={labelClass}>Package unit</span>
          <UnitSelect label="Package unit" value={buyUnit} onChange={setBuyUnit} />
        </label>
        <Field label="Portion size" value={portionQty} onChange={setPortionQty} error={typedError(quantityError, portionQty)} placeholder="8" />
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
 * @param {boolean|'open'} [props.fullCost] optional packaging, labor, overhead and selling fees under the result, counted in the suggested price
 * @param {object[]} [props.savedFees] the selling fees of an earlier dish, to add in one tap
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
 * @param {'sizes'|'steps'} [props.openPart] the optional part to open at once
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
  savedFees,
  renderSave,
  suggest,
  draftMode = false,
  onDraftChange,
  draftStatus,
  openPart,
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
          savedFees={savedFees}
          renderSave={renderSave}
          suggest={suggest}
          draftMode={draftMode}
          onDraftChange={onDraftChange}
          draftStatus={draftStatus}
          openPart={openPart}
        />
      )}
    </section>
  );
}
