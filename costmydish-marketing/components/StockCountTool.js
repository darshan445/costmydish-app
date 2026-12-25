'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { Field, PrintButton, RemoveButton, Row, SelectField, ToolShell, addButton, nextId, primaryButton, quietButton, useToolTracking } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { getCurrency, localPriceText } from '@/lib/currency';
import { NAME_MAX_LENGTH, UNIT_OPTIONS, convertQuantity, formatMoney } from '@/lib/food-cost';
import { MAX_ROWS, keepCount, readCount, readRow } from '@/lib/pending-stock';
import { esc, printDocument } from '@/lib/print-doc';
import { amountValue, packsToBuy, stockRow, stockTotals, stockUnits } from '@/lib/stock';
import { STOCK_EXAMPLE } from '@/lib/stock-example';
import { numberError } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const UNIT_LABELS = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));
const POSITIVE = { optional: true, allowZero: false, max: 1000000 };
const AMOUNT = { optional: true, max: 1000000 };
const blank = () => ({ id: nextId('item'), name: '', price: '', packQty: '1', packUnit: 'lb', quantity: '', unit: 'lb', low: '' });

function sheetHtml(rows, totals, symbol) {
  const amount = (value, unit) => (value == null ? '' : `${amountValue(value)} ${UNIT_LABELS[unit] ?? unit}`);
  return printDocument({
    title: 'Stock count',
    body: `<h1>Stock count</h1><p class="muted">${esc(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))} · ${totals.counted} of ${totals.items} counted</p>
<table><thead><tr><th>Item</th><th>Pack</th><th class="num">Counted</th><th class="num">Value</th><th class="num">Low level</th><th class="num">Packs to buy</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${esc(row.name)}</td><td>${esc(amount(row.item.purchase_quantity, row.item.purchase_unit))}</td><td class="num">${esc(amount(row.quantity, row.unit))}</td><td class="num">${row.quantity == null ? '' : esc(formatMoney(row.value, symbol))}</td><td class="num">${esc(amount(row.lowLevel, row.unit))}</td><td class="num">${row.low ? packsToBuy(row) : ''}</td></tr>`).join('')}</tbody></table>
<p><strong>Stock value: ${esc(formatMoney(totals.total, symbol))}</strong></p>`,
    css: 'thead{display:table-header-group}',
  });
}

function Item({ row, result, symbol, onChange, onRemove, number }) {
  const set = (field) => (value) => onChange({ ...row, [field]: value });
  function setPackUnit(packUnit) {
    onChange({ ...row, packUnit, unit: convertQuantity(1, row.unit, packUnit) == null ? packUnit : row.unit });
  }
  const label = row.name.trim() || `item ${number}`;
  return (
    <li className="rounded-xl border border-border bg-surface p-3" data-testid="count-item">
      <div className="grid grid-cols-6 items-start gap-2 @3xl/calc:grid-cols-[minmax(0,2fr)_6.5rem_5rem_5.5rem_6rem_5.5rem_5.5rem_2.75rem]">
        <Field className="col-span-5 @3xl/calc:col-span-1" label="Item" type="text" maxLength={NAME_MAX_LENGTH} value={row.name} onChange={set('name')} />
        <RemoveButton className="mt-5 justify-self-end @3xl/calc:order-last" label={`Remove ${label}`} onClick={onRemove} />
        <Field className="col-span-2 @3xl/calc:col-span-1" label="Pack price" prefix={symbol} value={row.price} onChange={set('price')} error={numberError(row.price, { ...POSITIVE, max: 100000000 })} />
        <Field className="col-span-2 @3xl/calc:col-span-1" label="Pack size" value={row.packQty} onChange={set('packQty')} error={numberError(row.packQty, POSITIVE)} />
        <SelectField className="col-span-2 @3xl/calc:col-span-1" label="Pack unit" value={row.packUnit} onChange={setPackUnit} options={UNIT_OPTIONS} />
        <Field className="col-span-2 @3xl/calc:col-span-1" label="Counted" value={row.quantity} onChange={set('quantity')} error={numberError(row.quantity, AMOUNT)} />
        <SelectField className="col-span-2 @3xl/calc:col-span-1" label="Counted in" value={row.unit} onChange={set('unit')} options={stockUnits(row.packUnit)} />
        <Field className="col-span-2 @3xl/calc:col-span-1" label="Low below" value={row.low} onChange={set('low')} error={numberError(row.low, AMOUNT)} />
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
        <span>{result.quantity == null ? 'Not counted yet' : <>Worth <strong className="text-text">{formatMoney(result.value, symbol)}</strong></>}</span>
        {result.low ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Low: buy {packsToBuy(result)} {packsToBuy(result) === 1 ? 'pack' : 'packs'}</span> : null}
      </p>
    </li>
  );
}

/** A free stock count in the browser. "Save this free" carries it into the Library and stock of an account. */
export function StockCountTool() {
  const pathname = usePathname();
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const signedIn = useSignedIn();
  const { markUsed, event } = useToolTracking('stock-count', 'Free stock count');
  // null: the example, whose prices follow the visitor's currency
  const [edited, setEdited] = useState(null);
  const [restored, setRestored] = useState(false);
  const rows = edited ?? STOCK_EXAMPLE.map((row) => ({ ...row, price: localPriceText(row.price, code) }));

  useEffect(() => {
    const saved = readCount();
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage can only be read after the first render
    setEdited(saved.rows.map((row) => ({ ...row, id: nextId('item') })));
    setRestored(true);
  }, []);

  function change(next) {
    setEdited(next);
    keepCount({ rows: next, currency: code });
  }
  const results = rows.map((row) => { const { item, entry } = readRow(row); return stockRow(item, entry); });
  const named = results.filter((row) => row.name || row.quantity != null);
  const totals = stockTotals(named);
  const low = results.filter((row) => row.low);
  const saveable = rows.some((row) => row.name.trim());

  function keep(via) {
    keepCount({ rows, currency: code, wanted: true });
    track('save_count_cta_clicked', { page: pathname, item_count: rows.length, via });
  }

  return (
    <ToolShell title="Free online stock count" currency onUse={markUsed}>
      {restored ? <p role="status" className="mb-4 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-sm text-primary-dark">This is the count you made here before.</p> : null}
      <div className="grid gap-6">
        <div className="min-w-0">
          <ul className="space-y-3">
            {rows.map((row, index) => (
              <Item key={row.id} row={row} number={index + 1} result={results[index]} symbol={symbol} onChange={(next) => change(rows.map((item) => (item.id === row.id ? next : item)))} onRemove={() => change(rows.filter((item) => item.id !== row.id))} />
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {rows.length < MAX_ROWS ? <button type="button" className={addButton} onClick={() => { markUsed(); change([...rows, blank()]); }}>+ Add an item</button> : null}
            <button type="button" className={quietButton} onClick={() => { setRestored(false); change([blank()]); }}>Start with an empty list</button>
          </div>
        </div>
        <div className="grid items-start gap-6 @3xl/calc:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm" data-testid="count-result">
            <div aria-live="polite">
              <Row label="Stock value" value={totals.counted ? formatMoney(totals.total, symbol) : '—'} strong />
              <Row label="Counted" value={`${totals.counted} of ${totals.items}`} />
              <Row label="Low" value={low.length} />
              {low.length ? <p className="mt-3 text-sm text-text"><strong>To buy:</strong> {low.map((row) => `${row.name || 'unnamed item'} (${packsToBuy(row)} × ${amountValue(row.item.purchase_quantity)} ${UNIT_LABELS[row.item.purchase_unit]})`).join(', ')}</p> : null}
              {totals.unpriced ? <p className="mt-3 text-xs font-semibold text-amber-700">{totals.unpriced === 1 ? '1 item has' : `${totals.unpriced} items have`} no price or pack size, so {totals.unpriced === 1 ? 'it isn’t' : 'they aren’t'} in the value.</p> : null}
              <p className="mt-3 text-xs text-text-secondary">An empty amount is “not counted”. Type 0 when there is none left.</p>
            </div>
            <div className="mt-4"><PrintButton quiet disabled={named.length === 0} build={() => sheetHtml(named, totals, symbol)} title="Stock count" event={event}>Print this count</PrintButton></div>
          </div>
          {saveable ? (
            <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5" data-cta-location="stock-count-save">
              <p className="font-bold text-primary-dark">Keep this count</p>
              <p className="mt-1 text-sm leading-relaxed text-text-secondary">Save it to a free account and next week you only type the amounts. The same prices also cost your recipes.</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <Link href={signedIn ? '/dashboard/stock' : `/signup?next=${encodeURIComponent('/dashboard/stock')}&from=stock-count`} onClick={() => keep(signedIn ? 'account' : 'signup')} className={`inline-flex items-center ${primaryButton}`}>{signedIn ? 'Save to my inventory' : 'Save this free'}</Link>
                {signedIn ? null : <Link href={`/login?next=${encodeURIComponent('/dashboard/stock')}`} onClick={() => keep('login')} className="inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline hover:text-primary">I have an account</Link>}
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <p className="mt-4 text-xs text-text-secondary">Your count stays in this browser until you save it to an account.</p>
    </ToolShell>
  );
}
