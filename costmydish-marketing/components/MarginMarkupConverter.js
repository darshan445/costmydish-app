'use client';

import { useState } from 'react';
import { Field, ToolShell, useToolTracking } from '@/components/ToolKit';
import { marginFromMarkup, markupFromMargin, percentText } from '@/lib/markup';
import { numberError, readNumber } from '@/lib/tool-number';

const RULES = { margin: { below: 100 }, markup: { max: 100000 } };
const plain = (value) => String(Number(value.toFixed(2)));

/** Two linked fields: typing in one fills the other. */
export function MarginMarkupConverter() {
  const { markUsed } = useToolTracking('margin-vs-markup', 'Margin and markup converter');
  const [source, setSource] = useState({ field: 'margin', text: '50' });
  const value = readNumber(source.text, RULES[source.field]);
  const other = source.field === 'margin' ? 'markup' : 'margin';
  const converted = value == null ? null : source.field === 'margin' ? markupFromMargin(value) : marginFromMarkup(value);
  const text = { [source.field]: source.text, [other]: converted == null ? '' : plain(converted) };
  const margin = source.field === 'margin' ? value : converted;
  const markup = source.field === 'markup' ? value : converted;
  const field = (name, label, hint) => (
    <Field
      label={label}
      suffix="%"
      hint={hint}
      value={text[name]}
      onChange={(next) => setSource({ field: name, text: next })}
      error={source.field === name ? numberError(source.text, RULES[name]) : null}
    />
  );

  return (
    <ToolShell title="Convert margin and markup" onUse={markUsed}>
      <div className="grid gap-4 @md/calc:grid-cols-2">
        {field('margin', 'Margin', 'Profit as a share of the price')}
        {field('markup', 'Markup', 'Profit as a share of the cost')}
      </div>
      <p className="mt-5 rounded-2xl border border-border bg-surface p-4 text-sm leading-relaxed text-text sm:p-5" aria-live="polite">
        {margin == null || markup == null ? 'Type in either box and the other one fills in.' : (
          <>A <strong>{percentText(margin)} margin</strong> is the same price as a <strong>{percentText(markup)} markup</strong>. For every 100 you spend, sell for {Number((100 + markup).toFixed(2)).toLocaleString('en-US')} and keep {Number(markup.toFixed(2)).toLocaleString('en-US')}.</>
        )}
      </p>
    </ToolShell>
  );
}
