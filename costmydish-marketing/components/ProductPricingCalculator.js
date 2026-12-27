'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { getCurrency, localPriceText } from '@/lib/currency';
import { easyPrices } from '@/lib/easy-prices';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { buildUpPrice, priceResult, sellingPrice } from '@/lib/product-pricing';
import { LOW_STORE_MARGIN, thinStoreMargin } from '@/lib/store-margin';
import { useCurrencyCode } from '@/lib/use-currency';

function num(text) {
  const t = String(text ?? '').trim();
  if (t === '' || t.includes(',')) return null;
  const value = Number(t);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function fieldError(text, { allowZero = true, below, optional = false } = {}) {
  const t = String(text ?? '').trim();
  if (t === '' && optional) return null;
  if (t === '') return 'Enter a number (0 if none)';
  if (t.includes(',')) return 'Remove the comma, e.g. 1500';
  const value = Number(t);
  if (!Number.isFinite(value)) return 'Enter a valid number';
  if (value < 0 || (!allowZero && value === 0)) return allowZero ? 'Can’t be below 0' : 'Must be above 0';
  if (below != null && value >= below) return `Must be below ${below}`;
  return null;
}

function Field({ label, value, onChange, prefix, suffix, hint, error }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-text-secondary">{label}</span>
      <span className={`flex items-center rounded-lg border bg-surface focus-within:ring-2 ${error ? 'border-red-500 focus-within:ring-red-500/15' : 'border-border focus-within:border-primary focus-within:ring-primary/15'}`}>
        {prefix ? <span className="pl-3 text-sm font-medium text-text">{prefix}</span> : null}
        <input inputMode="decimal" className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2.5 text-sm text-text outline-none" value={value} onChange={(event) => onChange(event.target.value)} />
        {suffix ? <span className="pr-3 text-sm text-text-secondary">{suffix}</span> : null}
      </span>
      {error ? <span className="mt-1 block text-xs font-semibold text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-text-secondary">{hint}</span> : null}
    </label>
  );
}

function Row({ label, value, strong }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`${strong ? 'text-xl font-extrabold' : 'text-base font-bold'} text-text`}>{value}</span>
    </div>
  );
}

