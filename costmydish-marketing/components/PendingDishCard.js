'use client';

import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { getCurrency, isCurrencyCode } from '@/lib/currency';
import { readDishDraft } from '@/lib/dish-draft';
import { formatMoney } from '@/lib/food-cost';
import { pendingDishSummary } from '@/lib/pending-dish';
import { readCount } from '@/lib/pending-stock';

/** "Brownies (6 ingredients, $0.42 per piece)" */
export function pendingDishLabel(summary, currencyCode) {
  const name = summary.name || 'dish';
  const parts = [`${summary.ingredientCount} ${summary.ingredientCount === 1 ? 'ingredient' : 'ingredients'}`];
  if (summary.costPerUnit != null) {
    const symbol = getCurrency(isCurrencyCode(currencyCode) ? currencyCode : undefined).symbol;
    parts.push(`${formatMoney(summary.costPerUnit, symbol)} per ${summary.unitWord}`);
  }
  return `${name} (${parts.join(', ')})`;
}

/**
 * On /signup and /login: the dish waiting from a public calculator, so the visitor sees it isn't lost.
 * Renders nothing when there is none. page: 'signup' | 'login', sent with the event.
 */
export function PendingDishCard({ page }) {
  const [pending, setPending] = useState(null);
  const [counted, setCounted] = useState(0);
  const tracked = useRef(false);

  useEffect(() => {
    // Coming from the public stock count: that is what is waiting, not an older dish
    if (new URLSearchParams(window.location.search).get('next') === '/dashboard/stock') {
      const count = readCount();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads this browser's storage once, after hydration
      if (count?.wanted) setCounted(count.rows.filter((row) => row.name.trim()).length);
      return;
    }
    const draft = readDishDraft();
    if (!draft) return;
    const summary = pendingDishSummary(draft.dish);
    setPending({ draft, summary });
    if (!tracked.current) {
      tracked.current = true;
      track('pending_dish_shown_on_signup', {
        page,
        source: draft.source,
        from_page: draft.fromPath,
        ingredient_count: summary.ingredientCount,
      });
    }
  }, [page]);

  if (counted) {
    return (
      <div className="mb-5 rounded-xl border border-primary/25 bg-primary/5 p-4" role="status" data-testid="pending-count-card">
        <p className="text-sm font-bold leading-snug text-primary-dark">Your inventory count of {counted === 1 ? '1 item' : `${counted} items`} will be waiting in your account.</p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">Nothing to type again: check the list and tap Save.</p>
      </div>
    );
  }
  if (!pending) return null;
  const { draft, summary } = pending;
  const label = pendingDishLabel(summary, draft.currencyCode);
  const example = draft.source === 'example';

  return (
    <div className="mb-5 flex gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4" role="status" data-testid="pending-dish-card">
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
        ✓
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug text-primary-dark">
          {example ? `The ${label} recipe will open in your account.` : `Your ${label} will be saved to your account.`}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          {example
            ? 'Swap in your own prices and amounts, then tap Save recipe.'
            : 'Nothing to type again: check the numbers and tap Save recipe.'}
        </p>
      </div>
    </div>
  );
}
