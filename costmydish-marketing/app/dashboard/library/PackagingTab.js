'use client';

import { useCallback, useEffect, useState } from 'react';
import { Field } from '@/components/ToolKit';
import { loadAllExtraCosts } from '@/lib/extra-costs';
import { formatMoney, priceError } from '@/lib/food-cost';
import { costOfOne, dishesWith, PACKAGING_NAME_MAX } from '@/lib/packaging';
import { deletePackaging, loadPackaging, savePackaging } from '@/lib/packaging-store';
import { numberError, readNumber } from '@/lib/tool-number';
import { ConfirmDialog, Dialog, EmptyState, ErrorState, ListSkeleton, primaryButtonClass, secondaryButtonClass } from '../ui';

const PACK_RULE = { allowZero: false, max: 1000000 };
const text = (value) => (value == null ? '' : String(Number(value)));
const dishes = (count) => `${count} recipe${count === 1 ? '' : 's'}`;

function PackagingDialog({ item, symbol, onSave, onClose }) {
  const [name, setName] = useState(item?.name ?? '');
  const [price, setPrice] = useState(text(item?.pack_price ?? item?.cost));
  const [quantity, setQuantity] = useState(text(item?.pack_quantity ?? 1));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState('');
  const errors = {
    name: name.trim() ? null : 'Enter a name',
    price: priceError(price),
    quantity: numberError(quantity, PACK_RULE) ?? (quantity.trim() ? null : 'Enter how many'),
  };
  const valid = !Object.values(errors).some(Boolean);
  const each = valid ? costOfOne(readNumber(price), readNumber(quantity)) : null;

  async function save(event) {
    event.preventDefault();
    setTried(true);
    if (!valid || saving) return;
    setSaving(true);
    setFailed('');
    try {
      await onSave({ name: name.trim().replace(/\s+/g, ' '), cost: each, pack_price: readNumber(price), pack_quantity: readNumber(quantity) });
    } catch (problem) {
      setFailed(problem.message);
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={item ? 'Edit packaging' : 'Add packaging'}
      onClose={onClose}
      busy={saving}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" form="packaging-form" disabled={saving} className={primaryButtonClass}>{saving ? 'Saving…' : item ? 'Save changes' : 'Add packaging'}</button>
        </>
      )}
    >
      <form id="packaging-form" onSubmit={save} noValidate className="space-y-4">
        <Field label="Name" type="text" value={name} onChange={setName} error={tried ? errors.name : null} placeholder="e.g. Cake box" maxLength={PACKAGING_NAME_MAX} />
        <div className="grid grid-cols-2 items-start gap-3">
          <Field label="Price paid" prefix={symbol} value={price} onChange={setPrice} error={tried || price ? errors.price : null} placeholder="24.00" />
          <Field label="How many in the pack" value={quantity} onChange={setQuantity} error={errors.quantity} placeholder="50" />
        </div>
        <p className="text-sm text-text" aria-live="polite">{each == null ? 'We work out what one costs.' : <>One costs <strong>{formatMoney(each, symbol)}</strong>.</>}</p>
        {item?.dishCount ? <p className="rounded-lg bg-primary/5 px-3 py-2 text-xs text-primary-dark">Used in {dishes(item.dishCount)}. {item.dishCount === 1 ? 'It updates' : 'They update'} with the new price.</p> : null}
        {failed ? <p role="alert" className="text-sm font-semibold text-red-600">{failed}</p> : null}
      </form>
    </Dialog>
  );
}

/** Boxes, bags and labels with what one costs. Dishes that use them follow a new price. adding: the header's button opened the form. */
export function PackagingTab({ userId, symbol, adding, onAdding }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const [note, setNote] = useState('');

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [saved, extras] = await Promise.all([loadPackaging(), loadAllExtraCosts()]);
      setItems(saved.map((item) => ({ ...item, dishCount: dishesWith(item, extras) })));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  async function save(values) {
    await savePackaging(userId, editing?.id ?? null, values);
    const changed = editing?.dishCount && Number(editing.cost) !== values.cost;
    setNote(changed ? `${values.name} costs ${formatMoney(values.cost, symbol)} now. ${dishes(editing.dishCount)} ${editing.dishCount === 1 ? 'uses' : 'use'} the new cost.` : '');
    close();
    await refresh();
  }
  function close() {
    setEditing(null);
    onAdding(false);
  }
  async function remove() {
    setBusy(true);
    setRemoveError('');
    try {
      await deletePackaging(removing.id);
      setRemoving(null);
      await refresh();
    } catch (problem) {
      setRemoveError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="packaging">
      {note ? <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{note}</p> : null}
      {failed && !items ? <ErrorState message="Couldn’t load your packaging." onRetry={refresh} /> : !items ? <ListSkeleton rows={3} /> : items.length === 0 ? (
        <EmptyState title="No packaging yet" description="Save a box, bag or label once with its price. Then pick it on any recipe, and a new price reaches all of them." actionLabel="Add packaging" onAction={() => onAdding(true)} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {items.map((item) => (
            <li key={item.id} className="flex items-center">
              <button type="button" onClick={() => setEditing(item)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-alt">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-text">{item.name}</span>
                  <span className="mt-0.5 block text-xs text-text-secondary">
                    {formatMoney(Number(item.cost), symbol)} each{Number(item.pack_quantity) > 1 ? ` · ${formatMoney(Number(item.pack_price), symbol)} for ${text(item.pack_quantity)}` : ''}{item.dishCount ? ` · in ${dishes(item.dishCount)}` : ''}
                  </span>
                </span>
                <span className="hidden text-xs font-semibold text-primary sm:inline">Edit</span>
              </button>
              <button type="button" onClick={() => setRemoving(item)} aria-label={`Delete ${item.name}`} className="min-h-16 min-w-14 border-l border-border px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50">Delete</button>
            </li>
          ))}
        </ul>
      )}
      {editing || adding ? <PackagingDialog item={editing} symbol={symbol} onSave={save} onClose={close} /> : null}
      {removing ? (
        <ConfirmDialog
          title="Delete packaging"
          message={`Delete “${removing.name}”?${removing.dishCount ? ` ${dishes(removing.dishCount)} ${removing.dishCount === 1 ? 'uses' : 'use'} it. The cost there stays as it is.` : ''}`}
          confirmLabel="Delete"
          busy={busy}
          error={removeError}
          onConfirm={remove}
          onClose={() => { setRemoving(null); setRemoveError(''); }}
        />
      ) : null}
    </div>
  );
}
