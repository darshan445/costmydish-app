'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { planParam } from '@/lib/batch-plan';
import { DAYS_AHEAD, dueText, orderItems, orderTotal, ordersDue, ordersPlan } from '@/lib/orders';
import { statusText, statusTone } from '@/lib/quote-status';
import { loadOrders } from '@/lib/quote-store';
import { amountValue, localDate, sortRows, stockRow } from '@/lib/stock';
import { loadStock, loadStockItems } from '@/lib/stock-store';
import { unitLabel } from './ui';

const SHOWN = 5;
const card = 'flex min-w-0 flex-col rounded-2xl border border-border bg-surface';
const more = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary underline';

/** null while loading, 'failed', or what load gives. Home works without either of them. */
function useLoaded(load) {
  const [value, setValue] = useState(null);
  useEffect(() => {
    let current = true;
    load().then((loaded) => { if (current) setValue(loaded); }, () => { if (current) setValue('failed'); });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when Home opens
  }, []);
  return value;
}
const loadShelf = async () => { const [items, stock] = await Promise.all([loadStockItems(), loadStock()]); return items.map((item) => stockRow(item, stock.get(item.id))); };

function Panel({ title, note, loaded, children, testId }) {
  return (
    <section className={card} data-testid={testId}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 pt-4"><h2 className="font-extrabold text-text">{title}</h2>{note ? <p className="text-xs text-text-secondary">{note}</p> : null}</div>
      {loaded === null ? <div className="m-4 h-16 animate-pulse rounded-xl bg-surface-alt" aria-label="Loading" /> : loaded === 'failed' ? <p className="px-4 pb-4 pt-1 text-sm text-text-secondary">Couldn’t load this. Reload the page to try again.</p> : children}
    </section>
  );
}

function OrdersDue({ loaded, dishes }) {
  const today = localDate();
  const { due, next } = Array.isArray(loaded) ? ordersDue(loaded, today) : { due: [], next: null };
  const plan = ordersPlan(due, new Set(dishes.map((dish) => dish.id)));
  return (
    <Panel title="Orders due this week" note={due.length ? `${due.length} in the next ${DAYS_AHEAD} days` : null} loaded={loaded} testId="orders-due">
      {due.length ? (
        <ul className="mt-2 border-t border-border/70">
          {due.slice(0, SHOWN).map((order) => (
            <li key={order.id} className="border-b border-border/70 last:border-0">
              <Link href={`/dashboard/quotes/edit?id=${order.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-4 py-2.5 text-sm transition hover:bg-primary/5">
                <span className="min-w-0 truncate"><strong className={order.neededOn === today ? 'text-red-700' : 'text-text'}>{dueText(order.neededOn, today)}</strong> · <span className="font-semibold text-text">{order.customer || 'No name yet'}</span></span>
                <span className="text-right font-bold text-text">{orderTotal(order)}</span>
                <span className="min-w-0 truncate text-xs text-text-secondary">{orderItems(order.doc) || 'Nothing on it yet'}</span>
                <span className={`justify-self-end rounded-full border px-2 text-[11px] font-bold leading-5 ${statusTone(order.kind, order.status)}`}>{statusText(order.kind, order.status)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pt-1 text-sm text-text-secondary">
          {next ? <>Nothing in the next {DAYS_AHEAD} days. Next: <Link href={`/dashboard/quotes/edit?id=${next.id}`} className="font-semibold text-primary underline">{next.customer || 'an order'} on {dueText(next.neededOn, today)}</Link>.</> : 'A quote or invoice with a date it is needed on shows here in the week before.'}
        </p>
      )}
      <div className="mt-auto flex flex-wrap gap-x-5 px-4 pb-2 pt-1">
        {plan.length ? <Link href={`/dashboard/dishes/batch?dishes=${planParam(plan)}`} onClick={() => track('home_orders_shopping_opened', { order_count: due.length, dish_count: plan.length })} className={more}>What to make and buy</Link> : null}
        <Link href="/dashboard/quotes" className={more}>{due.length > SHOWN ? `See all ${due.length}` : due.length || next ? 'All quotes & invoices' : 'Make a quote'}</Link>
      </div>
    </Panel>
  );
}

function RunningLow({ loaded }) {
  const rows = Array.isArray(loaded) ? loaded : [];
  const low = sortRows(rows.filter((row) => row.low));
  const counted = rows.some((row) => row.quantity != null);
  return (
    <Panel title="Running low" note={low.length ? `${low.length} to buy` : null} loaded={loaded} testId="running-low">
      {low.length ? (
        <ul className="mt-2 border-t border-border/70">
          {low.slice(0, SHOWN).map((row) => (
            <li key={row.id} className="flex justify-between gap-3 border-b border-border/70 px-4 py-2 text-sm last:border-0">
              <span className="min-w-0 truncate font-semibold text-text">{row.name}</span>
              <span className={`shrink-0 text-xs font-semibold leading-5 ${row.out ? 'text-red-700' : 'text-amber-800'}`}>{row.out ? 'Out' : `${amountValue(row.quantity)} ${unitLabel(row.unit)} left`}</span>
            </li>
          ))}
        </ul>
      ) : <p className="px-4 pt-1 text-sm text-text-secondary">{counted ? 'Nothing is low.' : 'Count what is in your kitchen once, and what runs low shows here.'}</p>}
      <div className="mt-auto px-4 pb-2 pt-1"><Link href={low.length ? '/dashboard/stock#low-stock' : '/dashboard/stock'} className={more}>{low.length > SHOWN ? `See all ${low.length}` : low.length ? 'See what to buy' : 'Open inventory'}</Link></div>
    </Panel>
  );
}

/** What has to be ready soon, and what is running out: the first things on Home. dishes: from loadDishes. */
export function ThisWeek({ dishes }) {
  const orders = useLoaded(() => loadOrders(localDate()));
  const shelf = useLoaded(loadShelf);
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <OrdersDue loaded={orders} dishes={dishes} />
      <RunningLow loaded={shelf} />
    </div>
  );
}
