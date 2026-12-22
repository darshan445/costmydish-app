'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { addButton, Field, primaryButton, RemoveButton, SelectField, ToolShell, nextId, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { keepIngredient, LIBRARY_ADD_PATH } from '@/lib/pending-ingredient';
import { compareUnitPrices, PACK_UNITS, unitPriceText } from '@/lib/unit-price';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

// `example` prices are US dollars and follow the visitor's currency until typed over
const START = [
  { id: 'pack-1', name: 'Flour, small bag', example: '3.49', price: null, packs: '1', size: '5', unit: 'lb' },
  { id: 'pack-2', name: 'Flour, big bag', example: '15.99', price: null, packs: '1', size: '25', unit: 'lb' },
  { id: 'pack-3', name: 'Flour, organic', example: '6.29', price: null, packs: '1', size: '80', unit: 'oz' },
];
const TITLES = { weight: 'By weight', volume: 'By volume', count: 'By piece' };
const positive = { allowZero: false };
const optional = { optional: true, allowZero: false };

export function UnitPriceCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('unit-price', 'Unit price calculator');
  const signedIn = useSignedIn();
  const [picked, setPicked] = useState('');
  const [items, setItems] = useState(START);
  const priceText = (item) => item.price ?? (item.example ? localPriceText(item.example, code) : '');

  const groups = compareUnitPrices(items.map((item, index) => ({
    id: item.id,
    name: item.name.trim() || `Pack ${index + 1}`,
    price: readNumber(priceText(item), positive),
    packs: readNumber(item.packs, optional) ?? 1,
    size: readNumber(item.size, positive),
    unit: item.unit,
  })));
  const rows = groups.flatMap((group) => group.rows);
  const toSave = rows.find((row) => row.id === picked) ?? rows.find((row) => row.best) ?? rows[0];

  function keep() {
    keepIngredient({ name: toSave.name, price: toSave.price, quantity: Number(((toSave.packs ?? 1) * toSave.size).toFixed(3)), unit: toSave.unit, currency: code });
    event('ingredient_save_clicked', { via: signedIn ? 'account' : 'signup' });
  }

  return (
    <ToolShell title="Compare pack prices" currency onUse={markUsed}>
      <div className="space-y-3">
        {items.map((item, index) => {
          const update = (field) => (value) => setItems(items.map((row) => (row.id === item.id ? { ...row, [field]: value } : row)));
          return (
            <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2 rounded-xl border border-border bg-surface p-3 @3xl/calc:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_5rem_minmax(0,1fr)_7rem_auto]">
              <Field className="col-span-3 @3xl/calc:col-span-1" label="Pack or brand" type="text" value={item.name} onChange={update('name')} />
              <RemoveButton className="mt-5 @3xl/calc:order-last" label={`Remove ${item.name || `pack ${index + 1}`}`} onClick={() => setItems(items.filter((row) => row.id !== item.id))} />
              <Field className="col-span-2 @3xl/calc:col-span-1" label="Price" prefix={symbol} value={priceText(item)} onChange={update('price')} error={item.price === '' ? null : numberError(priceText(item), { optional: true, allowZero: false })} />
              <Field label="Packs" value={item.packs} onChange={update('packs')} error={numberError(item.packs, optional)} />
              <span className="@3xl/calc:hidden" aria-hidden="true" />
              <Field className="col-span-2 @3xl/calc:col-span-1" label="Size of one pack" value={item.size} onChange={update('size')} error={numberError(item.size, { optional: true, allowZero: false })} />
              <SelectField label="Unit" value={item.unit} onChange={update('unit')} options={PACK_UNITS} />
            </div>
          );
        })}
        <button type="button" className={addButton} onClick={() => setItems([...items, { id: nextId('pack'), name: '', example: null, price: '', packs: '1', size: '', unit: items.at(-1)?.unit ?? 'lb' }])}>+ Add another pack</button>
      </div>

      <div className="mt-6 space-y-5" aria-live="polite">
        {groups.length === 0 ? <p className="text-sm text-text-secondary">Enter a price and a size to see the unit price.</p> : null}
        {groups.map((group) => {
          const best = group.rows.filter((row) => row.best);
          return (
            <div key={group.family} className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
              <h3 className="text-lg font-bold text-text">{TITLES[group.family]}</h3>
              {best.length ? (
                <p className="mt-1 text-sm text-text">
                  {group.saving
                    ? <><strong className="text-emerald-700">{best.map((row) => row.name).join(' and ')}</strong> {best.length > 1 ? 'are' : 'is'} cheapest: {group.saving.toFixed(0)}% less than the dearest pack.</>
                    : 'These packs cost the same per unit.'}
                </p>
              ) : null}
              <div className="mt-3 overflow-x-auto" role="region" aria-label={`Unit prices ${TITLES[group.family].toLowerCase()}`} tabIndex={0}>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-text-secondary">
                      <th scope="col" className="py-2 pr-3 font-semibold">Pack</th>
                      {group.units.map(([unit, label]) => <th key={unit} scope="col" className="whitespace-nowrap px-2 py-2 text-right font-semibold">{label}</th>)}
                      <th scope="col" className="py-2 pl-2 text-right font-semibold">Compared</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row) => (
                      <tr key={row.id} className={`border-b border-border/70 last:border-0 ${row.best ? 'font-bold text-emerald-700' : 'text-text'}`}>
                        <th scope="row" className="py-2.5 pr-3 font-semibold">{row.name}</th>
                        {row.prices.map((price, index) => <td key={group.units[index][0]} className="whitespace-nowrap px-2 py-2.5 text-right">{unitPriceText(price, symbol)}</td>)}
                        <td className="whitespace-nowrap py-2.5 pl-2 text-right">{row.best ? 'Cheapest' : group.rows.length > 1 ? `+${row.moreThanBest.toFixed(0)}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
        {groups.length > 1 ? <p className="text-xs text-text-secondary">Weight, volume and pieces can’t be compared with each other, so each has its own table.</p> : null}
      </div>
      {toSave ? (
        <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
          <h3 className="font-bold text-text">Keep this price in your ingredients</h3>
          <p className="mt-1 text-sm text-text-secondary">Saved once, it costs every recipe you use it in.</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <SelectField className="min-w-0 flex-1 basis-48" label="Pack to save" value={toSave.id} onChange={setPicked} options={rows.map((row) => [row.id, `${row.name}${row.best ? ' (cheapest)' : ''}`])} />
            <Link href={signedIn ? LIBRARY_ADD_PATH : `/signup?next=${encodeURIComponent(LIBRARY_ADD_PATH)}&from=unit-price`} onClick={keep} className={`inline-flex items-center ${primaryButton}`}>{signedIn ? 'Save to my ingredients' : 'Save this free'}</Link>
          </div>
        </div>
      ) : null}
    </ToolShell>
  );
}
