'use client';

import { PackagingName, PackagingNote } from '@/components/PackagingName';
import { addButton, Field, RemoveButton, Row } from '@/components/ToolKit';
import { formatMoney } from '@/lib/food-cost';
import { extraCostError, fullCost, MAX_PACKAGING_ROWS } from '@/lib/full-cost';

const EMPTY_ROW = { name: '', cost: '', quantity: '1', per: 'item' };

/**
 * "Packaging, labor and overhead (optional)" under a recipe calculator's result, with the same maths as a saved dish.
 * extras: see lib/full-cost.js · price: what one item sells for, or null. The food cost % above stays ingredients only.
 * saved: the person's packaging (web_packaging), to pick from · bare: the screen around it shows the full cost and profit already.
 */
export function PublicExtraCosts({ extras, onChange, currency, ingredientCost, makes, price, word, open, onOpen, saved, bare = false }) {
  const update = (patch) => onChange({ ...extras, ...patch });
  const packaging = extras.packaging.length ? extras.packaging : [EMPTY_ROW];
  const updateRow = (index, patch) => update({ packaging: packaging.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const full = fullCost(extras, { ingredientCost, makes, price });
  const added = full.packaging + full.labour + full.overhead;
  const percent = extras.overheadType === 'percent';

  return (
    <details open={open} onToggle={(event) => onOpen(event.currentTarget.open)} className="group mt-3 rounded-xl border border-border px-4" data-testid="public-extra-costs">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-bold text-text [&::-webkit-details-marker]:hidden">
        <span>Packaging, labor and overhead <span className="font-normal text-text-secondary">(optional)</span></span>
        <span className="text-primary transition group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      <div className="space-y-3 pb-4">
        {packaging.map((row, index) => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
            {saved?.length
              ? <PackagingName className="col-span-2" label="Packaging" row={row} onChange={(patch) => updateRow(index, patch)} saved={saved} currency={currency} placeholder="e.g. Box" />
              : <Field className="col-span-2" label="Packaging" type="text" value={row.name} onChange={(name) => updateRow(index, { name })} placeholder="e.g. Box" maxLength={80} />}
            {packaging.length > 1 ? <RemoveButton label={`Remove packaging ${row.name || index + 1}`} onClick={() => update({ packaging: packaging.filter((_, i) => i !== index) })} /> : <span />}
            <Field label="Cost each" prefix={currency} value={row.cost} onChange={(cost) => updateRow(index, { cost })} error={extraCostError(row.cost, 'cost')} placeholder="0.00" />
            <Field label={`How many per ${row.per === 'batch' ? 'batch' : word}`} value={row.quantity} onChange={(quantity) => updateRow(index, { quantity })} error={extraCostError(row.quantity, 'quantity')} />
            <PackagingNote className="col-span-3" row={row} onChange={(patch) => updateRow(index, patch)} saved={saved} currency={currency} />
          </div>
        ))}
        {packaging.length < MAX_PACKAGING_ROWS ? <button type="button" className={addButton} onClick={() => update({ packaging: [...packaging, EMPTY_ROW] })}>+ More packaging</button> : null}
        <div className="grid grid-cols-2 items-end gap-2">
          <Field label="Minutes per batch" value={extras.labourMinutes} onChange={(labourMinutes) => update({ labourMinutes })} error={extraCostError(extras.labourMinutes, 'minutes')} placeholder="0" />
          <Field label="Pay per hour" prefix={currency} value={extras.labourRate} onChange={(labourRate) => update({ labourRate })} error={extraCostError(extras.labourRate, 'rate')} placeholder="0.00" />
          <Field className="col-span-2" label={percent ? 'Overhead, % of ingredients' : 'Overhead per batch'} prefix={percent ? undefined : currency} suffix={percent ? '%' : undefined} value={extras.overheadValue} onChange={(overheadValue) => update({ overheadValue })} error={extraCostError(extras.overheadValue, extras.overheadType)} placeholder="0.00" hint="A share of rent, energy and fees" />
        </div>
        {added > 0 ? (
          <div aria-live="polite">
            <Row label="Added per batch" value={formatMoney(added, currency)} />
            {bare ? null : <Row label={`Full cost per ${word}`} value={formatMoney(full.perItem, currency)} strong />}
            {!bare && full.realProfit != null ? <Row label={`Real profit per ${word}`} value={full.realProfit < 0 ? `−${formatMoney(-full.realProfit, currency)}` : formatMoney(full.realProfit, currency)} tone={full.realProfit < 0 ? 'bad' : 'good'} /> : null}
          </div>
        ) : null}
        <p className="text-xs text-text-secondary">Food cost % still counts ingredients only.{full.minutes > 0 && !(full.rate > 0) ? ' Add the pay per hour to count your time.' : ''} These costs are saved with the dish. They show on the website, not in the phone app.</p>
      </div>
    </details>
  );
}
