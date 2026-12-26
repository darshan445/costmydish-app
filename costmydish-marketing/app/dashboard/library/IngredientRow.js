'use client';

import { usedText } from '@/lib/dish-rows';
import { formatMoney } from '@/lib/food-cost';
import { unitRate } from '@/lib/ingredient-list';
import { dayText } from '@/lib/stock';
import { unitLabel } from '../ui';

// Pack price, price of one pound, last change, recipes: the header uses the same columns. A phone gets two lines instead
const columns = 'md:grid-cols-[minmax(0,1fr)_9rem_7.5rem_9.5rem_5.5rem]';

export function IngredientHeader() {
  return (
    <div aria-hidden="true" className="hidden border-b border-border bg-surface-alt pr-14 text-xs font-semibold text-text-secondary md:block">
      <div className={`grid gap-x-3 px-4 py-2 ${columns}`}><span>Ingredient</span><span className="text-right">You pay</span><span className="text-right">Unit price</span><span className="pl-3">Last price change</span><span>Used in</span></div>
    </div>
  );
}

/** "+12% · Dec 23". How much it changed comes with a paid plan, like the price history. */
function LastChange({ item, change, paid }) {
  if (item.made) return <span className="font-semibold text-primary">Your recipe</span>;
  if (!change) return item.created_at ? <>Added {dayText(item.created_at)}</> : null;
  const percent = change.percent == null ? 0 : Math.round(change.percent);
  return (
    <>
      {paid && percent ? <span className={`font-bold ${percent > 0 ? 'text-red-700' : 'text-emerald-700'}`}>{percent > 0 ? '+' : '−'}{Math.abs(percent)}%</span> : 'Changed'}
      {paid && percent ? ' · ' : ' '}{dayText(change.changedAt)}
    </>
  );
}

/** One saved ingredient. change: its last price change, see lastChanges. */
export function IngredientRow({ item, change, paid, symbol, unitSystem, onEdit, onDelete }) {
  const rate = unitRate(item, unitSystem);
  const per = rate ? `${rate.price < 0.005 ? `<${formatMoney(0.01, symbol)}` : formatMoney(rate.price, symbol)} ${rate.per === 'each' ? 'each' : `per ${unitLabel(rate.per)}`}` : 'No price';
  const waste = Number(item.waste_percent) > 0 ? `${Number(item.waste_percent)}% waste` : '';
  const pack = `${formatMoney(Number(item.purchase_price), symbol)} for ${usedText(item.purchase_quantity, item.purchase_unit)}`;
  const recipes = item.dishCount > 0 ? `${item.dishCount} recipe${item.dishCount === 1 ? '' : 's'}` : '';
  return (
    <li className="flex items-center" data-testid="ingredient-row">
      <button type="button" onClick={onEdit} title="Edit" className={`grid min-h-14 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 text-left text-sm transition hover:bg-surface-alt ${columns}`}>
        <span className="min-w-0"><span className="block truncate font-semibold text-text">{item.name}</span>{waste ? <span className="hidden text-xs text-amber-700 md:block">{waste}</span> : null}</span>
        <span className="hidden text-right text-text-secondary md:block">{pack}</span>
        <span className="text-right font-bold text-text">{per}</span>
        <span className="hidden text-xs text-text-secondary md:block md:pl-3" data-testid="last-change"><LastChange item={item} change={change} paid={paid} /></span>
        <span className="hidden text-xs text-text-secondary md:block">{recipes || '—'}</span>
        <span className="col-span-2 min-w-0 text-xs text-text-secondary md:hidden">{pack}{waste ? <span className="text-amber-700"> · {waste}</span> : null} · <LastChange item={item} change={change} paid={paid} />{recipes ? ` · in ${recipes}` : ''}</span>
      </button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${item.name}`} className="flex min-h-14 min-w-14 items-center justify-center text-red-600 transition hover:bg-red-50">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        </svg>
      </button>
    </li>
  );
}
