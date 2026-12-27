'use client';

import { track } from '@/lib/analytics';
import { easyPrices } from '@/lib/easy-prices';
import { formatMoney } from '@/lib/food-cost';

/** "Or an even price: $5.50 · $6.00" under a suggested price. One tap makes it hers. price: what she charges now, or null. */
export function EasyPrices({ suggested, price = null, currency, onPick, disabled = false }) {
  const prices = easyPrices(suggested);
  if (!prices.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5" role="group" aria-label="Even prices" data-testid="easy-prices">
      <span className="text-xs text-text-secondary">Charge an even price:</span>
      {prices.map((easy) => {
        const chosen = price != null && Math.abs(price - easy) < 0.005;
        return (
          <button
            key={easy}
            type="button"
            disabled={disabled}
            aria-pressed={chosen}
            onClick={() => { track('easy_price_picked', { step: Number((easy - suggested).toFixed(2)) }); onPick(easy); }}
            className={`min-h-9 rounded-full border px-3 text-sm font-bold transition disabled:opacity-50 ${chosen ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-primary hover:border-primary/50'}`}
          >
            {formatMoney(easy, currency)}
          </button>
        );
      })}
    </div>
  );
}
