'use client';

import { useState } from 'react';
import { formatMoney } from '@/lib/food-cost';
import { amountValue, dayText, withChanges } from '@/lib/stock';
import { loadCountItems } from '@/lib/stock-store';
import { LockIcon, secondaryButtonClass, unitLabel } from '../ui';

function Change({ change, symbol }) {
  if (change == null) return <span className="text-xs text-text-secondary">First count</span>;
  if (Math.abs(change) < 0.005) return <span className="text-xs text-text-secondary">No change</span>;
  return <span className="text-xs text-text-secondary">{change > 0 ? '+' : ''}{formatMoney(change, symbol)} since the last one</span>;
}

function Count({ count, symbol }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  async function load() {
    setFailed(false);
    try {
      setItems(await loadCountItems(count.id));
    } catch {
      setFailed(true);
    }
  }
  const day = dayText(count.counted_on);
  return (
    <details className="border-b border-border/70 last:border-0" onToggle={(event) => { if (event.currentTarget.open && !items) load(); }} data-testid="past-count">
      <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm">
        <span><span className="block font-semibold text-text">{day[0].toUpperCase() + day.slice(1)}</span><Change change={count.change} symbol={symbol} /></span>
        <span className="font-bold text-text">{formatMoney(count.total_value, symbol)}</span>
      </summary>
      <div className="px-4 pb-3 text-sm">
        {failed ? <p className="text-red-700">Couldn’t load this count. <button type="button" onClick={load} className="min-h-11 font-semibold underline">Try again</button></p> : !items ? <p className="text-text-secondary">Loading…</p> : (
          <ul>
            {items.map((item) => (
              <li key={item.name} className="flex justify-between gap-3 py-1">
                <span className="min-w-0 text-text [overflow-wrap:anywhere]">{item.name}</span>
                <span className="shrink-0 text-right text-text-secondary">{amountValue(Number(item.quantity))} {unitLabel(item.unit)} · {item.value == null ? 'no price' : formatMoney(Number(item.value), symbol)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

/** counts: null while loading, 'failed', or the saved counts. */
export function PastCounts({ counts, paid, symbol, onRetry, onUpgrade }) {
  const list = Array.isArray(counts) ? withChanges(counts) : [];
  return (
    <section className="rounded-2xl border border-border bg-surface" data-testid="past-counts">
      <h2 className="px-4 pt-4 text-lg font-bold text-text">Past counts</h2>
      {counts === 'failed' ? (
        <p className="p-4 text-sm text-red-700">Couldn’t load your past counts. <button type="button" onClick={onRetry} className="min-h-11 font-semibold underline">Try again</button></p>
      ) : !counts ? <p className="p-4 text-sm text-text-secondary">Loading…</p> : list.length === 0 ? (
        <p className="p-4 text-sm text-text-secondary">None yet. Tap “Finish count” when you’re done, and the value of that day is saved here.{paid ? '' : ' Seeing past counts needs the Business plan.'}</p>
      ) : paid ? <div className="mt-2">{list.map((count) => <Count key={count.id} count={count} symbol={symbol} />)}</div> : (
        <div className="p-4 pt-1">
          <p className="text-sm text-text-secondary">{list.length === 1 ? '1 count is' : `${list.length} counts are`} saved. Past counts are visible on Business, including the ones you save now.</p>
          <button type="button" onClick={onUpgrade} className={`${secondaryButtonClass} mt-3`}><LockIcon />See past counts · Upgrade</button>
        </div>
      )}
    </section>
  );
}
