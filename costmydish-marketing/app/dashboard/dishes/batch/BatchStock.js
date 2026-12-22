'use client';

import Link from 'next/link';
import { useState } from 'react';
import { track } from '@/lib/analytics';
import { amountValue, batchStock } from '@/lib/stock';
import { loadStock, saveStock } from '@/lib/stock-store';
import { primaryButtonClass, secondaryButtonClass, unitLabel } from '../../ui';

/** "1.5 kg". Parts of a dozen read better as pieces. */
function amount(quantity, unit) {
  return unit === 'dozen' && quantity % 1 ? `${amountValue(quantity * 12)} pieces` : `${amountValue(quantity)} ${unitLabel(unit)}`;
}
const names = (items) => items.map((item) => item.name).join(', ');
const same = (a, b) => a != null && Math.abs(a - b) < 1e-6;
const stamp = (changes) => JSON.stringify(changes.map(({ id, before, unit }) => [id, before, unit]));

/**
 * After cooking: takes the batch off the stock count. Only when asked, with before and after first, and with Undo.
 * plan: [{ dish, factor }]. planKey changes with the batch. stock: Map of ingredient id → entry. onStock(map) keeps the page's copy fresh.
 */
export function BatchStock({ plan, planKey, stock, waiting, userId, onStock }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // { key, changes, undone: null | names that had changed since }
  const [done, setDone] = useState(null);
  const { changes, skipped } = batchStock(plan, stock);
  const uncounted = skipped.filter((item) => item.reason === 'none');
  const unfit = skipped.filter((item) => item.reason === 'unit');

  async function take() {
    setBusy(true);
    setMessage('');
    try {
      const fresh = await loadStock();
      const now = batchStock(plan, fresh);
      onStock(fresh);
      if (stamp(now.changes) !== stamp(changes)) {
        setMessage('Your stock changed somewhere else in the meantime. The table is up to date now: check it again.');
        return;
      }
      const next = Object.fromEntries(changes.map(({ id, after }) => [id, { ...fresh.get(id), quantity: after }]));
      await saveStock(userId, next);
      onStock(new Map([...fresh, ...Object.entries(next)]));
      setDone({ key: planKey, changes, undone: null });
      setOpen(false);
      track('stock_batch_taken', { item_count: changes.length, skipped_count: skipped.length });
    } catch {
      setMessage('Couldn’t update your stock. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    setBusy(true);
    setMessage('');
    try {
      const fresh = await loadStock();
      // An amount that was counted again since then is newer than this undo
      const back = done.changes.filter(({ id, unit, after }) => fresh.get(id)?.unit === unit && same(fresh.get(id)?.quantity, after));
      const next = Object.fromEntries(back.map(({ id, before }) => [id, { ...fresh.get(id), quantity: before }]));
      await saveStock(userId, next);
      onStock(new Map([...fresh, ...Object.entries(next)]));
      setDone({ ...done, undone: names(done.changes.filter((change) => !back.includes(change))) });
      track('stock_batch_undone', { item_count: back.length });
    } catch {
      setMessage('Couldn’t undo it. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const cell = 'whitespace-nowrap px-2 py-2 text-right';
  const again = done && done.undone == null && done.key === planKey;
  return (
    <section className="rounded-2xl border border-border bg-surface p-4" data-testid="batch-stock">
      <h2 className="font-bold text-text">Made this batch?</h2>
      {done ? (
        <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-x-4 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800">
          <span className="py-1.5">{done.undone == null ? `Taken off your stock: ${names(done.changes)}.` : `Undone. Your stock is back as it was${done.undone ? `, except ${done.undone}: changed since then` : ''}.`}</span>
          {done.undone == null ? <button type="button" onClick={undo} disabled={busy} className="min-h-11 underline">{busy && !open ? 'Undoing…' : 'Undo'}</button> : null}
        </div>
      ) : null}
      {waiting ? (
        <p className="mt-1 text-sm text-text-secondary">Some counts in this browser aren’t saved yet. <Link href="/dashboard/stock" className="font-semibold text-primary underline">Open Stock</Link> to save them first.</p>
      ) : changes.length === 0 ? (
        <p className="mt-1 text-sm text-text-secondary">Once you count these ingredients on the <Link href="/dashboard/stock" className="font-semibold text-primary underline">Stock page</Link>, you can take each batch off the count here.</p>
      ) : !open ? (
        <>
          {done ? null : <p className="mt-1 text-sm text-text-secondary">Take what you used off your stock count. You see the new amounts first.</p>}
          <button type="button" onClick={() => { setMessage(''); setOpen(true); }} disabled={busy} className={`${secondaryButtonClass} mt-3`}>{again ? 'I made it again' : 'I made it: update my stock'}</button>
        </>
      ) : (
        <>
          <table className="mt-3 w-full text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-text-secondary">
              <tr><th className="py-2 pr-2 text-left font-semibold">Ingredient</th><th className={`${cell} font-semibold`}>Now</th><th className={`${cell} font-semibold`}>Used</th><th className={`${cell} pr-0 font-semibold`}>After</th></tr>
            </thead>
            <tbody>
              {changes.map((change) => (
                <tr key={change.id} className="border-b border-border/70 align-top last:border-0">
                  <td className="py-2 pr-2 font-medium text-text [overflow-wrap:anywhere]">
                    {change.name}
                    {change.short ? <span className="block text-xs font-normal text-amber-700">The count was lower than what you used, so it goes to 0.</span> : null}
                    {change.waste ? <span className="block text-xs font-normal text-text-secondary">With the waste set in your Library.</span> : null}
                  </td>
                  <td className={`${cell} text-text-secondary`}>{amount(change.before, change.unit)}</td>
                  <td className={`${cell} text-text-secondary`}>{amount(change.used, change.unit)}</td>
                  <td className={`${cell} pr-0 font-bold text-text`}>{amount(change.after, change.unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {uncounted.length ? <p className="mt-2 text-xs text-text-secondary">Left alone, never counted: {names(uncounted)}.</p> : null}
          {unfit.length ? <p className="mt-2 text-xs text-text-secondary">Left alone, because the recipe’s unit doesn’t fit the pack: {names(unfit)}.</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={take} disabled={busy} className={primaryButtonClass}>{busy ? 'Updating…' : 'Update my stock'}</button>
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className={secondaryButtonClass}>Cancel</button>
          </div>
        </>
      )}
      {message ? <p role="alert" className="mt-2 text-sm font-semibold text-amber-800">{message}</p> : null}
    </section>
  );
}
