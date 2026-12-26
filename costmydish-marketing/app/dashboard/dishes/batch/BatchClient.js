'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CopyButton, Field, PrintButton, SelectField } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { batchAmounts, batchFactor, batchHtml, batchText, innerBatches, planParam, readPlanParam, shoppingList, shoppingTotal } from '@/lib/batch-plan';
import { isBusinessTier, isPaidTier, loadAccountCurrency, loadDishes, loadTier } from '@/lib/dashboard-data';
import { loadAllExtraCosts } from '@/lib/extra-costs';
import { formatMoney } from '@/lib/food-cost';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { numberError, readNumber } from '@/lib/tool-number';
import { lowParam, readLowParam, stockRow } from '@/lib/stock';
import { flushPending, loadStock, loadStockItems } from '@/lib/stock-store';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody, UpgradePrompt, secondaryButtonClass, yieldText } from '../../ui';
import { BatchStock } from './BatchStock';

const RULE = { allowZero: false, max: 100000 };
const short = (value) => String(Number(value.toFixed(3)));
const MULTIPLES = [[0.5, '½×'], [1, '1×'], [2, '2×'], [3, '3×']];

/** entry: { id, makes } as typed. packs: the boxes a quote asks for, until another amount is chosen here. */
function entryFor(dish, makes = '', packs = null) {
  const start = readNumber(makes, RULE) ?? dish.cost.main.quantity;
  return { id: dish.id, makes: short(start), ...(packs ? { packs } : {}) };
}

/** The stock count, or null when it can't be loaded: the batch and its shopping list work without it. */
async function loadShelf(userId) {
  try {
    const { waiting } = await flushPending(userId);
    const [items, stock] = await Promise.all([loadStockItems(), loadStock()]);
    return { items, stock, waiting: Object.keys(waiting).length > 0 };
  } catch {
    return null;
  }
}

