import { useState } from 'react';
import { Field, SelectField } from '@/components/ToolKit';
import { usedText } from '@/lib/dish-rows';
import { formatMoney, UNIT_OPTIONS } from '@/lib/food-cost';

const pack = (item, symbol) => `${formatMoney(Number(item.purchase_price), symbol)} for ${usedText(Number(item.purchase_quantity), item.purchase_unit)}`;

/** What this row does, in a few words. */
function Change({ state, symbol }) {
  const { item, values, status, row } = state;
  if (status === 'update') {
    const moved = Number(item.purchase_price) !== values.purchase_price || Number(item.purchase_quantity) !== values.purchase_quantity || item.purchase_unit !== values.purchase_unit;
    return <>{moved ? <>was {pack(item, symbol)}</> : 'New waste or note'}{item.dishCount ? ` · used in ${item.dishCount} recipe${item.dishCount === 1 ? '' : 's'}` : ''}</>;
  }
  if (status === 'made') return 'One of your recipes. Its price comes from the recipe';
  if (status === 'twice') return 'Its name is in your list twice. The first one counts';
  if (row.container && values) return `“${row.container}” doesn’t say how much is in it, so it counts as a piece`;
  return row.notes;
}

/** One row of the list. on: it will be saved. A row that misses something opens by itself. */
export function ImportRow({ state, symbol, on, onToggle, onChange, error, disabled }) {
  const { row, errors, values, status } = state;
  const [open, setOpen] = useState(status === 'fix');
  const fixing = status === 'fix';
  const can = status === 'new' || status === 'update';
  const set = (key) => (value) => onChange({ ...row, [key]: value });
  return (
    <li className="border-t border-border px-4 py-3 first:border-0" data-testid="import-row">
      <div className="flex items-start gap-3">
        {can ? <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-primary)]" aria-label={`Save ${row.name}`} checked={on} disabled={disabled} onChange={onToggle} /> : null}
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text [overflow-wrap:anywhere]">{row.name || 'No name'}</p>
          <p className="text-xs text-text-secondary [overflow-wrap:anywhere]"><Change state={state} symbol={symbol} /></p>
          {error ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          {values ? <p className="text-sm font-semibold text-text">{pack(values, symbol)}</p> : null}
          {fixing || status === 'made' ? null : <button type="button" disabled={disabled} aria-expanded={open} aria-label={`Change ${row.name}`} onClick={() => setOpen(!open)} className="min-h-8 text-xs font-semibold text-primary underline">{open ? 'Close' : 'Change'}</button>}
        </div>
      </div>
      {fixing || open ? (
        <div className="mt-2 grid grid-cols-2 items-start gap-2 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr]">
          <Field className="col-span-2 sm:col-span-1" label="Ingredient" type="text" value={row.name} onChange={set('name')} error={errors.name} maxLength={80} />
          <Field label="Price paid" prefix={symbol} value={row.price} onChange={set('price')} error={errors.price} />
          <Field label="Pack size" value={row.quantity} onChange={set('quantity')} error={errors.quantity} />
          <div>
            <SelectField label="Unit" value={row.unit} onChange={set('unit')} options={[...(row.unit ? [] : [['', 'Pick one']]), ...UNIT_OPTIONS]} />
            {errors.unit ? <span className="mt-1 block text-xs font-semibold text-red-600">{errors.unit}</span> : null}
          </div>
          {errors.waste ? <Field label="Waste" suffix="%" value={row.waste} onChange={set('waste')} error={errors.waste} /> : null}
        </div>
      ) : null}
    </li>
  );
}
