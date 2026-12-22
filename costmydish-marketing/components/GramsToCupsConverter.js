'use client';

import { useState } from 'react';
import { Choice, Field, Row, SelectField, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { capitalize, getIngredient, INGREDIENTS } from '@/lib/baking-conversions';
import { convertToCups } from '@/lib/grams-to-cups';
import { numberError, readNumber } from '@/lib/tool-number';

const OPTIONS = INGREDIENTS.map((item) => [item.slug, capitalize(item.name)]);
const rule = { allowZero: false, max: 100000 };

export function GramsToCupsConverter() {
  const { markUsed } = useToolTracking('grams-to-cups', 'Grams to cups converter');
  const [slug, setSlug] = useState('all-purpose-flour');
  const [unit, setUnit] = useState('g');
  const [amount, setAmount] = useState('100');
  const item = getIngredient(slug);
  const result = convertToCups(readNumber(amount, rule), unit, item);

  return (
    <ToolShell title="From weight to cups" onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <p className="text-sm text-text-secondary">Measure out</p>
            <p className="mt-1 text-2xl font-extrabold text-text">{result?.measure ?? '—'}</p>
            <div className="mt-3">
              <Row label="Exact cups" value={result ? Number(result.cups.toFixed(3)) : '—'} />
              <Row label="Tablespoons" value={result ? Number(result.tablespoons.toFixed(1)) : '—'} />
              <Row label={unit === 'g' ? 'Ounces (weight)' : 'Grams'} value={result ? (unit === 'g' ? `${(result.grams / 28.349523125).toFixed(1)} oz` : `${Math.round(result.grams)} g`) : '—'} />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-text-secondary">1 cup of {item.name} = {item.gramsPerCup} g{item.note ? ` (${item.note})` : ''}.</p>
          </>
        )}
      >
        <div className="space-y-5">
          <SelectField label="Ingredient" value={slug} onChange={setSlug} options={OPTIONS} />
          <Choice legend="My recipe is in" name="weight-unit" value={unit} onChange={setUnit} options={[['g', 'Grams'], ['oz', 'Ounces']]} />
          <Field label={unit === 'g' ? 'Grams' : 'Ounces by weight'} suffix={unit} value={amount} onChange={setAmount} error={numberError(amount, rule)} hint={unit === 'oz' ? 'Not fluid ounces. For those, 8 fl oz = 1 cup of anything' : undefined} />
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
