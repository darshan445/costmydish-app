'use client';

import { useState } from 'react';
import { Field, Row, SelectField, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { MARKUP_FIELDS, MARKUP_PAIRS, percentText, solveMarkup } from '@/lib/markup';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

// Example values in US dollars, shown in the visitor's currency until typed over
const EXAMPLE = { cost: '4', price: '10', profit: '6', markup: '150' };

export function MarkupCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed } = useToolTracking('markup', 'Markup calculator');
  const [pair, setPair] = useState('cost-markup');
  const [typed, setTyped] = useState({});
  const keys = pair.split('-');
  const text = (key) => typed[key] ?? (key === 'markup' ? EXAMPLE.markup : localPriceText(EXAMPLE[key], code));
  const rule = (key) => ({ allowZero: key === 'markup' && pair !== 'profit-markup' });
  const [first, second] = keys.map((key) => readNumber(text(key), rule(key)));
  const result = solveMarkup(pair, first, second);
  const money = (value) => (result ? formatMoney(Math.abs(value), symbol) : '—');

  return (
    <ToolShell title="Markup, price and profit" currency onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <Row label="Selling price" value={money(result?.price)} strong={!keys.includes('price')} tone={keys.includes('price') ? undefined : 'good'} />
            <Row label="Markup" value={result ? percentText(result.markup) : '—'} strong={!keys.includes('markup')} />
            <Row label={result?.profit < 0 ? 'Loss' : 'Profit'} value={money(result?.profit)} strong={!keys.includes('profit')} tone={result?.profit < 0 ? 'bad' : undefined} />
            <Row label="Cost" value={money(result?.cost)} strong={!keys.includes('cost')} />
            <Row label="Same thing as margin" value={result ? percentText(result.margin) : '—'} />
            <p className="mt-3 text-xs leading-relaxed text-text-secondary">
              {result ? `You pay ${money(result.cost)}, sell at ${money(result.price)} and ${result.profit < 0 ? 'lose' : 'keep'} ${money(result.profit)}.` : pair === 'price-profit' ? 'The profit must be smaller than the price.' : 'Enter both numbers to see the rest.'}
            </p>
          </>
        )}
      >
        <div className="space-y-5">
          <SelectField label="I know the" value={pair} onChange={setPair} options={MARKUP_PAIRS} />
          <div className="grid gap-4 @md/calc:grid-cols-2">
            {keys.map((key) => (
              <Field
                key={key}
                label={MARKUP_FIELDS[key]}
                prefix={key === 'markup' ? undefined : symbol}
                suffix={key === 'markup' ? '%' : undefined}
                value={text(key)}
                onChange={(value) => setTyped({ ...typed, [key]: value })}
                error={numberError(text(key), rule(key))}
                hint={key === 'cost' ? 'What one item costs you' : key === 'price' ? 'Before sales tax' : undefined}
              />
            ))}
          </div>
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
