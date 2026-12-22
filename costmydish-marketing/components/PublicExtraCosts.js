'use client';

import { useState } from 'react';
import { addButton, Field, RemoveButton, Row } from '@/components/ToolKit';
import { formatMoney } from '@/lib/food-cost';
import { EMPTY_EXTRAS, extraCostError, fullCost, MAX_PACKAGING_ROWS } from '@/lib/full-cost';

const EMPTY_ROW = { name: '', cost: '', quantity: '1', per: 'item' };

/**
 * "Packaging, time and overheads (optional)" under a public recipe calculator's result, with the same maths as a saved dish.
 * price: what one item sells for, or null. The food cost % above stays ingredients only.
 */
export function PublicExtraCosts({ currency, ingredientCost, makes, price, word, startOpen = false }) {
  const [extras, setExtras] = useState(EMPTY_EXTRAS);
  const update = (patch) => setExtras((current) => ({ ...current, ...patch }));
  const packaging = extras.packaging.length ? extras.packaging : [EMPTY_ROW];
  const updateRow = (index, patch) => update({ packaging: packaging.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const full = fullCost(extras, { ingredientCost, makes, price });
  const added = full.packaging + full.labour + full.overhead;

  return (
    <details open={startOpen} className="group mt-3 rounded-xl border border-border px-4" data-testid="public-extra-costs">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-bold text-text [&::-webkit-details-marker]:hidden">
        <span>Packaging, time and overheads <span className="font-normal text-text-secondary">(optional)</span></span>
        <span className="text-primary transition group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      <div className="space-y-3 pb-4">
        {packaging.map((row, index) => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2">
            <Field className="col-span-2" label="Packaging" type="text" value={row.name} onChange={(name) => updateRow(index, { name })} placeholder="e.g. Box" maxLength={80} />
            {packaging.length > 1 ? <RemoveButton className="mt-5" label={`Remove packaging ${row.name || index + 1}`} onClick={() => update({ packaging: packaging.filter((_, i) => i !== index) })} /> : <span />}
            <Field label="Cost each" prefix={currency} value={row.cost} onChange={(cost) => updateRow(index, { cost })} error={extraCostError(row.cost, 'cost')} placeholder="0.00" />
            <Field label={`How many per ${word}`} value={row.quantity} onChange={(quantity) => updateRow(index, { quantity })} error={extraCostError(row.quantity, 'quantity')} />
          </div>
        ))}
        {packaging.length < MAX_PACKAGING_ROWS ? <button type="button" className={addButton} onClick={() => update({ packaging: [...packaging, EMPTY_ROW] })}>+ More packaging</button> : null}
        <div className="grid grid-cols-2 gap-2">
          <Field label="Minutes per batch" value={extras.labourMinutes} onChange={(labourMinutes) => update({ labourMinutes })} error={extraCostError(extras.labourMinutes, 'minutes')} placeholder="0" />
          <Field label="Pay per hour" prefix={currency} value={extras.labourRate} onChange={(labourRate) => update({ labourRate })} error={extraCostError(extras.labourRate, 'rate')} placeholder="0.00" />
          <Field className="col-span-2" label="Overheads per batch" prefix={currency} value={extras.overheadValue} onChange={(overheadValue) => update({ overheadValue })} error={extraCostError(extras.overheadValue, 'amount')} placeholder="0.00" hint="A share of rent, energy and fees" />
        </div>
        {added > 0 ? (
          <div aria-live="polite">
            <Row label="Added per batch" value={formatMoney(added, currency)} />
            <Row label={`Full cost per ${word}`} value={formatMoney(full.perItem, currency)} strong />
            {full.realProfit != null ? <Row label={`Real profit per ${word}`} value={full.realProfit < 0 ? `−${formatMoney(-full.realProfit, currency)}` : formatMoney(full.realProfit, currency)} tone={full.realProfit < 0 ? 'bad' : 'good'} /> : null}
          </div>
        ) : null}
        <p className="text-xs text-text-secondary">Food cost % still counts ingredients only.{full.minutes > 0 && !(full.rate > 0) ? ' Add the pay per hour to count your time.' : ''} In a free account you can add them to the saved dish.</p>
      </div>
    </details>
  );
}
