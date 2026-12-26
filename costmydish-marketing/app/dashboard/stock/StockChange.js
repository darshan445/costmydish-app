'use client';

import Link from 'next/link';
import { useState } from 'react';
import { track } from '@/lib/analytics';
import { amountValue } from '@/lib/stock';
import { loadStock, saveStock } from '@/lib/stock-store';
import { primaryButtonClass, secondaryButtonClass, unitLabel } from '../ui';

/** "1.5 kg". Parts of a dozen read better as pieces. */
function amount(quantity, unit) {
  return unit === 'dozen' && quantity % 1 ? `${amountValue(quantity * 12)} pieces` : `${amountValue(quantity)} ${unitLabel(unit)}`;
}
const names = (items) => items.map((item) => item.name).join(', ');
const same = (a, b) => a != null && Math.abs(a - b) < 1e-6;
const stamp = (changes) => JSON.stringify(changes.map(({ id, before, unit }) => [id, before, unit]));

/**
 * Changes the stock count for a batch or a receipt. Only when asked, with before and after first, and with Undo.
 * compute(stock) → { changes: [{ id, name, unit, before, used, after, short?, waste?, first? }], skipped: [{ name, reason }] }; changeKey changes with it.
 * stock: Map of ingredient id → entry. waiting: this browser has counts that aren't saved yet. onStock(map) keeps the page's copy fresh.
 * first: never counted, so before is null and the person can leave it out.
 * text: { title, intro, nothing, open, again, column, done, unfit, first }. events: [taken, undone].
 */
export function StockChange({ compute, changeKey, stock, waiting, userId, onStock, onTaken, onUndone, text, events, testId }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // { key, changes, undone: null | names that had changed since }
  const [done, setDone] = useState(null);
  // Ids of the never counted ones she doesn't want in her inventory
  const [left, setLeft] = useState([]);
  const { changes, skipped } = compute(stock);
  const wanted = changes.filter((change) => !change.first || !left.includes(change.id));
  const uncounted = skipped.filter((item) => item.reason === 'none');
  const unfit = skipped.filter((item) => item.reason === 'unit');

  async function take() {
    setBusy(true);
    setMessage('');
    try {
      const fresh = await loadStock();
      const now = compute(fresh);
      onStock(fresh);
      if (stamp(now.changes) !== stamp(changes)) {
        setMessage('Your inventory changed somewhere else in the meantime. The table is up to date now: check it again.');
        return;
      }
      const next = Object.fromEntries(wanted.map(({ id, unit, after }) => [id, { low_level: null, counted_at: null, unit, ...fresh.get(id), quantity: after }]));
      await saveStock(userId, next);
      onStock(new Map([...fresh, ...Object.entries(next)]));
      setDone({ key: changeKey, changes: wanted, undone: null });
      setOpen(false);
      onTaken?.(wanted, changes.filter((change) => !wanted.includes(change)));
      track(events[0], { item_count: wanted.length, first_count: wanted.filter((change) => change.first).length, skipped_count: skipped.length });
    } catch {
      setMessage('Couldn’t update your inventory. Check your connection and try again.');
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
      onUndone?.(back);
      track(events[1], { item_count: back.length });
    } catch {
      setMessage('Couldn’t undo it. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const cell = 'whitespace-nowrap py-2 pl-2 text-right sm:pl-4';
  const again = done && done.undone == null && done.key === changeKey;
  return (
    <section className="rounded-2xl border border-border bg-surface p-4" data-testid={testId}>
      <h2 className="font-bold text-text">{text.title}</h2>
      {done ? (
        <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-x-4 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800">
          <span className="py-1.5">{done.undone == null ? `${text.done}: ${names(done.changes)}.` : `Undone. Your inventory is back as it was${done.undone ? `, except ${done.undone}: changed since then` : ''}.`}</span>
          {done.undone == null ? <button type="button" onClick={undo} disabled={busy} className="min-h-11 underline">{busy && !open ? 'Undoing…' : 'Undo'}</button> : null}
        </div>
      ) : null}
      {waiting ? (
        <p className="mt-1 text-sm text-text-secondary">Some counts in this browser aren’t saved yet. <Link href="/dashboard/stock" className="font-semibold text-primary underline">Open Inventory</Link> to save them first.</p>
      ) : changes.length === 0 ? (
        done ? null : <p className="mt-1 text-sm text-text-secondary">{text.nothing}</p>
      ) : !open ? (
        <>
          {done ? null : <p className="mt-1 text-sm text-text-secondary">{text.intro}</p>}
          <button type="button" onClick={() => { setMessage(''); setOpen(true); }} disabled={busy} className={`${secondaryButtonClass} mt-3`}>{again ? text.again : text.open}</button>
        </>
      ) : (
        <>
          <table className="mt-3 w-full text-sm">
            <thead className="border-b border-border text-xs text-text-secondary sm:uppercase sm:tracking-wide">
              <tr><th className="py-2 pr-2 text-left font-semibold">Ingredient</th><th className={`${cell} font-semibold`}>Now</th><th className={`${cell} font-semibold`}>{text.column}</th><th className={`${cell} font-semibold`}>After</th></tr>
            </thead>
            <tbody>
              {changes.map((change) => (
                <tr key={change.id} className="border-b border-border/70 align-top last:border-0">
                  <td className="py-2 pr-2 font-medium text-text [overflow-wrap:anywhere]">
                    {change.first ? (
                      <label className="flex min-h-9 cursor-pointer items-start gap-2">
                        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" checked={!left.includes(change.id)} onChange={() => setLeft(left.includes(change.id) ? left.filter((id) => id !== change.id) : [...left, change.id])} />
                        <span>{change.name}</span>
                      </label>
                    ) : change.name}
                    {change.short ? <span className="block text-xs font-normal text-amber-700">The count was lower than what you used, so it goes to 0.</span> : null}
                    {change.waste ? <span className="block text-xs font-normal text-text-secondary">With the waste saved for it.</span> : null}
                  </td>
                  <td className={`${cell} text-text-secondary`}>{change.first ? '—' : amount(change.before, change.unit)}</td>
                  <td className={`${cell} text-text-secondary`}>{amount(change.used, change.unit)}</td>
                  <td className={`${cell} font-bold text-text`}>{change.first && left.includes(change.id) ? '—' : amount(change.after, change.unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {text.first && changes.some((change) => change.first) ? <p className="mt-2 text-xs text-text-secondary">— {text.first}</p> : null}
          {uncounted.length ? <p className="mt-2 text-xs text-text-secondary">Left alone, never counted: {names(uncounted)}.</p> : null}
          {unfit.length ? <p className="mt-2 text-xs text-text-secondary">{text.unfit}: {names(unfit)}.</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={take} disabled={busy || !wanted.length} className={primaryButtonClass}>{busy ? 'Updating…' : 'Update my inventory'}</button>
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className={secondaryButtonClass}>Cancel</button>
          </div>
        </>
      )}
      {message ? <p role="alert" className="mt-2 text-sm font-semibold text-amber-800">{message}</p> : null}
    </section>
  );
}
