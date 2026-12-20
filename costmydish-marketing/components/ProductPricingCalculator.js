'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { useCurrencyCode } from '@/lib/use-currency';

function num(text) {
  const t = String(text ?? '').trim();
  if (t === '' || t.includes(',')) return null;
  const value = Number(t);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function fieldError(text, { allowZero = true } = {}) {
  const t = String(text ?? '').trim();
  if (t === '') return 'Enter a number (0 if none)';
  if (t.includes(',')) return 'Remove the comma, e.g. 1500';
  const value = Number(t);
  if (!Number.isFinite(value)) return 'Enter a valid number';
  if (value < 0 || (!allowZero && value === 0)) return allowZero ? 'Can’t be below 0' : 'Must be above 0';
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

/**
 * Product pricing for makers and home bakers: materials + labour + packaging, plus overheads,
 * then profit for the wholesale price and a retail multiplier on top. All in the browser.
 */
export function ProductPricingCalculator() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const pathname = usePathname();
  const used = useRef(false);

  const [materials, setMaterials] = useState(null);
  const [packaging, setPackaging] = useState(null);
  const [minutes, setMinutes] = useState('10');
  const [rate, setRate] = useState(null);
  const [overhead, setOverhead] = useState('15');
  const [profit, setProfit] = useState('30');
  const [retailMultiplier, setRetailMultiplier] = useState('2');

  const materialsText = materials ?? localPriceText('1.20', code);
  const packagingText = packaging ?? localPriceText('0.40', code);
  const rateText = rate ?? localPriceText('18.00', code);

  const errors = {
    materials: fieldError(materialsText),
    packaging: fieldError(packagingText),
    minutes: fieldError(minutes),
    rate: fieldError(rateText),
    overhead: fieldError(overhead),
    profit: fieldError(profit),
    retail: fieldError(retailMultiplier, { allowZero: false }),
  };
  const ok = Object.values(errors).every((e) => !e);

  const m = num(materialsText);
  const p = num(packagingText);
  const labour = ok ? (num(minutes) / 60) * num(rateText) : null;
  const direct = ok ? m + p + labour : null;
  const withOverhead = ok ? direct * (1 + num(overhead) / 100) : null;
  const wholesale = ok ? withOverhead * (1 + num(profit) / 100) : null;
  const retail = ok ? wholesale * num(retailMultiplier) : null;

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'product-pricing', title: 'Product pricing calculator', page: pathname });
  }

  const money = (value) => formatMoney(value, symbol);

  return (
    <section id="calculator" onChangeCapture={markUsed} className="@container/calc scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">Product pricing calculator</h2>
        <CurrencySelect />
      </div>
      <div className="grid gap-6 @4xl/calc:grid-cols-[1fr_320px]">
        <div className="grid gap-4 @xl:grid-cols-2">
          <Field label="Materials or ingredients per item" prefix={symbol} value={materialsText} onChange={setMaterials} error={errors.materials} />
          <Field label="Packaging per item" prefix={symbol} value={packagingText} onChange={setPackaging} error={errors.packaging} hint="Box, bag, label, sticker" />
          <Field label="Your time per item" suffix="min" value={minutes} onChange={setMinutes} error={errors.minutes} />
          <Field label="Your hourly rate" prefix={symbol} value={rateText} onChange={setRate} error={errors.rate} hint="What you want to earn per hour" />
          <Field label="Overheads" suffix="%" value={overhead} onChange={setOverhead} error={errors.overhead} hint="Power, equipment, fees: often 10–20%" />
          <Field label="Profit on top" suffix="%" value={profit} onChange={setProfit} error={errors.profit} />
          <Field label="Retail = wholesale ×" value={retailMultiplier} onChange={setRetailMultiplier} error={errors.retail} hint="Shops usually double the wholesale price" />
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <Row label="Labour per item" value={money(labour)} />
          <Row label="Cost per item (with overheads)" value={money(withOverhead)} />
          <Row label="Wholesale price" value={money(wholesale)} />
          <Row label="Retail price" value={money(retail)} strong />
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            Profit per item at wholesale: {money(ok ? wholesale - withOverhead : null)}. At retail you also keep the shop’s share when you sell direct.
          </p>
        </div>
      </div>
    </section>
  );
}