function Choice({ legend, name, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1 block text-xs font-semibold text-text-secondary">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, label]) => (
          <label
            key={id}
            className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-bold transition focus-within:ring-2 focus-within:ring-primary/40 ${value === id ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}
          >
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const MODES = [
  ['build', 'Work out my cost first'],
  ['cost', 'I know my cost'],
];
const METHODS = [
  ['margin', 'Profit margin %'],
  ['profit', 'Profit per item'],
];

/**
 * Product pricing for makers and home bakers, two ways: build the cost from materials, time and overhead,
 * or start from a known cost and a margin. Both end in a wholesale and a retail price. All in the browser.
 */
export function ProductPricingCalculator() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const pathname = usePathname();
  const used = useRef(false);

  const [mode, setMode] = useState('build');
  const [materials, setMaterials] = useState(null);
  const [packaging, setPackaging] = useState(null);
  const [minutes, setMinutes] = useState('10');
  const [rate, setRate] = useState(null);
  const [overhead, setOverhead] = useState('15');
  const [profit, setProfit] = useState('30');
  const [knownCost, setKnownCost] = useState(null);
  const [method, setMethod] = useState('margin');
  const [margin, setMargin] = useState('20');
  const [profitAmount, setProfitAmount] = useState(null);
  const [retailMultiplier, setRetailMultiplier] = useState('2');

  const materialsText = materials ?? localPriceText('1.20', code);
  const packagingText = packaging ?? localPriceText('0.40', code);
  const rateText = rate ?? localPriceText('18.00', code);
  const costText = knownCost ?? localPriceText('8.00', code);
  const profitText = profitAmount ?? localPriceText('2.00', code);

  const retailError = fieldError(retailMultiplier, { allowZero: false });
  const errors = mode === 'build'
    ? {
        materials: fieldError(materialsText),
        packaging: fieldError(packagingText, { optional: true }),
        minutes: fieldError(minutes, { optional: true }),
        rate: num(minutes) > 0 ? fieldError(rateText) : null,
        overhead: fieldError(overhead, { optional: true }),
        profit: fieldError(profit),
        retail: retailError,
      }
    : {
        cost: fieldError(costText, { allowZero: false }),
        margin: method === 'margin' ? fieldError(margin, { below: 100 }) : null,
        profitAmount: method === 'profit' ? fieldError(profitText) : null,
        retail: retailError,
      };
  const ok = Object.values(errors).every((e) => !e);

  let result = null;
  if (ok && mode === 'build') {
    result = buildUpPrice({
      materials: num(materialsText),
      packaging: num(packagingText) ?? 0,
      minutes: num(minutes) ?? 0,
      hourlyRate: num(rateText) ?? 0,
      overheadPercent: num(overhead) ?? 0,
      profitPercent: num(profit),
      retailMultiplier: num(retailMultiplier),
    });
  } else if (ok) {
    const cost = num(costText);
    const price = sellingPrice({ cost, method, marginPercent: num(margin), profitAmount: num(profitText) });
    result = { labour: null, cost, wholesale: priceResult(cost, price), retail: priceResult(cost, price * num(retailMultiplier)) };
  }

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'product-pricing', title: 'Product pricing calculator', page: pathname });
  }

  const money = (value) => formatMoney(value ?? null, symbol);
  const evenPrices = easyPrices(result?.retail.price);
  const thin = result ? thinStoreMargin({ wholesale: result.wholesale.price, retail: result.retail.price, cost: result.cost }) : null;

  return (
    <section id="calculator" onChangeCapture={markUsed} className="@container/calc scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">Product pricing calculator</h2>
        <CurrencySelect />
      </div>
      <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Choice legend="Start from" name="pricing-mode" options={MODES} value={mode} onChange={setMode} />
          {mode === 'build' ? (
            <div className="grid gap-4 @xl/calc:grid-cols-2">
              <Field label="Materials or ingredients per item" prefix={symbol} value={materialsText} onChange={setMaterials} error={errors.materials} />
              <Field label="Packaging per item (optional)" prefix={symbol} value={packagingText} onChange={setPackaging} error={errors.packaging} hint="Box, bag, label, sticker" />
              <Field label="Your time per item (optional)" suffix="min" value={minutes} onChange={setMinutes} error={errors.minutes} />
              <Field label="Your hourly rate" prefix={symbol} value={rateText} onChange={setRate} error={errors.rate} hint="What you want to earn per hour" />
              <Field label="Overhead (optional)" suffix="%" value={overhead} onChange={setOverhead} error={errors.overhead} hint="Power, equipment, fees" />
              <Field label="Profit on top" suffix="%" value={profit} onChange={setProfit} error={errors.profit} hint="Added to your cost" />
              <Field label="Retail = wholesale ×" value={retailMultiplier} onChange={setRetailMultiplier} error={errors.retail} hint="2 = double the wholesale price" />
            </div>
          ) : (
            <>
              <Choice legend="Set the price by" name="pricing-method" options={METHODS} value={method} onChange={setMethod} />
              <div className="grid gap-4 @xl/calc:grid-cols-2">
                <Field label="Cost per item" prefix={symbol} value={costText} onChange={setKnownCost} error={errors.cost} hint="Everything it costs you to make or buy one" />
                {method === 'margin' ? (
                  <Field label="Profit margin you want" suffix="%" value={margin} onChange={setMargin} error={errors.margin} hint="Share of the selling price you keep" />
                ) : (
                  <Field label="Profit you want per item" prefix={symbol} value={profitText} onChange={setProfitAmount} error={errors.profitAmount} />
                )}
                <Field label="Retail = wholesale ×" value={retailMultiplier} onChange={setRetailMultiplier} error={errors.retail} hint="2 = double the wholesale price" />
              </div>
            </>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-live="polite">
          {mode === 'build' && !(result && result.labour === 0) ? <Row label="Labor per item" value={money(result?.labour)} /> : null}
          <Row label={mode === 'build' && num(overhead) > 0 ? 'Cost per item (with overhead)' : 'Cost per item'} value={money(result?.cost)} />
          <Row label={mode === 'build' ? 'Wholesale price' : 'Selling price (wholesale)'} value={money(result?.wholesale.price)} strong />
          <Row label="Profit per item" value={money(result?.wholesale.profit)} />
          <Row label="Profit margin" value={result?.wholesale.margin == null ? '—' : formatPercent(result.wholesale.margin)} />
          <Row label="Retail price" value={money(result?.retail.price)} strong />
          {evenPrices.length ? <p className="py-1.5 text-xs text-text-secondary" data-testid="even-prices">Even prices just above it: {evenPrices.map(money).join(' · ')}</p> : null}
          {thin ? (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900" role="status" data-testid="thin-store-margin">
              A store keeps only {formatPercent(thin.percent)} of the retail price. Most want at least {LOW_STORE_MARGIN}%: {thin.belowCost ? 'at this retail price that is below your cost, so raise the retail price.' : `sell it to them for ${money(thin.price)} or less, or raise the retail price.`}
            </p>
          ) : null}
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            Selling direct at the retail price, you keep {money(result?.retail.profit)} per item before stall, card or website fees. If you
            never sell to shops, the wholesale price is your lowest price, not your shop price.
          </p>
          {mode === 'build' && result && !(num(minutes) > 0) ? <p className="mt-2 text-xs font-semibold text-amber-700">Your time is not in this price.</p> : null}
        </div>
      </div>
    </section>
  );
}
