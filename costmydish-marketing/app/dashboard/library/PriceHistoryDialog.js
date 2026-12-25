'use client';

import { useCallback, useEffect, useState } from 'react';
import { loadPriceHistory } from '@/lib/dashboard-data';
import { priceChanges } from '@/lib/export-dish';
import { formatMoney } from '@/lib/food-cost';
import { unitPriceText } from '@/lib/unit-price';
import { Dialog, secondaryButtonClass, unitLabel } from '../ui';

function quantityText(value) {
  const n = Number(value);
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));
}

const packText = (price, pack, symbol) => `${formatMoney(price, symbol)}${pack ? ` for ${quantityText(pack.quantity)} ${unitLabel(pack.unit)}` : ''}`;

const WHY = {
  unknown: 'The pack size wasn’t recorded back then, so we can’t say if it went up or down.',
  units: 'Bought in another kind of unit, so the prices can’t be compared.',
};

function dateText(value) {
  if (!value) return '';
  const date = new Date(value);
  return `${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

const DIRECTION = {
  up: { text: 'text-red-600', badge: 'bg-red-50 text-red-700', dot: 'bg-red-500', arrow: '↑' },
  down: { text: 'text-emerald-700', badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', arrow: '↓' },
  same: { text: 'text-text', badge: 'bg-surface-alt text-text-secondary', dot: 'bg-border', arrow: '→' },
};

/** Buy price changes of one Library item, newest first — the app's Price history screen. Paid plans only. */
export function PriceHistoryDialog({ ingredient, symbol, onClose }) {
  const [changes, setChanges] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      setChanges(priceChanges(await loadPriceHistory(ingredient.id)));
    } catch {
      setFailed(true);
    }
  }, [ingredient.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data when the dialog opens
    refresh();
  }, [refresh]);

  return (
    <Dialog
      title={`Price history · ${ingredient.name}`}
      onClose={onClose}
      footer={<button type="button" onClick={onClose} className={secondaryButtonClass}>Close</button>}
    >
      <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-alt px-3 py-2.5 text-sm">
        <span className="text-text-secondary">Current price</span>
        <span className="font-bold text-text">
          {formatMoney(Number(ingredient.purchase_price), symbol)} / {quantityText(ingredient.purchase_quantity)} {unitLabel(ingredient.purchase_unit)}
        </span>
      </div>

      <div className="mt-4">
        {failed ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
            Couldn’t load the price history. <button type="button" onClick={refresh} className="font-semibold underline">Try again</button>
          </p>
        ) : changes === null ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading">
            {[0, 1, 2].map((n) => <div key={n} className="h-14 animate-pulse rounded-xl bg-surface-alt" />)}
          </div>
        ) : changes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <p className="font-bold text-text">No price changes yet</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-text-secondary">
              Every time you change this ingredient’s buy price, here or in the app, the change is recorded here. Prices are compared for the same amount, whatever the pack size.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-2 text-xs font-semibold text-text-secondary">
              {changes.length} price change{changes.length === 1 ? '' : 's'} recorded
            </p>
            <ol className="space-y-2">
              {changes.map((change) => {
                const style = DIRECTION[change.direction];
                return (
                  <li key={change.id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="text-text-secondary">{change.per ? unitPriceText(change.per.old, symbol) : packText(change.oldPrice, change.oldPack, symbol)}</span>
                        <span className="mx-1.5 text-text-secondary" aria-hidden>→</span>
                        <span className="sr-only">to</span>
                        <span className={`font-bold ${style.text}`}>{change.per ? `${unitPriceText(change.per.new, symbol)} per ${change.per.label}` : packText(change.newPrice, change.newPack, symbol)}</span>
                      </p>
                      {change.per ? <p className="mt-0.5 text-xs text-text-secondary">{packText(change.oldPrice, change.oldPack, symbol)}, then {packText(change.newPrice, change.newPack, symbol)}</p> : null}
                      {change.why ? <p className="mt-0.5 text-xs text-text-secondary">{WHY[change.why]}</p> : null}
                      <p className="mt-0.5 text-xs text-text-secondary">{dateText(change.changedAt)}</p>
                    </div>
                    {change.percent != null ? (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${style.badge}`}>
                        {change.percent === 0 ? 'Same' : `${style.arrow} ${Math.abs(change.percent).toFixed(1)}%`}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </Dialog>
  );
}
