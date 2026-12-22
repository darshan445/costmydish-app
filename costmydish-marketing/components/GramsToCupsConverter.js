'use client';

import { useState } from 'react';
import { Field, Row, SelectField, ToolShell, useToolTracking } from '@/components/ToolKit';
import { capitalize, getIngredient, INGREDIENTS } from '@/lib/baking-conversions';
import { convertToCups, GRAMS_PER_OZ } from '@/lib/grams-to-cups';
import { numberError, readNumber } from '@/lib/tool-number';

const OPTIONS = INGREDIENTS.map((item) => [item.slug, capitalize(item.name)]);
const rule = { allowZero: false, max: 100000 };

/** unit: 'g' or 'oz'. The page shows one of each. */
export function GramsToCupsConverter({ unit, start, title }) {
  const { markUsed } = useToolTracking(unit === 'g' ? 'grams-to-cups' : 'ounces-to-cups', `${title} converter`);
  const [slug, setSlug] = useState('all-purpose-flour');
  const [amount, setAmount] = useState(start);
  const item = getIngredient(slug);
  const result = convertToCups(readNumber(amount, rule), unit, item);

  return (
    <ToolShell id={unit === 'g' ? 'calculator' : 'ounces-to-cups'} title={title} onUse={markUsed}>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Ingredient" value={slug} onChange={setSlug} options={OPTIONS} />
        <Field label={unit === 'g' ? 'Grams' : 'Ounces by weight'} suffix={unit} value={amount} onChange={setAmount} error={numberError(amount, rule)} />
      </div>
      <div className="mt-4 rounded-2xl border border-border bg-surface p-4 shadow-sm" aria-live="polite">
        <p className="text-sm text-text-secondary">Measure out</p>
        <p className="mt-1 text-2xl font-extrabold text-text">{result?.measure ?? '—'}</p>
        <div className="mt-2">
          <Row label="Exact cups" value={result ? Number(result.cups.toFixed(3)) : '—'} />
          <Row label="Tablespoons" value={result ? Number(result.tablespoons.toFixed(1)) : '—'} />
          <Row label={unit === 'g' ? 'Ounces (weight)' : 'Grams'} value={result ? (unit === 'g' ? `${(result.grams / GRAMS_PER_OZ).toFixed(1)} oz` : `${Math.round(result.grams)} g`) : '—'} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-text-secondary">
          1 cup of {item.name} = {item.gramsPerCup} g{item.note ? ` (${item.note})` : ''}.{unit === 'oz' ? ' For fluid ounces, 8 fl oz = 1 cup of anything.' : ''}
        </p>
      </div>
    </ToolShell>
  );
}
