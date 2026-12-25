import Link from 'next/link';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { StatusPill, unitWord, yieldText } from './ui';

export function DishRow({ dish, symbol }) {
  const { main } = dish.cost;
  const word = unitWord(main.unitName, main.unitLabel);
  // The cost counts packaging, labor and overhead when the dish has them, as on its own page.
  // Without a cost for every ingredient (one was deleted from the Library), the dish would look too cheap
  const { missing } = dish.cost;
  const price = main.price ?? (missing ? null : main.suggestedPrice);
  return (
    <li>
      <Link
        href={`/dashboard/dishes/view?id=${dish.id}`}
        className="grid gap-3 rounded-2xl border border-border bg-surface p-4 transition hover:border-primary/30 hover:shadow-sm sm:grid-cols-[1fr_auto] sm:items-center"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-bold text-text">{dish.name}</p>
            {missing ? <span className="whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">{missing} without a cost</span> : <StatusPill status={main.status} />}
          </div>
          <p className="mt-0.5 text-xs text-text-secondary">
            Makes {yieldText(main.quantity, main.unitName, main.unitLabel)} · {dish.cost.lines.length} ingredient
            {dish.cost.lines.length === 1 ? '' : 's'}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-4 text-left sm:min-w-[22rem] sm:text-right">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Cost / {word}</dt>
            <dd className="mt-0.5 text-sm font-bold text-text">{formatMoney(missing ? null : main.fullCostPerUnit ?? main.costPerUnit, symbol)}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">{main.price != null ? 'Price' : 'Suggested'}</dt>
            <dd className="mt-0.5 text-sm font-bold text-text">{formatMoney(price, symbol)}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Food cost</dt>
            <dd className="mt-0.5 text-sm font-bold text-text">{formatPercent(missing ? null : main.foodCostPercent)}</dd>
          </div>
        </dl>
      </Link>
    </li>
  );
}
