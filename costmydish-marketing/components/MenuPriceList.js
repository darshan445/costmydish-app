'use client';

import { useState } from 'react';
import { addButton, Field, quietButton, RemoveButton, Row, SelectField, ToolShell, nextId, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { downloadTextFile } from '@/lib/download';
import { formatMoney } from '@/lib/food-cost';
import { menuPricesCsv, priceMenu } from '@/lib/menu-prices';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

// Example dishes in US dollars, shown in the visitor's currency until typed over
const START = [['Chicken alfredo', '3.65', '13.50'], ['Cheeseburger and fries', '3.90', '12.00'], ['Caesar salad', '2.30', '9.00'], ['Margherita pizza', '2.80', '']]
  .map(([name, cost, price], index) => ({ id: `menu-${index}`, name, example: { cost, price }, cost: null, price: null }));
const STEPS = [['0.01', 'Exact'], ['0.25', 'Next 0.25'], ['0.5', 'Next 0.50'], ['1', 'Next whole number'], ['x.95', 'Next price ending in .95']];
const optional = { optional: true, allowZero: false };
const targetRule = { allowZero: false, max: 99 };

/** Prices for several dishes at once from their plate costs. Nothing is stored. */
export function MenuPriceList() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('menu-price-list', 'Price several dishes at once');
  const [items, setItems] = useState(START);
  const [target, setTarget] = useState('30');
  const [step, setStep] = useState('x.95');
  const text = (item, key) => item[key] ?? (item.example?.[key] ? localPriceText(item.example[key], code) : '');
  const menu = priceMenu(items.map((item, index) => ({
    id: item.id, name: item.name.trim() || `Dish ${index + 1}`, cost: readNumber(text(item, 'cost'), optional), price: readNumber(text(item, 'price'), optional),
  })), readNumber(target, targetRule), step);
  const percent = (value) => (value == null ? '—' : `${value.toFixed(1)}%`);

  return (
    <ToolShell id="menu-price-list" title="Price several dishes at once" currency onUse={markUsed}>
      <div className="mb-5 grid grid-cols-2 gap-3 @xl/calc:max-w-md">
        <Field label="Food cost target" suffix="%" value={target} onChange={setTarget} error={numberError(target, targetRule)} />
        <SelectField label="Round prices up to" value={step} onChange={setStep} options={STEPS} />
      </div>
      <ul className="space-y-3">
        {items.map((item, index) => {
          const update = (field) => (value) => setItems(items.map((row) => (row.id === item.id ? { ...row, [field]: value } : row)));
          const row = menu.rows[index];
          return (
            <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2 rounded-xl border border-border bg-surface p-3 @3xl/calc:grid-cols-[minmax(0,2fr)_7rem_7rem_minmax(0,2fr)_auto]">
              <Field className="col-span-2 @3xl/calc:col-span-1" label="Dish" type="text" value={item.name} onChange={update('name')} maxLength={80} />
              <RemoveButton className="mt-5 @3xl/calc:order-last" label={`Remove ${row.name}`} onClick={() => setItems(items.filter((other) => other.id !== item.id))} />
              <Field label="Plate cost" prefix={symbol} value={text(item, 'cost')} onChange={update('cost')} error={numberError(text(item, 'cost'), optional)} />
              <Field label="Price now" prefix={symbol} value={text(item, 'price')} onChange={update('price')} error={numberError(text(item, 'price'), optional)} placeholder="Optional" />
              <p className="col-span-3 self-center text-sm text-text-secondary @3xl/calc:col-span-1 @3xl/calc:pt-4" aria-live="polite">
                <strong className="text-lg font-extrabold text-emerald-700">{formatMoney(row.suggested, symbol)}</strong>
                {row.suggested ? ` · ${percent(row.newPercent)} food cost` : ''}
                {row.nowPercent != null ? <span className="block text-xs">Now {percent(row.nowPercent)}{row.change > 0.004 ? `, ${formatMoney(row.change, symbol)} too low for your target` : row.change != null ? ', already at or above your target price' : ''}</span> : null}
              </p>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className={addButton} onClick={() => setItems([...items, { id: nextId('menu'), name: '', cost: null, price: null }])}>+ Add a dish</button>
        <button type="button" className={quietButton} disabled={!menu.count} onClick={() => { event('menu_prices_downloaded', { dish_count: menu.count }); downloadTextFile(menuPricesCsv(menu.rows), 'menu-prices.csv'); }}>Download as a spreadsheet</button>
      </div>
      <div className="mt-4 max-w-sm"><Row label="Average food cost of these prices" value={percent(menu.averagePercent)} /></div>
      <p className="text-xs text-text-secondary">The average counts each dish once. Costs are examples: type your own from the calculator above.</p>
    </ToolShell>
  );
}
