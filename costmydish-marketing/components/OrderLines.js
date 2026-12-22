'use client';

import { addButton, Field, RemoveButton, nextId } from '@/components/ToolKit';
import { formatMoney } from '@/lib/food-cost';
import { numberError, readNumber } from '@/lib/tool-number';

const optional = { optional: true };

/** Typed rows as numbers for orderTotals. */
export function readLines(rows) {
  return rows.filter((row) => row.name.trim() || row.price.trim()).map((row) => ({ name: row.name.trim(), qty: readNumber(row.qty, optional), price: readNumber(row.price, optional) }));
}

/** Rows as printed cells: name, quantity, price, total. */
export function printedLines(totals, symbol) {
  return totals.rows.map((row) => [row.name || 'Item', row.qty ?? '', row.price == null ? '' : formatMoney(row.price, symbol), formatMoney(row.total, symbol)]);
}

/** Item, quantity and price rows of an order form, quote or invoice. */
export function OrderLines({ rows, onChange, symbol, qtyLabel = 'Quantity', priceLabel = 'Price each', addLabel = '+ Add item' }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 text-sm font-bold text-text">Items</legend>
      {rows.map((row, index) => {
        const update = (field) => (value) => onChange(rows.map((item) => (item.id === row.id ? { ...item, [field]: value } : item)));
        return (
          <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 rounded-xl border border-border bg-surface p-3 @xl/calc:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <Field className="col-span-3 @xl/calc:col-span-1" label="Item" type="text" value={row.name} onChange={update('name')} />
            <Field label={qtyLabel} value={row.qty} onChange={update('qty')} error={numberError(row.qty, optional)} />
            <Field label={priceLabel} prefix={symbol} value={row.price} onChange={update('price')} error={numberError(row.price, optional)} />
            <RemoveButton label={`Remove ${row.name || `item ${index + 1}`}`} onClick={() => onChange(rows.filter((item) => item.id !== row.id))} />
          </div>
        );
      })}
      <button type="button" className={addButton} onClick={() => onChange([...rows, { id: nextId('item'), name: '', qty: '1', price: '' }])}>{addLabel}</button>
    </fieldset>
  );
}
