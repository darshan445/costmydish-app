'use client';

import { usePathname } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { getCurrency, localPriceText } from '@/lib/currency';
import { downloadTextFile } from '@/lib/download';
import { formatMoney } from '@/lib/food-cost';
import { classifyMenu, menuCsv, topEarner } from '@/lib/menu-engineering';
import { useCurrencyCode } from '@/lib/use-currency';

// Example menu, US prices: [name, cost, price, sold]
const EXAMPLE = [
  ['Margherita pizza', '3.10', '14.00', '220'],
  ['Chicken alfredo', '4.40', '17.00', '180'],
  ['Caesar salad', '2.20', '11.00', '60'],
  ['Ribeye steak', '12.50', '34.00', '45'],
  ['Fish tacos', '3.60', '15.00', '140'],
  ['Mushroom risotto', '2.90', '16.00', '40'],
  ['Cheeseburger', '4.10', '13.50', '260'],
  ['Tiramisu', '1.60', '8.00', '90'],
];

const CLASS_INFO = {
  star: { label: 'Star', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200', advice: 'High profit, popular. Keep the recipe consistent, give it a good spot and don’t discount.' },
  plowhorse: { label: 'Plowhorse', tone: 'bg-sky-50 text-sky-800 border-sky-200', advice: 'Popular, low profit. Raise the price a little, trim the portion or swap a costly ingredient.' },
  puzzle: { label: 'Puzzle', tone: 'bg-amber-50 text-amber-800 border-amber-200', advice: 'High profit, few sales. Give it a better spot, rename or describe it better, have staff suggest it.' },
  dog: { label: 'Dog', tone: 'bg-red-50 text-red-800 border-red-200', advice: 'Low profit, few sales. Rework it or take it off the menu.' },
};

let id = 0;
const nextId = () => `item-${(id += 1)}`;

function num(text) {
  const value = Number(String(text ?? '').replace(',', '.').trim());
  return Number.isFinite(value) && value >= 0 ? value : null;
}

const cell = 'w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 py-2 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export function MenuEngineeringMatrix() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const pathname = usePathname();
  const used = useRef(false);
  const [edited, setEdited] = useState(null);

  const exampleRows = useMemo(
    () => EXAMPLE.map(([name, cost, price, sold], index) => ({ id: `ex-${index}`, name, cost: localPriceText(cost, code), price: localPriceText(price, code), sold })),
    [code],
  );
  const rows = edited ?? exampleRows;
  const setRows = (update) => setEdited((current) => update(current ?? exampleRows));

  const result = useMemo(
    () => classifyMenu(rows.map((row) => ({ id: row.id, name: row.name || 'Unnamed item', cost: num(row.cost), price: num(row.price), sold: num(row.sold) }))),
    [rows],
  );
  const best = topEarner(result.rows);
  const kindById = Object.fromEntries(result.rows.map((row) => [row.id, row]));

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'menu-engineering', title: 'Menu engineering matrix', page: pathname });
  }

  function downloadCsv() {
    const labels = Object.fromEntries(Object.entries(CLASS_INFO).map(([kind, info]) => [kind, info.label]));
    downloadTextFile(menuCsv(result.rows, labels), 'menu-engineering-worksheet.csv');
    markUsed();
  }

  const update = (rowId, field, value) => setRows((current) => current.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)));

  return (
    <section id="calculator" onChangeCapture={markUsed} className="scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">Menu engineering worksheet</h2>
        <CurrencySelect />
      </div>
      <p className="mb-4 text-sm leading-relaxed text-text-secondary">
        Enter each item’s plate cost, menu price and how many you sold in the same period (a week or a month). The example is
        a small restaurant menu: clear it and add yours. Compare like with like: mains with mains, desserts with desserts.
      </p>

      <div className="space-y-3">
        <div className="hidden grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)_44px] gap-2 px-1 text-xs font-bold uppercase tracking-wider text-text-secondary md:grid">
          <span>Item</span><span>Plate cost</span><span>Price</span><span>Sold</span><span>Class</span><span />
        </div>
        {rows.map((row) => {
          const info = kindById[row.id];
          return (
            <div key={row.id} className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface p-3 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)_44px] md:items-center md:border-0 md:bg-transparent md:p-0">
              <input aria-label="Item" className={`${cell} col-span-2 font-semibold md:col-span-1`} value={row.name} onChange={(event) => update(row.id, 'name', event.target.value)} placeholder="Item name" />
              <label className="flex items-center gap-1 text-xs text-text-secondary md:block">
                <span className="w-16 shrink-0 md:sr-only">Cost</span>
                <input aria-label="Plate cost" inputMode="decimal" className={cell} value={row.cost} onChange={(event) => update(row.id, 'cost', event.target.value)} placeholder="0.00" />
              </label>
              <label className="flex items-center gap-1 text-xs text-text-secondary md:block">
                <span className="w-16 shrink-0 md:sr-only">Price</span>
                <input aria-label="Menu price" inputMode="decimal" className={cell} value={row.price} onChange={(event) => update(row.id, 'price', event.target.value)} placeholder="0.00" />
              </label>
              <label className="flex items-center gap-1 text-xs text-text-secondary md:block">
                <span className="w-16 shrink-0 md:sr-only">Sold</span>
                <input aria-label="Number sold" inputMode="numeric" className={cell} value={row.sold} onChange={(event) => update(row.id, 'sold', event.target.value)} placeholder="0" />
              </label>
              <span className="flex items-center">
                {info ? (
                  <span>
                    <span className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${CLASS_INFO[info.kind].tone}`}>{CLASS_INFO[info.kind].label}</span>
                    <span className="mt-1 block text-xs text-text-secondary">{formatMoney(info.margin, symbol)} each · {(info.mix * 100).toFixed(1)}% of sales</span>
                  </span>
                ) : (
                  <span className="text-xs text-text-secondary">Fill in all 3</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                aria-label={`Remove ${row.name || 'item'}`}
                className="col-span-2 flex h-11 items-center justify-center rounded-lg text-lg text-text-secondary transition hover:bg-red-50 hover:text-red-600 md:col-span-1 md:w-11"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => setRows((current) => [...current, { id: nextId(), name: '', cost: '', price: '', sold: '' }])} className="rounded-full border-2 border-dashed border-primary/30 px-5 py-2.5 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5">
          + Add item
        </button>
        <button type="button" onClick={() => setEdited([{ id: nextId(), name: '', cost: '', price: '', sold: '' }])} className="text-xs font-semibold text-text-secondary underline hover:text-primary">
          Clear and enter my menu
        </button>
        <button type="button" onClick={downloadCsv} disabled={result.rows.length === 0} className="text-xs font-semibold text-text-secondary underline hover:text-primary disabled:opacity-50">
          Download worksheet (CSV for Excel or Google Sheets)
        </button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {[['puzzle', 'star'], ['dog', 'plowhorse']].flat().map((kind) => {
          const items = result.rows.filter((row) => row.kind === kind);
          return (
            <div key={kind} className={`rounded-2xl border p-4 ${CLASS_INFO[kind].tone}`}>
              <p className="text-sm font-extrabold">
                {CLASS_INFO[kind].label}s <span className="font-semibold opacity-75">({kind === 'star' || kind === 'puzzle' ? 'high' : 'low'} profit, {kind === 'star' || kind === 'plowhorse' ? 'popular' : 'less popular'})</span>
              </p>
              <p className="mt-1 text-sm">{items.length ? items.map((item) => item.name).join(', ') : 'None'}</p>
              <p className="mt-2 text-xs leading-relaxed opacity-90">{CLASS_INFO[kind].advice}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl border border-border bg-surface p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <p><span className="block text-xs text-text-secondary">Average contribution margin</span><span className="font-extrabold text-text">{formatMoney(result.avgMargin, symbol)}</span></p>
        <p><span className="block text-xs text-text-secondary">Popular if share of sales ≥</span><span className="font-extrabold text-text">{(result.popularityLine * 100).toFixed(1)}%</span></p>
        <p><span className="block text-xs text-text-secondary">Total contribution margin</span><span className="font-extrabold text-text">{formatMoney(result.totalMargin, symbol)}</span></p>
        <p><span className="block text-xs text-text-secondary">Earns the most in total</span><span className="font-extrabold text-text">{best ? `${best.name} (${formatMoney(best.margin * best.sold, symbol)})` : '—'}</span></p>
      </div>
    </section>
  );
}
