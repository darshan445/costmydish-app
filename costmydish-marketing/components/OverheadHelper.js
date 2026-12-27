'use client';

import { useState } from 'react';
import { Field, RemoveButton, Row, addButton, nextId, quietButton } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { formatMoney } from '@/lib/food-cost';
import { MAX_BILLS, emptyOverhead, normalizeOverhead, overheadError, overheadPerBatch } from '@/lib/overhead';

const KEY = 'cmd-overhead';
const keyed = (state) => ({ ...state, bills: state.bills.map((bill) => ({ ...bill, id: nextId('bill') })) });

function readKept() {
  try {
    return normalizeOverhead(JSON.parse(window.localStorage.getItem(KEY)));
  } catch {
    return emptyOverhead();
  }
}
function keep(state) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(normalizeOverhead(state)));
  } catch {
    // Only a convenience: the amount is in the recipe
  }
}

/** Under the overhead field: monthly bills and batches a month give the overhead of one batch. onUse(amount) fills the field. The bills stay in this browser for the next recipe. */
export function OverheadHelper({ currency, onUse }) {
  const [state, setState] = useState(null);
  if (!state) {
    return (
      <button type="button" onClick={() => { track('overhead_helper_opened'); setState(keyed(readKept())); }} className="min-h-11 text-left text-sm font-semibold text-primary underline">
        Not sure? Work it out from your monthly bills
      </button>
    );
  }
  const update = (patch) => setState({ ...state, ...patch });
  const updateBill = (id, patch) => update({ bills: state.bills.map((bill) => (bill.id === id ? { ...bill, ...patch } : bill)) });
  const { monthly, perBatch } = overheadPerBatch(state);
  const use = () => {
    keep(state);
    track('overhead_helper_used', { bills: state.bills.filter((bill) => bill.amount.trim()).length });
    onUse(perBatch.toFixed(2));
    setState(null);
  };
  return (
    <div className="@container rounded-xl border border-border bg-surface-alt/60 p-3" role="group" aria-label="Overhead from your monthly bills" data-testid="overhead-helper">
      <p className="text-sm font-bold text-text">Your monthly bills</p>
      <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">Working from home? Count only the part of a bill that is for your food business, such as 20% of the power.</p>
      <div className="mt-2 space-y-3">
        {state.bills.map((bill, index) => (
          <div key={bill.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
            <Field className="col-span-3" label={`Bill ${index + 1}`} type="text" value={bill.name} onChange={(name) => updateBill(bill.id, { name })} placeholder="e.g. Rent" maxLength={60} />
            <Field label="A month" prefix={currency} value={bill.amount} onChange={(amount) => updateBill(bill.id, { amount })} error={overheadError(bill.amount, 'amount')} placeholder="0.00" maxLength={12} />
            <Field label="For business" suffix="%" value={bill.share} onChange={(share) => updateBill(bill.id, { share })} error={overheadError(bill.share, 'share')} placeholder="100" maxLength={6} />
            <RemoveButton label={`Remove ${bill.name || `bill ${index + 1}`}`} onClick={() => update({ bills: state.bills.filter((item) => item.id !== bill.id) })} />
          </div>
        ))}
      </div>
      {state.bills.length < MAX_BILLS ? <button type="button" className={`mt-3 ${addButton}`} onClick={() => update({ bills: [...state.bills, { id: nextId('bill'), name: '', amount: '', share: '' }] })}>+ Another bill</button> : null}
      <div className="mt-3 grid grid-cols-2 items-end gap-2">
        <Field label="Batches a month" value={state.batches} onChange={(batches) => update({ batches })} error={overheadError(state.batches, 'batches')} placeholder="e.g. 20" maxLength={8} />
        <Field label="Months a year you sell" value={state.months} onChange={(months) => update({ months })} error={overheadError(state.months, 'months')} placeholder="12" maxLength={4} />
      </div>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">Count every batch you make, of all your recipes together.</p>
      <div className="mt-2" aria-live="polite">
        <Row label="Bills a month" value={formatMoney(monthly, currency)} />
        <Row label="Overhead per batch" value={formatMoney(perBatch, currency)} strong />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={!(perBatch > 0)} onClick={use} className="min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50">{perBatch > 0 ? `Use ${formatMoney(perBatch, currency)}` : 'Use it'}</button>
        <button type="button" className={quietButton} onClick={() => { keep(state); setState(null); }}>Close</button>
      </div>
    </div>
  );
}
