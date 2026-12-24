'use client';

import { useState } from 'react';
import { importRows } from '@/lib/pending-stock';
import { UPGRADE_HINT, planLimits } from '@/lib/plans';
import { amountValue } from '@/lib/stock';
import { importCount } from '@/lib/stock-store';
import { primaryButtonClass, secondaryButtonClass, unitLabel } from '../ui';

const PROBLEM = {
  incomplete: 'No price or pack size, so it can’t go into your Library',
  twice: 'In the list twice: only the first one is saved',
  unit: 'Counted in a unit that doesn’t fit the pack in your Library',
};

/** The count made on the public page before signing in. Nothing is saved until the person says so. */
export function ImportCount({ work, library, tier, currencyCode, userId, onSaved, onDiscard }) {
  const [rows] = useState(() => importRows(work.rows, library));
  const plan = planLimits(tier);
  const room = Math.max(0, plan.ingredients - library.length);
  const [picked, setPicked] = useState(() => {
    let left = room;
    return new Set(rows.filter((row) => row.status === 'match' || (row.status === 'new' && left-- > 0)).map((row) => row.id));
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const chosen = rows.filter((row) => picked.has(row.id));
  const fresh = chosen.filter((row) => row.status === 'new').length;
  const tooMany = fresh > room;

  async function save() {
    setSaving(true);
    setError('');
    try {
      await importCount(userId, chosen);
      await onSaved(chosen.length);
    } catch {
      setError('Couldn’t save your count. It’s still in this browser: check your connection and try again.');
      setSaving(false);
    }
  }
  const toggle = (id) => setPicked((current) => { const next = new Set(current); if (!next.delete(id)) next.add(id); return next; });

  return (
    <section className="mt-6 rounded-2xl border border-primary/25 bg-surface" data-testid="import-count">
      <div className="p-4">
        <h2 className="text-lg font-bold text-text">Your count is ready to save</h2>
        <p className="mt-1 text-sm text-text-secondary">You made it before signing in. New ingredients go into your Library with their price. Ones you already have keep the price in your Library.</p>
        {work.currency && work.currency !== currencyCode ? <p className="mt-2 text-sm font-semibold text-amber-700">You entered prices in {work.currency}, but your account uses {currencyCode}. Prices aren’t converted.</p> : null}
      </div>
      <ul className="border-t border-border">
        {rows.map((row) => {
          const problem = PROBLEM[row.status];
          return (
            <li key={row.id} className="border-b border-border/70 last:border-0">
              <label className="flex min-h-11 items-start gap-3 px-4 py-2.5 text-sm">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" checked={picked.has(row.id)} disabled={Boolean(problem) || saving} onChange={() => toggle(row.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-text [overflow-wrap:anywhere]">{row.name}</span>
                  <span className={`block text-xs ${problem ? 'font-semibold text-amber-700' : 'text-text-secondary'}`}>{problem ?? (row.status === 'match' ? 'Already in your Library' : 'New in your Library')}</span>
                </span>
                <span className="shrink-0 font-bold text-text">{row.entry.quantity == null ? 'Not counted' : `${amountValue(row.entry.quantity)} ${unitLabel(row.entry.unit)}`}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-border p-4">
        {Number.isFinite(room) && (tooMany || rows.some((row) => row.status === 'new' && !picked.has(row.id))) ? (
          <p className={`mb-3 text-sm ${tooMany ? 'font-semibold text-red-700' : 'text-text-secondary'}`}>The {plan.name} plan includes {plan.ingredients} ingredients, so you can add {room} new {room === 1 ? 'one' : 'ones'}. {UPGRADE_HINT}</p>
        ) : null}
        {error ? <p role="alert" className="mb-3 text-sm font-semibold text-red-700">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButtonClass} disabled={saving || tooMany || chosen.length === 0} onClick={save}>{saving ? 'Saving…' : `Save ${chosen.length} to my inventory`}</button>
          <button type="button" className={secondaryButtonClass} disabled={saving} onClick={onDiscard}>Discard</button>
        </div>
      </div>
    </section>
  );
}
