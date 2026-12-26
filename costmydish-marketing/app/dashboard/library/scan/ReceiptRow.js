'use client';

import { useState } from 'react';
import { Field, SelectField } from '@/components/ToolKit';
import { usedText } from '@/lib/dish-rows';
import { NAME_MAX_LENGTH, UNIT_OPTIONS, formatMoney } from '@/lib/food-cost';
import { editRow, withPackaging, withTarget } from '@/lib/receipt';
import { unitLabel } from '../../ui';

const PILLS = {
  ready: ['Ready', 'bg-emerald-50 text-emerald-700'],
  same: ['No change', 'bg-surface-alt text-text-secondary'],
  check: ['Check', 'bg-amber-100 text-amber-800'],
  fix: ['Fill in', 'bg-amber-100 text-amber-800'],
  choose: ['Choose', 'bg-amber-100 text-amber-800'],
  other: ['Not used', 'bg-surface-alt text-text-secondary'],
  skip: ['Skipped', 'bg-surface-alt text-text-secondary'],
};
const UNITS = [{ group: 'Unit', units: [['', 'Unit…']] }, ...UNIT_OPTIONS];
const packText = (price, size, unit, symbol) => `${formatMoney(Number(price), symbol)} for ${usedText(size, unit)}`;
/** "$0.48 each ($24.00 for 50)" */
const eachText = ({ cost, pack_price: price, pack_quantity: count }, symbol) => `${formatMoney(Number(cost), symbol)} each${count > 1 ? ` (${formatMoney(Number(price), symbol)} for ${Number(count)})` : ''}`;
const quick = 'min-h-11 rounded-full border border-border bg-surface px-4 text-sm font-bold text-text transition hover:border-primary/30 disabled:opacity-50';

/**
 * One line of the receipt: which ingredient or packaging it is, the old and the new price, and what needs a look. library, packaging: sorted by name.
 * short: one line with the old and new price until the person wants to change something.
 */
