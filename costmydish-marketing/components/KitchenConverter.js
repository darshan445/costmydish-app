'use client';

import { useState } from 'react';
import { Field, PrintButton, SelectField, ToolShell, useToolTracking } from '@/components/ToolKit';
import { convertMeasure, kitchenChartHtml, measureText, panFactor, PANS, SPOON_ITEMS, VOLUMES, WEIGHTS } from '@/lib/kitchen-chart';
import { numberError, readNumber } from '@/lib/tool-number';

const UNITS = [
  { group: 'Volume', units: VOLUMES.map(([id, label]) => [id, label]) },
  { group: 'Weight', units: WEIGHTS.map(([id, label]) => [id, label]) },
];
const isWeight = (unit) => WEIGHTS.some(([id]) => id === unit);
const nameOf = (unit) => [...VOLUMES, ...WEIGHTS].find(([id]) => id === unit)[1].toLowerCase();
const PAN_OPTIONS = PANS.map((pan) => [pan.id, pan.label]);

export function KitchenConverter() {
  const { markUsed, event } = useToolTracking('kitchen-conversion', 'Kitchen conversion chart');
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('g');
  const [to, setTo] = useState('tbsp');
  const [item, setItem] = useState('butter');
  const [panFrom, setPanFrom] = useState('r8');
  const [panTo, setPanTo] = useState('r9');
  const needsItem = isWeight(from) !== isWeight(to);
  const value = convertMeasure(readNumber(amount), from, to, needsItem ? item : undefined);
  const factor = panFactor(panFrom, panTo);

  return (
    <ToolShell title="Grams to tablespoons, and any other measure" onUse={markUsed}>
      <div className="grid grid-cols-2 gap-3 @4xl/calc:grid-cols-4 @4xl/calc:gap-4">
        <Field label="Amount" value={amount} onChange={setAmount} error={numberError(amount)} />
        <SelectField label="From" value={from} onChange={setFrom} options={UNITS} />
        <SelectField label="To" value={to} onChange={setTo} options={UNITS} />
        {needsItem ? <SelectField label="Ingredient" value={item} onChange={setItem} options={SPOON_ITEMS.map((entry) => [entry.id, entry.name])} /> : null}
      </div>
      <p className="mt-4 rounded-2xl border border-border bg-surface p-4 text-lg font-bold text-text" aria-live="polite">
        {value == null ? 'Enter an amount.' : <>{amount.trim()} {nameOf(from)}{needsItem ? ` of ${SPOON_ITEMS.find((entry) => entry.id === item).name.toLowerCase()}` : ''} = <span className="text-primary">{measureText(value)} {nameOf(to)}</span></>}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <PrintButton build={kitchenChartHtml} title="Kitchen conversion chart" event={event}>Print the chart (1 page)</PrintButton>
        <span className="text-sm text-text-secondary">Or choose “Save as PDF” in the print window.</span>
      </div>
      <div className="mt-6 border-t border-border pt-5">
        <h3 className="mb-3 text-lg font-bold text-text">Swap a cake pan</h3>
        <div className="grid gap-4 @xl/calc:grid-cols-2">
          <SelectField label="The recipe uses" value={panFrom} onChange={setPanFrom} options={PAN_OPTIONS} />
          <SelectField label="I have" value={panTo} onChange={setPanTo} options={PAN_OPTIONS} />
        </div>
        <p className="mt-3 text-sm text-text" aria-live="polite">Multiply the recipe by <strong>{Number(factor.toFixed(2))}</strong> for the same depth.{factor > 0.9 && factor < 1.1 ? ' That is close enough to leave the recipe as it is.' : ''}</p>
      </div>
    </ToolShell>
  );
}
