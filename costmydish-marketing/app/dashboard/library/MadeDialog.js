'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Field, SelectField } from '@/components/ToolKit';
import { formatMoney, NAME_MAX_LENGTH, parseDecimal, UNIT_OPTIONS } from '@/lib/food-cost';
import { batchOf, changeSizeUnit } from '@/lib/made-recipes';
import { decimalQuantity, quantityError } from '@/lib/recipe-scale';
import { Dialog, primaryButtonClass, secondaryButtonClass } from '../ui';

/** A Library item that comes from one of the person's own recipes: the cost is the recipe's, only its name and what a batch makes can change. */
export function MadeDialog({ item, symbol, onSave, onClose }) {
  const [row, setRow] = useState({ name: item.name, buyQty: String(Number(item.purchase_quantity)), buyUnit: item.purchase_unit });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState('');
  const batch = batchOf(item.made.rows);
  const error = quantityError(row.buyQty);
  const nameError = row.name.trim() ? null : 'Enter a name';

  async function save(event) {
    event.preventDefault();
    if (error || nameError) return;
    setSaving(true);
    setFailed('');
    try {
      await onSave({ name: row.name.trim().replace(/\s+/g, ' '), quantity: parseDecimal(decimalQuantity(row.buyQty)), unit: row.buyUnit, batch });
    } catch (problem) {
      setFailed(problem.message);
      setSaving(false);
    }
  }

  return (
    <Dialog
      title="Your recipe"
      onClose={onClose}
      busy={saving}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" form="made-form" disabled={saving || Boolean(error || nameError)} className={primaryButtonClass}>{saving ? 'Saving…' : 'Save changes'}</button>
        </>
      )}
    >
      <form id="made-form" onSubmit={save} noValidate className="space-y-4">
        <p className="rounded-xl bg-primary/5 px-3 py-2.5 text-sm text-primary-dark">
          One batch costs <strong>{formatMoney(Number(item.purchase_price), symbol)}</strong>. That is what its ingredients cost today, so there is no price to type.{' '}
          <Link href={`/dashboard/dishes/view?id=${item.made.recipeId}`} className="font-semibold underline">Open “{item.made.name}”</Link>
        </p>
        <Field label="Name" type="text" value={row.name} onChange={(name) => setRow({ ...row, name })} error={nameError} maxLength={NAME_MAX_LENGTH} />
        <div className="grid grid-cols-2 items-start gap-3">
          <Field label="One batch makes" value={row.buyQty} onChange={(buyQty) => setRow({ ...row, buyQty })} error={error} />
          <SelectField label="Unit" value={row.buyUnit} onChange={(unit) => setRow({ ...row, buyUnit: unit, buyQty: changeSizeUnit(row, unit, { ...batch, makes: {} }) })} options={UNIT_OPTIONS} />
        </div>
        {item.dishCount > 0 ? <p className="text-xs text-text-secondary">Used in {item.dishCount} recipe{item.dishCount === 1 ? '' : 's'}. A new batch size changes the cost there.</p> : null}
        {failed ? <p role="alert" className="text-sm font-semibold text-red-600">{failed}</p> : null}
      </form>
    </Dialog>
  );
}
