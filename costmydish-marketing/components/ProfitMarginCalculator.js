'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { useCurrencyCode } from '@/lib/use-currency';

const MODES = [
  ['margin', 'Find my margin'],
  ['price-from-margin', 'Price from a target margin'],
  ['price-from-markup', 'Price from a markup'],
];

function num(text) {
  const value = Number(String(text ?? '').replace(',', '.').trim());
  return String(text ?? '').trim() !== '' && Number.isFinite(value) ? value : null;
}

const pct = (value) => (value == null || !Number.isFinite(value) ? '—' : `${value.toFixed(1)}%`);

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

function Row({ label, value, strong, tone }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`${strong ? 'text-xl font-extrabold' : 'text-base font-bold'} ${tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text'}`}>{value}</span>
    </div>
  );
}

/** Profit margin and markup calculator, all in the browser: margin, price from margin, price from markup. */
export function ProfitMarginCalculator() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const pathname = usePathname();
  const used = useRef(false);
  const [mode, setMode] = useState('margin');
  const [cost, setCost] = useState(null);
  const [price, setPrice] = useState(null);
  const [margin, setMargin] = useState('70');
  const [markup, setMarkup] = useState('200');
  const [quantity, setQuantity] = useState('1');

  const costText = cost ?? localPriceText('3.20', code);
  const priceText = price ?? localPriceText('12.00', code);
  const c = num(costText);
  const qty = num(quantity) ?? 1;

  let sell = null;
  let error = {};
  if (mode === 'margin') {
    sell = num(priceText);
  } else if (mode === 'price-from-margin') {
    const m = num(margin);
    if (m == null || m >= 100 || m < 0) error = { margin: 'Use a margin from 0 to 99.9%' };
    else if (c != null) sell = c / (1 - m / 100);
  } else {
    const k = num(markup);
    if (k == null || k < 0) error = { markup: 'Use 0% or more' };
    else if (c != null) sell = c * (1 + k / 100);
  }

  const profit = c != null && sell != null ? sell - c : null;
  const marginPct = profit != null && sell > 0 ? (profit / sell) * 100 : null;
  const markupPct = profit != null && c > 0 ? (profit / c) * 100 : null;
  const costPct = c != null && sell > 0 ? (c / sell) * 100 : null;

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'profit-margin', title: 'Profit margin calculator', page: pathname, mode });
  }

  return (
    <section id="calculator" onChangeCapture={markUsed} className="@container/calc scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">Profit margin calculator</h2>
        <CurrencySelect />
      </div>
      <div role="tablist" aria-label="Calculator mode" className="mb-5 grid gap-2 sm:grid-cols-3">
        {MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => {
              setMode(value);
              markUsed();
            }}
            className={`min-h-11 rounded-full border px-4 text-sm font-bold transition ${mode === value ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-6 @3xl/calc:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-4 @md/calc:grid-cols-2">
          <Field label="Cost per item" prefix={symbol} value={costText} onChange={setCost} hint="Ingredients and packaging for one item or plate" />
          {mode === 'margin' ? <Field label="Selling price" prefix={symbol} value={priceText} onChange={setPrice} hint="Before sales tax" /> : null}
          {mode === 'price-from-margin' ? <Field label="Target profit margin" suffix="%" value={margin} onChange={setMargin} error={error.margin} hint="Share of the price you keep" /> : null}
          {mode === 'price-from-markup' ? <Field label="Markup" suffix="%" value={markup} onChange={setMarkup} error={error.markup} hint="Added on top of cost" /> : null}
          <Field label="How many you sell" value={quantity} onChange={setQuantity} hint="Optional: totals for a batch, week or month" />
          <p className="text-xs leading-relaxed text-text-secondary @md/calc:col-span-2">
            Margin = (price − cost) ÷ price × 100. Markup = (price − cost) ÷ cost × 100. Food cost % = cost ÷ price × 100, so margin
            + food cost % = 100%.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <Row label="Selling price" value={formatMoney(sell, symbol)} strong={mode !== 'margin'} tone={mode !== 'margin' ? 'good' : undefined} />
          <Row label="Profit per item" value={formatMoney(profit, symbol)} tone={profit != null ? (profit < 0 ? 'bad' : 'good') : undefined} />
          <Row label="Profit margin" value={pct(marginPct)} strong={mode === 'margin'} />
          <Row label="Markup" value={pct(markupPct)} />
          <Row label="Food cost %" value={pct(costPct)} />
          {qty > 1 && profit != null ? (
            <>
              <Row label={`Revenue for ${qty}`} value={formatMoney(sell * qty, symbol)} />
              <Row label={`Profit for ${qty}`} value={formatMoney(profit * qty, symbol)} tone={profit < 0 ? 'bad' : 'good'} />
            </>
          ) : null}
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            With ingredients only as the cost, this is gross profit and gross margin. Labour, rent and fees come out of it.
          </p>
        </div>
      </div>
    </section>
  );
}
