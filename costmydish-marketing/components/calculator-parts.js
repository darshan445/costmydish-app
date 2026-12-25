'use client';

// Shared by the calculators: fields, result rows and the status under a price.

import { useState } from 'react';
import { BASE_CURRENCY, localPriceText } from '@/lib/currency';
import { NOT_COUNTED } from '@/lib/dish-status';
import { MARGIN_LABELS } from '@/lib/food-cost';

/** An example value that follows the visitor's currency until they type over it. */
export function useExampleValue(example, code, from = BASE_CURRENCY) {
  const [typed, setTyped] = useState(null);
  return [typed ?? localPriceText(example, code, from), setTyped];
}

export const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
export const labelClass = 'mb-1 block text-xs font-semibold text-text-secondary';

/** Text or number field with the app's inline error style (red border + message under the box). */
export function Field({ label, value, onChange, error, hint, placeholder, numeric = 'decimal', prefix, suffix, maxLength, className = '' }) {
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

/** partial: labor and packaging aren't in the cost yet, so "On target" would say too much. */
export function StatusPill({ status, partial = false }) {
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

export function ResultRow({ label, value, strong = false, tone }) {
  const toneClass = tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text';
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`${strong ? 'text-xl font-extrabold' : 'text-base font-bold'} ${toneClass}`}>{value}</span>
    </div>
  );
}