export function ReceiptRow({ state, short = false, library, packaging = [], symbol, error, disabled, onChange, onUse }) {
  const { row, status, problems, checks, values, change } = state;
  // A box or bag: it is priced by the piece, and goes to Packaging
  const boxes = row.action === 'packaging';
  const item = boxes ? null : state.item;
  const known = boxes ? state.packagingItem : item;
  const now = known ? (boxes ? eachText(known, symbol) : packText(known.purchase_price, known.purchase_quantity, known.purchase_unit, symbol)) : '';
  const next = values ? (boxes ? eachText(values, symbol) : packText(values.purchase_price, values.purchase_quantity, values.purchase_unit, symbol)) : '—';
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(!short);
  const { line } = row;
  const suggestion = library.find((entry) => entry.id === row.suggestionId);
  const active = !['skip', 'choose'].includes(status);
  const editing = active && (open || status === 'fix');
  const title = row.action === 'new' ? row.name : known?.name ?? row.name;
  const [label, tone] = PILLS[status];
  const pick = (value) => onChange(value === 'skip' ? { ...row, action: 'skip' }
    : value.startsWith('pack:') ? withPackaging(row, packaging.find((entry) => `pack:${entry.id}` === value) ?? null)
      : withTarget(row.action === 'packaging' && row.sizeFrom !== 'typed' ? { ...row, sizeFrom: row.line.pack_size == null ? 'none' : 'receipt', size: row.line.pack_size == null ? '' : String(row.line.pack_size) } : row, library.find((entry) => entry.id === value) ?? null));
  // Stays open while typing: the first digit already makes a missing number valid
  const edit = (field) => (value) => { setOpen(true); onChange(editRow(row, { [field]: value })); };

  const percent = values && change != null && Math.abs(change) >= 0.0005 ? <span className={`ml-1.5 text-xs ${change > 0 ? 'text-red-700' : 'text-emerald-700'}`}>{change > 0 ? '+' : '−'}{Math.abs(change * 100).toFixed(1)}%</span> : null;
  const otherPack = item && values && !state.samePack && status !== 'other' ? <p className="mt-1 text-xs text-text-secondary">Another pack than you saved, so the size changes with the price.</p> : null;
  const fluid = state.fluid && values ? <p className="mt-1 text-xs text-text-secondary">We read OZ as fluid ounces, because this is a liquid.</p> : null;

  if (!full && ['ready', 'same'].includes(status) && !error) {
    return (
      <li id={row.id} className="flex scroll-mt-20 items-start gap-2 border-b border-border/70 py-2 pl-4 pr-2 last:border-0" data-testid="receipt-row" data-status={status}>
        <div className="min-w-0 flex-1 py-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="font-bold text-text [overflow-wrap:anywhere]">{title}</p>
            <p className="text-sm font-bold text-text" data-testid="new-price">{next}{percent}</p>
          </div>
          <p className="mt-0.5 flex flex-wrap justify-between gap-x-3 text-xs text-text-secondary">
            <span className="font-mono [overflow-wrap:anywhere]"><span className="sr-only">On the receipt: </span>{line.raw_text || line.name}</span>
            <span>{status === 'same' ? 'No change' : known ? `was ${now}` : boxes ? 'New packaging' : 'New ingredient'}</span>
          </p>
          {otherPack}
          {fluid}
          {state.twins > 1 ? <p className="mt-1 text-xs text-text-secondary">{state.twins} lines are the same thing. This one sets the price.</p> : null}
        </div>
        <button type="button" disabled={disabled} onClick={() => setFull(true)} aria-label={`Change ${title}`} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-primary underline">Change</button>
      </li>
    );
  }

  return (
    <li id={row.id} className="scroll-mt-20 border-b border-border/70 p-4 last:border-0" data-testid="receipt-row" data-status={status}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`font-bold [overflow-wrap:anywhere] ${status === 'skip' ? 'text-text-secondary' : 'text-text'}`}>{title || (boxes ? 'New packaging' : 'New ingredient')}</p>
          <p className="mt-0.5 font-mono text-xs text-text-secondary [overflow-wrap:anywhere]"><span className="sr-only">On the receipt: </span>{line.raw_text || line.name}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">{boxes ? 'Packaging' : 'Ingredient'}</span>
          <select
            aria-label={`${boxes ? 'Packaging' : 'Ingredient'} for ${line.raw_text || line.name}`}
            value={boxes ? `pack:${row.packagingId ?? 'new'}` : row.action === 'update' ? item?.id ?? '' : row.action === 'choose' ? '' : row.action}
            disabled={disabled}
            onChange={(event) => pick(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-surface px-2 text-base text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
          >
            <option value="" disabled>Choose…</option>
            <option value="new">Add as a new ingredient</option>
            <option value="pack:new">Add as new packaging</option>
            <option value="skip">Skip this line</option>
            {library.length ? <optgroup label="Your ingredients">{library.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</optgroup> : null}
            {packaging.length ? <optgroup label="Your packaging">{packaging.map((entry) => <option key={entry.id} value={`pack:${entry.id}`}>{entry.name}</option>)}</optgroup> : null}
          </select>
        </label>
        {active ? (
          <dl className="self-end text-sm">
            {known ? <div className="flex justify-between gap-3"><dt className="text-text-secondary">Now</dt><dd className="text-right text-text-secondary">{now}</dd></div> : null}
            <div className="flex justify-between gap-3">
              <dt className="text-text-secondary">{known ? 'New' : 'Price'}</dt>
              <dd className="text-right font-bold text-text" data-testid="new-price">
                {next}
                {percent}
              </dd>
            </div>
          </dl>
        ) : null}
      </div>

      {status === 'choose' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestion ? <button type="button" className={quick} disabled={disabled} onClick={() => pick(suggestion.id)}>It’s {suggestion.name}</button> : null}
          <button type="button" className={quick} disabled={disabled} onClick={() => pick('new')}>Add as new</button>
          <button type="button" className={quick} disabled={disabled} onClick={() => pick('skip')}>Skip</button>
        </div>
      ) : null}
      {status === 'choose' && suggestion && row.unit && row.unit !== suggestion.purchase_unit ? <p className="mt-2 text-xs text-text-secondary">Bought by {unitLabel(row.unit)} here, by {unitLabel(suggestion.purchase_unit)} as you saved it.</p> : null}

      {otherPack}
      {fluid}
      {state.twins > 1 && active ? (
        <p className="mt-2 text-xs text-text-secondary">
          {status === 'other' ? 'Another line of this receipt sets this price. ' : `${state.twins} lines are the same thing. This one sets the price.`}
          {status === 'other' ? <button type="button" disabled={disabled} onClick={() => onUse(state.key, row.id)} className="min-h-11 font-semibold text-primary underline">Use this line instead</button> : null}
        </p>
      ) : null}

      {editing ? (
        <div className="mt-3 grid grid-cols-2 items-start gap-2 sm:grid-cols-4">
          {row.action === 'new' || (boxes && !known) ? <Field className="col-span-2 sm:col-span-4" label="Name" type="text" maxLength={NAME_MAX_LENGTH} value={row.name} onChange={edit('name')} error={problems.name} /> : null}
          <Field label="Paid for this line" prefix={symbol} value={row.total} onChange={edit('total')} error={problems.total} />
          <Field label="Packs bought" value={row.packs} onChange={edit('packs')} error={problems.packs} />
          <Field label={boxes ? 'How many in a pack' : 'Size of one pack'} value={row.size} onChange={edit('size')} error={problems.size} />
          {boxes ? null : <SelectField label="Pack unit" value={row.unit} onChange={edit('unit')} options={UNITS} hint={problems.unit} />}
        </div>
      ) : null}
      {checks.length && ['check', 'ready'].includes(status) ? (
        <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2">
          <ul className="text-xs font-semibold leading-relaxed text-amber-900">{checks.map((check) => <li key={check}>{check}.</li>)}</ul>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-bold text-text">
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-primary)]" checked={row.checked} disabled={disabled} onChange={(event) => onChange({ ...row, checked: event.target.checked })} />
            This line is right
          </label>
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-sm font-semibold text-red-700">Not saved: {error}</p> : null}
      {active && status !== 'fix' ? <button type="button" onClick={() => setOpen(!open)} disabled={disabled} className="-mb-2 mt-1 min-h-11 text-sm font-semibold text-primary">{open ? 'Close' : 'Change the numbers'}</button> : null}
    </li>
  );
}
