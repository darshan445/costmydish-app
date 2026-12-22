'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CopyButton, Field, PrintButton, SelectField } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { batchAmounts, batchFactor, batchHtml, batchText, planParam, readPlanParam, shoppingList, shoppingTotal } from '@/lib/batch-plan';
import { isPaidTier, loadAccountCurrency, loadDishes, loadTier } from '@/lib/dashboard-data';
import { loadAllExtraCosts } from '@/lib/extra-costs';
import { formatMoney } from '@/lib/food-cost';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { numberError, readNumber } from '@/lib/tool-number';
import { readLeftovers } from '@/lib/wizard-draft';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody, UpgradePrompt, secondaryButtonClass, yieldText } from '../../ui';

const RULE = { allowZero: false, max: 100000 };
const short = (value) => String(Number(value.toFixed(3)));
const MULTIPLES = [[0.5, '½×'], [1, '1×'], [2, '2×'], [3, '3×']];

/** entry: { id, makes, times } as typed; editing one of the two numbers fills in the other. */
function entryFor(dish, makes = '') {
  const start = readNumber(makes, RULE) ?? dish.cost.main.quantity;
  return { id: dish.id, makes: short(start), times: short(start / dish.cost.main.quantity) };
}

function DishCard({ dish, entry, symbol, leftover, onChange, onRemove }) {
  const { main } = dish.cost;
  const makes = readNumber(entry.makes, RULE);
  const factor = batchFactor(dish, makes);
  const amounts = factor ? batchAmounts(dish, factor) : null;
  const setMakes = (text) => { const value = readNumber(text, RULE); onChange({ ...entry, makes: text, times: value == null ? '' : short(value / main.quantity) }); };
  const setTimes = (text) => { const value = readNumber(text, RULE); onChange({ ...entry, times: text, makes: value == null ? '' : short(value * main.quantity) }); };
  const timesError = entry.times.trim() ? numberError(entry.times, RULE) : null;
  const cell = 'whitespace-nowrap px-3 py-2.5 text-right sm:px-4';
  return (
    <section className="rounded-2xl border border-border bg-surface" data-testid="batch-dish">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-bold text-text [overflow-wrap:anywhere]">{dish.name}</h2>
            <p className="text-xs text-text-secondary">Your recipe makes {yieldText(main.quantity, main.unitName, main.unitLabel)}</p>
          </div>
          {onRemove ? <button type="button" onClick={onRemove} aria-label={`Remove ${dish.name} from this batch`} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-text-secondary underline">Remove</button> : null}
        </div>
        <div className="mt-3 grid grid-cols-2 items-start gap-3">
          <Field label="How many to make" suffix={yieldText(makes ?? 2, main.unitName, main.unitLabel).replace(/^\S+ /, '')} value={entry.makes} onChange={setMakes} error={timesError ? null : numberError(entry.makes, RULE)} />
          <Field label="Times the recipe" prefix="×" value={entry.times} onChange={setTimes} error={timesError} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Batch size of ${dish.name}`}>
          {MULTIPLES.map(([times, label]) => (
            <button key={times} type="button" aria-pressed={factor === times} onClick={() => setTimes(String(times))} className={`min-h-11 min-w-14 rounded-full border px-4 text-sm font-bold transition ${factor === times ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}>{label}</button>
          ))}
        </div>
        {leftover > 0 ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{leftover === 1 ? '1 ingredient isn’t' : `${leftover} ingredients aren’t`} finished in this dish, so {leftover === 1 ? 'it’s' : 'they’re'} missing here too. <Link href={`/dashboard/dishes/edit?id=${dish.id}`} className="font-semibold underline">Finish the dish</Link></p>
        ) : null}
        {amounts?.removed ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{amounts.removed === 1 ? 'One ingredient was' : `${amounts.removed} ingredients were`} deleted from your Library, so {amounts.removed === 1 ? 'it’s' : 'they’re'} not listed.</p>
        ) : null}
      </div>
      {amounts?.lines.length ? (
        <table className="w-full border-t border-border text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-text-secondary">
            <tr>
              <th className="px-3 py-2.5 text-left font-semibold sm:px-4">Ingredient</th>
              <th className={`${cell} font-semibold`}>Recipe</th>
              <th className={`${cell} font-semibold`}>This batch</th>
            </tr>
          </thead>
          <tbody>
            {amounts.lines.map((line) => (
              <tr key={line.id} className="border-b border-border/70 align-top last:border-0">
                <td className="px-3 py-2.5 font-medium text-text [overflow-wrap:anywhere] sm:px-4">{line.name}{line.note ? <span className="mt-0.5 block text-xs font-normal text-text-secondary">{line.note}</span> : null}</td>
                <td className={`${cell} text-text-secondary`}>{line.recipe}</td>
                <td className={`${cell} font-bold text-text`}>{line.batch}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : amounts ? <p className="border-t border-border p-4 text-sm text-text-secondary">This dish has no ingredients yet.</p> : null}
      {amounts?.lines.length ? (
        <p className="flex justify-between gap-3 border-t border-border px-3 py-3 text-sm font-bold text-text sm:px-4"><span>Ingredients used</span><span>{formatMoney(amounts.cost, symbol)}</span></p>
      ) : null}
    </section>
  );
}

function ShoppingItem({ item, have, onToggle, symbol }) {
  const detail = [item.need && `Need ${item.need}`, item.left && `${item.left} left over`].filter(Boolean).join(' · ');
  return (
    <li className="border-b border-border/70 last:border-0">
      <label className={`flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2.5 text-sm sm:px-4 ${have ? 'opacity-60' : ''}`}>
        <input type="checkbox" checked={have} onChange={onToggle} aria-label={`I have ${item.name}`} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
        <span className="min-w-0 flex-1">
          <span className={`block font-medium text-text [overflow-wrap:anywhere] ${have ? 'line-through' : ''}`}>{item.name}</span>
          {detail ? <span className="block text-xs text-text-secondary">{detail}</span> : null}
          {item.packaging ? <span className="block text-xs text-text-secondary">Packaging</span> : null}
          {item.buy == null ? <span className="block text-xs font-semibold text-amber-700">Check this one: the amount doesn’t fit the pack size in your Library</span> : null}
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-bold text-text">{item.buy ?? '—'}</span>
          <span className="block text-xs text-text-secondary">{item.cost == null ? 'No price' : formatMoney(item.cost, symbol)}</span>
        </span>
      </label>
    </li>
  );
}

export function BatchClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const param = useSearchParams().get('dishes');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [entries, setEntries] = useState([]);
  const [have, setHave] = useState(() => new Set());
  const [adding, setAdding] = useState('');
  const [showUpgrade, setShowUpgrade] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [dishes, currency, tier, extras] = await Promise.all([loadDishes(), loadAccountCurrency(user.id), loadTier(user.id), loadAllExtraCosts().catch(() => null)]);
      const paid = isPaidTier(tier);
      const known = dishes.map((dish) => ({ ...dish, extras: extras?.get(dish.id) ?? null }));
      const wanted = readPlanParam(new URLSearchParams(window.location.search).get('dishes'))
        .map(({ id, makes }) => ({ dish: known.find((item) => item.id === id), makes })).filter(({ dish }) => dish).slice(0, paid ? undefined : 1);
      setData({ dishes: known, symbol: currency.symbol, paid, packagingFailed: !extras, leftovers: Object.fromEntries(known.map((dish) => { const left = readLeftovers(user.id, dish.id); return [dish.id, left.ingredients.length + left.unread.length]; })) });
      setEntries(wanted.map(({ dish, makes }) => entryFor(dish, makes)));
      track('batch_viewed', { dish_count: wanted.length });
    } catch {
      setFailed(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  // The address follows the batch, so a reload or a bookmark keeps it. Nothing is saved to the account.
  function update(next) {
    setEntries(next);
    window.history.replaceState(null, '', `?dishes=${planParam(next)}`);
  }

  const firstId = entries[0]?.id ?? readPlanParam(param)[0]?.id;
  const back = (
    <Link href={firstId ? `/dashboard/dishes/view?id=${firstId}` : '/dashboard/dishes'} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to dish</Link>
  );
  if (failed || !data || entries.length === 0) {
    return (
      <PageBody>
        {back}
        <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Make a batch</h1>
        <div className="mt-6">
          {failed ? <ErrorState message="Couldn’t load your dishes." onRetry={refresh} /> : !data ? <ListSkeleton rows={4} /> : <ErrorState message="This dish doesn’t exist or was deleted." />}
        </div>
      </PageBody>
    );
  }

  const { dishes, symbol, paid } = data;
  const plan = entries.map((entry) => ({ entry, dish: dishes.find((dish) => dish.id === entry.id), makes: readNumber(entry.makes, RULE) }));
  const ready = plan.filter(({ makes }) => makes);
  const items = shoppingList(ready);
  const total = shoppingTotal(items, have);
  const used = ready.reduce((sum, { dish, makes }) => sum + batchAmounts(dish, batchFactor(dish, makes)).cost, 0);
  const unpricedUse = ready.some(({ dish }) => dish.cost.lines.some((line) => line.cost == null));
  const others = dishes.filter((dish) => !entries.some((entry) => entry.id === dish.id));
  const output = () => ({
    symbol,
    items,
    have,
    sections: ready.map(({ dish, makes }) => ({ title: dish.name, yields: yieldText(Number(short(makes)), dish.cost.main.unitName, dish.cost.main.unitLabel), lines: batchAmounts(dish, batchFactor(dish, makes)).lines })),
  });
  const event = (name) => track(name === 'tool_printed' ? 'batch_printed' : 'batch_copied', { dish_count: ready.length, item_count: items.length });

  function addDish(id) {
    const dish = dishes.find((item) => item.id === id);
    if (!dish) return;
    setAdding('');
    update([...entries, entryFor(dish)]);
    track('batch_dish_added', { dish_count: entries.length + 1 });
  }
  function openUpgrade() {
    track('paywall_triggered', { reason: 'shoppingList', source: 'batch' });
    setShowUpgrade(true);
  }

  return (
    <PageBody>
      {back}
      <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Make a batch</h1>
      <p className="mt-1 text-sm text-text-secondary">See how much of everything you need and what to buy. Your saved {entries.length === 1 ? 'dish stays' : 'dishes stay'} as {entries.length === 1 ? 'it is' : 'they are'}.</p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          {plan.map(({ entry, dish }) => (
            <DishCard
              key={entry.id}
              dish={dish}
              entry={entry}
              symbol={symbol}
              leftover={data.leftovers[dish.id]}
              onChange={(next) => update(entries.map((item) => (item.id === next.id ? next : item)))}
              onRemove={entries.length > 1 ? () => update(entries.filter((item) => item.id !== entry.id)) : null}
            />
          ))}
          {others.length === 0 ? null : paid ? (
            <SelectField label="Add another dish to this list" value={adding} onChange={addDish} options={[['', 'Choose a dish'], ...others.map((dish) => [dish.id, dish.name])]} />
          ) : showUpgrade ? (
            <UpgradePrompt
              title="Shop for several dishes at once"
              message={PAID_FEATURE_COPY.shoppingList}
              upgradeHref={upgradePathFor('shoppingList')}
              billingEnabled={WEB_BILLING_ENABLED}
              appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
              playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
              onDismiss={() => setShowUpgrade(false)}
            />
          ) : (
            <button type="button" onClick={openUpgrade} className={`${secondaryButtonClass} w-full`}>+ Add another dish · Upgrade</button>
          )}
        </div>

        <section className="min-w-0 rounded-2xl border border-border bg-surface lg:sticky lg:top-6" data-testid="shopping-list">
          <div className="p-4">
            <h2 className="text-lg font-bold text-text">Shopping list</h2>
            <p className="text-xs text-text-secondary">Whole packs, in the sizes saved in your Library. Tick what you already have.</p>
          </div>
          {ready.length < plan.length ? <p className="border-t border-border px-4 py-3 text-sm text-amber-800">Enter how many to make to see {ready.length ? 'the full list' : 'the list'}.</p> : null}
          {items.length ? (
            <>
              <ul className="border-t border-border">
                {items.map((item) => (
                  <ShoppingItem
                    key={item.key}
                    item={item}
                    symbol={symbol}
                    have={have.has(item.key)}
                    onToggle={() => setHave((current) => { const next = new Set(current); if (!next.delete(item.key)) next.add(item.key); return next; })}
                  />
                ))}
              </ul>
              <div className="border-t border-border p-4" aria-live="polite">
                <p className="flex items-baseline justify-between gap-3"><span className="font-bold text-text">To spend</span><span className="text-xl font-extrabold text-text" data-testid="to-spend">{formatMoney(total.total, symbol)}</span></p>
                <p className="mt-1 flex items-baseline justify-between gap-3 text-sm text-text-secondary"><span>Ingredients used in the batch</span><span data-testid="used-cost">{formatMoney(used, symbol)}</span></p>
                {total.total > used ? <p className="mt-2 text-xs leading-relaxed text-text-secondary">You spend more than you use because shops sell whole packs. The rest is left for next time.</p> : null}
                {total.unpriced ? <p className="mt-2 text-xs font-semibold text-amber-700">{total.unpriced === 1 ? '1 item has' : `${total.unpriced} items have`} no price here, so you will spend more.</p> : null}
                {unpricedUse ? <p className="mt-2 text-xs font-semibold text-amber-700">Some ingredients have no cost yet, so the amount used may be low.</p> : null}
                {data.packagingFailed ? <p className="mt-2 text-xs font-semibold text-amber-700">Couldn’t load your packaging, so it isn’t in this list.</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <PrintButton build={() => batchHtml(output())} title="Batch and shopping list" event={event}>Print list and amounts</PrintButton>
                  <CopyButton text={() => batchText(output())} event={event}>Copy</CopyButton>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </PageBody>
  );
}