function DishCard({ dish, entry, symbol, onChange, onRemove }) {
  const { main } = dish.cost;
  const makes = readNumber(entry.makes, RULE);
  const factor = batchFactor(dish, makes);
  const amounts = factor ? batchAmounts(dish, factor) : null;
  const setMakes = (text) => onChange({ id: entry.id, makes: text });
  const cell = 'whitespace-nowrap px-3 py-2.5 text-right sm:px-4';
  return (
    <section className="rounded-2xl border border-border bg-surface" data-testid="batch-dish">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-bold text-text [overflow-wrap:anywhere]">{dish.name}</h2>
          </div>
          {onRemove ? <button type="button" onClick={onRemove} aria-label={`Remove ${dish.name} from this batch`} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-text-secondary underline">Remove</button> : null}
        </div>
        <div className="mt-2 flex flex-wrap items-start gap-x-3 gap-y-2">
          <p className="flex min-h-11 items-center text-sm text-text">Makes {yieldText(main.quantity, main.unitName, main.unitLabel)}. You want</p>
          <div className="w-32">
            <Field label={<span className="sr-only">How many to make</span>} suffix={yieldText(makes ?? 2, main.unitName, main.unitLabel).replace(/^\S+ /, '')} value={entry.makes} onChange={setMakes} error={numberError(entry.makes, RULE)} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={`Batch size of ${dish.name}`}>
          {MULTIPLES.map(([times, label]) => (
            <button key={times} type="button" aria-pressed={factor === times} onClick={() => setMakes(short(times * main.quantity))} className={`min-h-11 min-w-14 rounded-full border px-4 text-sm font-bold transition ${factor === times ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}>{label}</button>
          ))}
          {factor && !MULTIPLES.some(([times]) => times === factor) ? <p className="text-xs text-text-secondary">That is {short(factor)} × the recipe.</p> : null}
        </div>
        {amounts?.removed ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{amounts.removed === 1 ? 'One ingredient was' : `${amounts.removed} ingredients were`} deleted from your ingredients, so {amounts.removed === 1 ? 'it’s' : 'they’re'} not listed.</p>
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
      ) : amounts ? <p className="border-t border-border p-4 text-sm text-text-secondary">This recipe has no ingredients yet.</p> : null}
      {amounts?.lines.length ? (
        <p className="flex justify-between gap-3 border-t border-border px-3 py-3 text-sm font-bold text-text sm:px-4"><span>Ingredients used</span><span>{formatMoney(amounts.cost, symbol)}</span></p>
      ) : null}
    </section>
  );
}

/** A recipe that goes into the dishes of this batch, with the amounts to make of it. */
function InnerBatch({ batch }) {
  return (
    <section className="rounded-2xl border border-primary/25 bg-surface" data-testid="inner-batch">
      <div className="p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">Make first</p>
        <h2 className="mt-0.5 font-bold text-text [overflow-wrap:anywhere]">{batch.name}: {batch.makes}</h2>
        <p className="mt-0.5 text-xs text-text-secondary">For {batch.usedFor.join(', ')}. That is {short(batch.times)} × the recipe.</p>
      </div>
      <ul className="border-t border-border text-sm">
        {batch.lines.map((line) => (
          <li key={line.id} className="flex items-start justify-between gap-3 border-b border-border/70 px-3 py-2.5 last:border-0 sm:px-4">
            <span className="min-w-0 font-medium text-text [overflow-wrap:anywhere]">{line.name}{line.note ? <span className="mt-0.5 block text-xs font-normal text-text-secondary">{line.note}</span> : null}</span>
            <span className="shrink-0 font-bold text-text">{line.batch}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShoppingItem({ item, have, onToggle, symbol }) {
  const detail = [item.need && `Need ${item.need}`, item.home && `${item.home} in stock`, item.left && `${item.left} left over`].filter(Boolean).join(' · ');
  return (
    <li className="border-b border-border/70 last:border-0">
      <label className={`flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2.5 text-sm sm:px-4 ${have ? 'opacity-60' : ''}`}>
        <input type="checkbox" checked={have} onChange={onToggle} aria-label={`I have ${item.name}`} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
        <span className="min-w-0 flex-1">
          <span className={`block font-medium text-text [overflow-wrap:anywhere] ${have ? 'line-through' : ''}`}>{item.name}</span>
          {detail ? <span className="block text-xs text-text-secondary">{detail}</span> : null}
          {item.low ? <span className="block text-xs text-text-secondary">Low stock</span> : null}
          {item.packaging ? <span className="block text-xs text-text-secondary">Packaging</span> : null}
          {item.check ? <span className="block text-xs font-semibold text-amber-700">Part of this doesn’t fit its saved pack size, so you may need more</span> : null}
          {item.buy == null ? <span className="block text-xs font-semibold text-amber-700">Check this one: the amount doesn’t fit its saved pack size</span> : null}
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
  const [useStock, setUseStock] = useState(true);
  const [adding, setAdding] = useState('');
  // 'shoppingList' | 'lowStock' when someone taps a feature of a higher plan
  const [lockedFeature, setLockedFeature] = useState(null);
  // [{ id, packs }] low items on the list, packs null meaning "fill up to the low level"
  const [low, setLow] = useState([]);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [dishes, currency, tier, extras, shelf] = await Promise.all([loadDishes(), loadAccountCurrency(user.id), loadTier(user.id), loadAllExtraCosts().catch(() => null), loadShelf(user.id)]);
      const paid = isPaidTier(tier);
      const business = isBusinessTier(tier);
      const known = dishes.map((dish) => ({ ...dish, extras: extras?.get(dish.id) ?? null }));
      const query = new URLSearchParams(window.location.search);
      const wanted = readPlanParam(query.get('dishes'))
        .map(({ id, makes, packs }) => ({ dish: known.find((item) => item.id === id), makes, packs })).filter(({ dish }) => dish).slice(0, paid ? undefined : 1);
      setData({ dishes: known, symbol: currency.symbol, paid, business, shelf, packagingFailed: !extras });
      setLow(business ? readLowParam(query.get('low')) : []);
      setEntries(wanted.map(({ dish, makes, packs }) => entryFor(dish, makes, packs)));
      track('batch_viewed', { dish_count: wanted.length });
    } catch {
      setFailed(true);
    }
  }, [user.id, setData]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  // The address follows the batch, so a reload or a bookmark keeps it. Nothing is saved to the account.
  function update(next, nextLow = low) {
    setEntries(next);
    setLow(nextLow);
    window.history.replaceState(null, '', `?${[next.length ? `dishes=${planParam(next)}` : '', nextLow.length ? `low=${lowParam(nextLow)}` : ''].filter(Boolean).join('&')}`);
  }

  const firstId = entries[0]?.id ?? readPlanParam(param)[0]?.id;
  const shelf = data?.shelf;
  const shelfRows = shelf?.items.map((item) => stockRow(item, shelf.stock.get(item.id))) ?? [];
  const lowRows = shelfRows.filter((row) => row.low);
  const lowItems = low.map(({ id, packs }) => { const row = shelfRows.find((item) => item.id === id); return row && { item: row.item, packs: packs ?? row.short }; }).filter((item) => item?.packs > 0);
  const [backHref, backText] = firstId ? [`/dashboard/dishes/view?id=${firstId}`, 'recipe'] : low.length ? ['/dashboard/stock', 'inventory'] : ['/dashboard/dishes', 'recipes'];
  const back = (
    <Link href={backHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to {backText}</Link>
  );
  if (failed || !data || (entries.length === 0 && lowItems.length === 0)) {
    return (
      <PageBody>
        {back}
        <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Scale & shopping list</h1>
        <div className="mt-6">
          {failed ? <ErrorState message="Couldn’t load your recipes." onRetry={refresh} /> : !data ? <ListSkeleton rows={4} /> : <ErrorState message={low.length ? 'Nothing on this list is low any more, or your inventory couldn’t be loaded.' : 'This recipe doesn’t exist or was deleted.'} onRetry={low.length ? refresh : undefined} />}
        </div>
      </PageBody>
    );
  }

  const { dishes, symbol, paid, business } = data;
  const plan = entries.map((entry) => ({ entry, dish: dishes.find((dish) => dish.id === entry.id), makes: readNumber(entry.makes, RULE), packs: entry.packs }));
  const ready = plan.filter(({ makes }) => makes);
  // Frosting, filling, dough
  const inner = innerBatches(ready.map(({ dish, makes }) => ({ dish, factor: batchFactor(dish, makes) })));
  const everything = shoppingList(ready, lowItems);
  const lessStock = shelf ? shoppingList(ready, lowItems, shelf.stock) : everything;
  const counted = lessStock.some((item) => item.home);
  const items = useStock ? lessStock : everything;
  const toBuy = items.filter((item) => !item.covered);
  const covered = items.filter((item) => item.covered);
  const total = shoppingTotal(items, have);
  const used = ready.reduce((sum, { dish, makes }) => sum + batchAmounts(dish, batchFactor(dish, makes)).cost, 0);
  const unpricedUse = ready.some(({ dish }) => dish.cost.missing);
  const others = dishes.filter((dish) => !entries.some((entry) => entry.id === dish.id));
  const missingLow = lowRows.filter((row) => !low.some(({ id }) => id === row.id));
  const lowCount = `${missingLow.length} low-stock ${missingLow.length === 1 ? 'item' : 'items'}`;
  const output = () => ({
    symbol,
    items,
    have,
    sections: [...inner.map(({ name, makes, usedFor, lines }) => ({ title: `${name} (for ${usedFor.join(', ')})`, yields: makes, lines })), ...ready.map(({ dish, makes }) => ({ title: dish.name, yields: yieldText(Number(short(makes)), dish.cost.main.unitName, dish.cost.main.unitLabel), lines: batchAmounts(dish, batchFactor(dish, makes)).lines }))],
  });
  const event = (name) => track(name === 'tool_printed' ? 'batch_printed' : 'batch_copied', { dish_count: ready.length, item_count: items.length });

  function addDish(id) {
    const dish = dishes.find((item) => item.id === id);
    if (!dish) return;
    setAdding('');
    update([...entries, entryFor(dish)]);
    track('batch_dish_added', { dish_count: entries.length + 1 });
  }
  function openUpgrade(reason) {
    track('paywall_triggered', { reason, source: 'batch' });
    setLockedFeature(reason);
  }
  function addLow() {
    update(entries, [...low, ...missingLow.map((row) => ({ id: row.id, packs: null }))]);
    track('stock_low_list_opened', { item_count: missingLow.length });
  }

  return (
    <PageBody>
      {back}
      <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">{entries.length ? 'Scale & shopping list' : 'Shopping list'}</h1>
      <p className="mt-1 text-sm text-text-secondary">{entries.length ? `See how much of everything you need and what to buy. Your saved ${entries.length === 1 ? 'recipe stays as it is' : 'recipes stay as they are'}.` : 'What is low in your inventory. Add the recipes you plan to make and their ingredients join this list.'}</p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4">
          {plan.map(({ entry, dish }) => (
            <DishCard
              key={entry.id}
              dish={dish}
              entry={entry}
              symbol={symbol}
              onChange={(next) => update(entries.map((item) => (item.id === next.id ? next : item)))}
              onRemove={entries.length > 1 || lowItems.length ? () => update(entries.filter((item) => item.id !== entry.id)) : null}
            />
          ))}
          {inner.map((batch) => <InnerBatch key={batch.id} batch={batch} />)}
          {others.length === 0 ? null : paid ? (
            <SelectField label={entries.length ? 'Add another recipe to this list' : 'Add a recipe to this list'} value={adding} onChange={addDish} options={[['', 'Choose a recipe'], ...others.map((dish) => [dish.id, dish.name])]} />
          ) : lockedFeature ? null : (
            <button type="button" onClick={() => openUpgrade('shoppingList')} className={`${secondaryButtonClass} w-full`}>+ Add another recipe · Upgrade</button>
          )}
          {lockedFeature ? (
            <UpgradePrompt
              title={lockedFeature === 'lowStock' ? 'Shop for everything that is low' : 'Shop for several recipes at once'}
              message={PAID_FEATURE_COPY[lockedFeature]}
              upgradeHref={upgradePathFor(lockedFeature)}
              billingEnabled={WEB_BILLING_ENABLED}
              appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
              playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
              onDismiss={() => setLockedFeature(null)}
            />
          ) : null}
          {missingLow.length && (business || !lockedFeature) ? (
            <button type="button" onClick={business ? addLow : () => openUpgrade('lowStock')} className={`${secondaryButtonClass} w-full`}>+ Add {lowCount} to the list{business ? '' : ' · Upgrade'}</button>
          ) : null}
          {lowItems.length && entries.length ? (
            <button type="button" onClick={() => update(entries, [])} className="min-h-11 text-sm font-semibold text-text-secondary underline">Take low stock off the list</button>
          ) : null}
        </div>

        <section className="min-w-0 rounded-2xl border border-border bg-surface lg:sticky lg:top-6 lg:row-span-2" data-testid="shopping-list">
          <div className="p-4">
            <h2 className="text-lg font-bold text-text">Shopping list</h2>
            <p className="text-xs text-text-secondary">Whole packs, in the sizes you saved. Check off what you already have.{lowItems.length ? ' Low stock is filled up to the level you set.' : ''}</p>
            {counted ? (
              <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-text">
                <input type="checkbox" checked={useStock} onChange={() => setUseStock(!useStock)} className="h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
                Leave out what’s in my inventory
              </label>
            ) : null}
          </div>
          {ready.length < plan.length ? <p className="border-t border-border px-4 py-3 text-sm text-amber-800">Enter how many to make to see {ready.length ? 'the full list' : 'the list'}.</p> : null}
          {items.length ? (
            <>
              {toBuy.length ? null : <p className="border-t border-border px-4 py-3 text-sm font-semibold text-primary-dark">Nothing to buy. Your inventory covers all of it.</p>}
              <ul className="border-t border-border">
                {toBuy.map((item) => (
                  <ShoppingItem
                    key={item.key}
                    item={item}
                    symbol={symbol}
                    have={have.has(item.key)}
                    onToggle={() => setHave((current) => { const next = new Set(current); if (!next.delete(item.key)) next.add(item.key); return next; })}
                  />
                ))}
              </ul>
              {covered.length ? (
                <details className="border-t border-border px-4" data-testid="in-stock">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-text">Enough in stock: {covered.length}</summary>
                  <ul className="space-y-1.5 pb-3 text-sm text-text-secondary">
                    {covered.map((item) => <li key={item.key} className="flex justify-between gap-3"><span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span><span className="shrink-0">{item.need} of {item.home}</span></li>)}
                  </ul>
                </details>
              ) : null}
              <div className="border-t border-border p-4" aria-live="polite">
                <p className="flex items-baseline justify-between gap-3"><span className="font-bold text-text">Estimated total</span><span className="text-xl font-extrabold text-text" data-testid="to-spend">{formatMoney(total.total, symbol)}</span></p>
                {ready.length ? <p className="mt-1 flex items-baseline justify-between gap-3 text-sm text-text-secondary"><span>Ingredients used in the batch</span><span data-testid="used-cost">{formatMoney(used, symbol)}</span></p> : null}
                {ready.length && total.total > used ? <p className="mt-2 text-xs leading-relaxed text-text-secondary">You spend more than you use because shops sell whole packs. The rest is left for next time.</p> : null}
                {total.unpriced ? <p className="mt-2 text-xs font-semibold text-amber-700">{total.unpriced === 1 ? '1 item has' : `${total.unpriced} items have`} no price here, so you will spend more.</p> : null}
                {unpricedUse ? <p className="mt-2 text-xs font-semibold text-amber-700">Some ingredients have no cost yet, so the amount used may be low.</p> : null}
                {data.packagingFailed ? <p className="mt-2 text-xs font-semibold text-amber-700">Couldn’t load your packaging, so it isn’t in this list.</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <PrintButton build={() => batchHtml(output())} title="Batch and shopping list" event={event}>{ready.length ? 'Print list and amounts' : 'Print list'}</PrintButton>
                  <CopyButton text={() => batchText(output())} event={event}>Copy</CopyButton>
                </div>
              </div>
            </>
          ) : null}
        </section>
        {shelf && ready.length && ready.length === plan.length ? (
          <div className="min-w-0 lg:col-start-1">
            <BatchStock
              plan={ready.map(({ dish, makes }) => ({ dish, factor: batchFactor(dish, makes) }))}
              planKey={planParam(entries)}
              stock={shelf.stock}
              waiting={shelf.waiting}
              userId={user.id}
              onStock={(stock) => setData((current) => ({ ...current, shelf: { ...current.shelf, stock } }))}
            />
          </div>
        ) : null}
      </div>
    </PageBody>
  );
}
