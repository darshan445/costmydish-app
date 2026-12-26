'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { isBusinessTier, isPaidTier, loadAccountCurrency, loadTier } from '@/lib/dashboard-data';
import { downloadTextFile } from '@/lib/download';
import { generateStockCsv, stockFilename } from '@/lib/export-dish';
import { formatMoney } from '@/lib/food-cost';
import { dropCount, readCount } from '@/lib/pending-stock';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { lowParam, packsToBuy, snapshot, sortRows, stockRow, stockTotals } from '@/lib/stock';
import { readPending, stillWaiting, writePending } from '@/lib/stock-pending';
import { flushPending, loadCounts, loadStock, loadStockItems, saveCount } from '@/lib/stock-store';
import { useDashboardUser } from '../DashboardGate';
import { Dialog, DownloadIcon, EmptyState, ErrorState, ListSkeleton, LockIcon, PageBody, PageHeader, SearchInput, UpgradePrompt, primaryButtonClass, secondaryButtonClass, unitLabel } from '../ui';
import { ImportCount } from './ImportCount';
import { PastCounts } from './PastCounts';
import { StockHeader, StockRow } from './StockRow';

const SAVE_AFTER_MS = 700;
const RETRY_MS = 15000;
const rowsOf = (items, stock, waiting) => items.map((item) => stockRow(item, waiting[item.id] ?? stock.get(item.id)));
const inFilter = { all: () => true, todo: (row) => !row.current, low: (row) => row.low };

/** Low items with the packs to buy. The person can change each number or leave an item out with 0. */
function LowStock({ rows, paid, onUpgrade }) {
  const [typed, setTyped] = useState({});
  const packs = (row) => typed[row.id] ?? String(packsToBuy(row));
  const wanted = rows.filter((row) => /^\d{1,4}$/.test(packs(row)) && Number(packs(row)) > 0);
  const href = `/dashboard/dishes/batch?low=${lowParam(wanted.map((row) => ({ id: row.id, packs: typed[row.id] == null || Number(typed[row.id]) === packsToBuy(row) ? null : Number(typed[row.id]) })))}`;
  return (
    <section id="low-stock" className="scroll-mt-20 rounded-2xl border border-border bg-surface" data-testid="low-stock">
      <div className="p-4 pb-3">
        <h2 className="text-lg font-bold text-text">To buy</h2>
        <p className="text-xs text-text-secondary">{rows.length ? `Whole packs that bring each one back to the level you set, or one pack when you set none.${paid ? ' Change any number.' : ''}` : 'Nothing to buy. Items that are out, or below the level you set, show here.'}</p>
      </div>
      {rows.length ? (
        <>
          <ul className="border-t border-border">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 border-b border-border/70 px-4 py-2 text-sm last:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-text [overflow-wrap:anywhere]">{row.name}</span>
                  {paid ? <span className="block text-xs text-text-secondary">Pack of {Number(row.item.purchase_quantity)} {unitLabel(row.item.purchase_unit)}</span> : null}
                </span>
                {paid ? <input aria-label={`Packs of ${row.name} to buy`} inputMode="numeric" autoComplete="off" value={packs(row)} maxLength={4} onChange={(event) => setTyped((current) => ({ ...current, [row.id]: event.target.value.replace(/\D/g, '') }))} className="h-11 w-16 shrink-0 rounded-lg border border-border bg-surface px-2 text-center text-base font-bold text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /> : null}
              </li>
            ))}
          </ul>
          <div className="p-4">
            {!paid ? (
              <button type="button" onClick={onUpgrade} className={`${secondaryButtonClass} w-full`}><LockIcon />Make a shopping list · Upgrade</button>
            ) : wanted.length ? (
              <Link href={href} onClick={() => track('stock_low_list_opened', { item_count: wanted.length })} className={`${primaryButtonClass} w-full`}>Make a shopping list</Link>
            ) : <p className="text-sm text-text-secondary">Enter how many packs to buy to make a list.</p>}
          </div>
        </>
      ) : null}
    </section>
  );
}

export function StockClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [stock, setStock] = useState(() => new Map());
  const [waiting, setWaiting] = useState({});
  const [saveFailed, setSaveFailed] = useState(false);
  const [counts, setCounts] = useState(null);
  const [filter, setFilter] = useState('all');
  // The order is fixed until the filter changes, so rows don't jump or vanish while counting
  const [order, setOrder] = useState([]);
  const [search, setSearch] = useState('');
  const [upgrade, setUpgrade] = useState(null);
  const [finishing, setFinishing] = useState(null);
  const [notice, setNotice] = useState('');
  const [finished, setFinished] = useState(false);
  const [brought, setBrought] = useState(null);
  const timer = useRef(null);
  const saving = useRef(null);

  const refreshCounts = useCallback(async () => {
    setCounts(null);
    try {
      setCounts(await loadCounts());
    } catch {
      setCounts('failed');
    }
  }, []);

  /** Saves everything waiting; true when nothing is left. One run at a time. */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    while (saving.current) await saving.current;
    saving.current = flushPending(user.id);
    const result = await saving.current;
    saving.current = null;
    setStock((current) => new Map([...current, ...Object.entries(result.saved)]));
    // Typed during the save: the next run takes it
    const left = readPending(user.id);
    setWaiting(left);
    const allFailed = Object.keys(result.saved).length === 0 && Object.keys(result.waiting).length > 0;
    setSaveFailed(allFailed);
    return Object.keys(left).length === 0;
  }, [user.id]);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [items, saved, currency, tier] = await Promise.all([loadStockItems(), loadStock(), loadAccountCurrency(user.id), loadTier(user.id)]);
      const pending = stillWaiting(readPending(user.id), saved);
      writePending(user.id, pending);
      setStock(saved);
      setWaiting(pending);
      setData({ items, symbol: currency.symbol, currencyCode: currency.code, paid: isBusinessTier(tier), tier });
      setFilter('all');
      setOrder(sortRows(rowsOf(items, saved, pending)).map((row) => row.id));
      const work = readCount();
      setBrought(work?.wanted ? work : null);
      track('stock_viewed', { item_count: items.length, counted_count: saved.size });
      if (Object.keys(pending).length) flush();
    } catch {
      setFailed(true);
    }
  }, [user.id, flush]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
    refreshCounts();
  }, [refresh, refreshCounts]);

  // From Home: "See what to buy". The list is only there once everything is loaded
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && window.location.hash === '#low-stock') document.getElementById('low-stock')?.scrollIntoView();
  }, [ready]);

  useEffect(() => {
    if (!saveFailed) return undefined;
    const retry = setInterval(flush, RETRY_MS);
    window.addEventListener('online', flush);
    return () => { clearInterval(retry); window.removeEventListener('online', flush); };
  }, [saveFailed, flush]);

  // Leaving the page within a second of typing: save now. The browser copy covers the rest
  useEffect(() => () => { if (timer.current) flushPending(user.id); }, [user.id]);

  const change = useCallback((id, entry) => {
    const next = { ...readPending(user.id), [id]: entry };
    writePending(user.id, next);
    setWaiting(next);
    setNotice('');
    setFinished(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_AFTER_MS);
  }, [user.id, flush]);

  if (!data) {
    return (
      <PageBody>
        <PageHeader title="Inventory" subtitle="See what is in your kitchen and what it’s worth" />
        <div className="mt-6">{failed ? <ErrorState message="Couldn’t load your inventory." onRetry={refresh} /> : <ListSkeleton rows={6} />}</div>
      </PageBody>
    );
  }

  const { items, symbol, paid } = data;
  const rows = rowsOf(items, stock, waiting);
  const totals = stockTotals(rows);
  const byId = new Map(items.map((item) => [item.id, item]));
  const query = search.trim().toLowerCase().replace(/\s+/g, ' ');
  const visible = order.map((id) => byId.get(id)).filter((item) => item && (!query || item.name.toLowerCase().includes(query)));
  const waitingCount = Object.keys(waiting).length;

  function pickFilter(next) {
    setFilter(next);
    setOrder(sortRows(rows.filter(inFilter[next])).map((row) => row.id));
  }
  function openUpgrade(reason) {
    track('paywall_triggered', { reason, source: 'stock' });
    setUpgrade(reason);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function download() {
    const canExport = isPaidTier(data.tier);
    track('stock_download_tapped', { can_export: canExport, item_count: rows.length });
    if (!canExport) return openUpgrade('export');
    downloadTextFile(generateStockCsv({ rows: sortRows(rows), symbol, generatedAt: new Date() }), stockFilename());
    return track('stock_download_completed', { item_count: rows.length });
  }
  async function finish() {
    setFinishing({ busy: true, error: '' });
    try {
      if (!(await flush())) throw new Error('waiting');
      await saveCount(user.id, snapshot(rows));
      setFinishing(null);
      setNotice(`Count saved. Your inventory is worth ${formatMoney(totals.total, symbol)}.`);
      setFinished(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      refreshCounts();
    } catch {
      setFinishing({ busy: false, error: 'Couldn’t reach your account, so this count isn’t finished yet. Your amounts are kept in this browser. Try again when you’re back online.' });
    }
  }

  const importCard = brought ? (
    <ImportCount
      work={brought}
      library={items}
      tier={data.tier}
      currencyCode={data.currencyCode}
      userId={user.id}
      onSaved={async (count) => { dropCount(); setBrought(null); await refresh(); setNotice(`Saved ${count} ${count === 1 ? 'item' : 'items'} to your ingredients and inventory.`); }}
      onDiscard={() => { dropCount(); setBrought(null); }}
    />
  ) : null;
  const noticeLine = notice ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</p> : null;

  if (items.length === 0) {
    return (
      <PageBody>
        <PageHeader title="Inventory" subtitle="See what is in your kitchen and what it’s worth" />
        {importCard ?? <div className="mt-6"><EmptyState title="Nothing to count yet" description="Your inventory uses your saved ingredients and prices. Add a few there first." actionLabel="Go to ingredients" actionHref="/dashboard/library" /></div>}
      </PageBody>
    );
  }

  const chip = (id, label) => (
    <button key={id} type="button" aria-pressed={filter === id} onClick={() => pickFilter(id)} className={`min-h-11 rounded-full border px-4 text-sm font-bold transition ${filter === id ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}>{label}</button>
  );

  return (
    <PageBody>
      <PageHeader title="Inventory" subtitle="Type how much you have now. It does not go down by itself when you cook. Amounts save as you type."
        action={<button type="button" onClick={download} className={secondaryButtonClass} aria-label={isPaidTier(data.tier) ? 'Download inventory as CSV' : 'Download inventory — upgrade to unlock'}>{isPaidTier(data.tier) ? <><DownloadIcon />Download CSV</> : <><LockIcon />Download · Upgrade</>}</button>}
      />
      {upgrade ? (
        <div className="mt-6">
          <UpgradePrompt
            title={upgrade === 'export' ? 'Downloads come with Hobbyist and Business' : upgrade === 'lowStock' ? 'Shop for everything that is low' : 'See how your inventory changes'}
            message={PAID_FEATURE_COPY[upgrade]}
            upgradeHref={upgradePathFor(upgrade)}
            billingEnabled={WEB_BILLING_ENABLED}
            appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
            playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
            onDismiss={() => setUpgrade(null)}
          />
        </div>
      ) : null}
      {importCard}
      {noticeLine}
      {finished && totals.low ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4" data-testid="after-count">
          <p className="text-sm font-semibold text-text">{totals.low} {totals.low === 1 ? 'ingredient is' : 'ingredients are'} low or out.</p>
          <a href="#low-stock" className={secondaryButtonClass}>See what to buy</a>
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <section className="rounded-2xl border border-border bg-surface p-4" aria-live="polite">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Your inventory is worth</p>
            <p className="mt-1 text-3xl font-extrabold text-primary" data-testid="stock-total">{totals.counted ? formatMoney(totals.total, symbol) : '—'}</p>
            <p className="mt-1 text-sm text-text-secondary">
              {totals.counted} of {totals.items} {totals.items === 1 ? 'ingredient' : 'ingredients'} counted, at your saved prices.
              {totals.never && totals.counted ? ` The other ${totals.never} ${totals.never === 1 ? 'isn’t' : 'aren’t'} in this value.` : ''}
              {totals.unpriced ? ` ${totals.unpriced === 1 ? '1 needs' : `${totals.unpriced} need`} a new count or a price first.` : ''}
            </p>
          </section>

          <div className="mt-4 flex"><SearchInput value={search} onChange={setSearch} placeholder="Search your inventory…" /></div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Show">
            {chip('all', 'All')}
            {chip('todo', `Still to count (${totals.todo})`)}
            {totals.low || filter === 'low' ? chip('low', `Low (${totals.low})`) : null}
          </div>

          {visible.length ? (
            <div className="@container mt-4 rounded-2xl border border-border bg-surface">
            <StockHeader />
            <ul data-testid="stock-list">
              {visible.map((item) => <StockRow key={item.id} item={item} entry={waiting[item.id] ?? stock.get(item.id)} symbol={symbol} onChange={change} />)}
            </ul>
            </div>
          ) : (
            <div className="mt-4"><EmptyState title={query ? 'No results' : filter === 'todo' ? 'Everything is counted' : 'Nothing is low'} description={query ? `No ingredient matching “${search.trim()}”${filter === 'all' ? '' : ' in this list'}.` : filter === 'todo' ? 'Tap “Finish count” to save the value of today.' : undefined} /></div>
          )}

          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 p-3 pl-4 shadow-lg backdrop-blur lg:bottom-4" data-testid="count-bar">
            <p role="status" className="min-w-0 text-xs leading-snug text-text-secondary">
              <span className="block text-sm font-bold text-text">{totals.items - totals.todo} of {totals.items} done</span>
              <span className="my-1.5 block h-1.5 w-32 max-w-full overflow-hidden rounded-full bg-border" aria-hidden="true"><span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${((totals.items - totals.todo) / totals.items) * 100}%` }} /></span>
              {saveFailed ? (
                <span className="font-semibold text-amber-700">{waitingCount} not saved yet, kept in this browser. <button type="button" onClick={flush} className="underline">Try now</button></span>
              ) : waitingCount ? 'Saving…' : 'All saved'}
            </p>
            <button type="button" className={`${primaryButtonClass} shrink-0`} disabled={totals.counted === 0} onClick={() => setFinishing({ busy: false, error: '' })}>Finish count</button>
          </div>
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-6">
          <LowStock rows={sortRows(rows.filter((row) => row.low))} paid={paid} onUpgrade={() => openUpgrade('lowStock')} />
          <PastCounts counts={counts} paid={paid} symbol={symbol} onRetry={refreshCounts} onUpgrade={() => openUpgrade('stockHistory')} />
          <p className="px-1 text-xs leading-relaxed text-text-secondary">
            This is a count you make yourself. It doesn’t connect to your register or suppliers, and sales don’t change it. After cooking you can take a batch off it: open a recipe and choose “Scale this recipe”.
          </p>
        </div>
      </div>

      {finishing ? (
        <Dialog
          title="Finish this count?"
          busy={finishing.busy}
          onClose={() => setFinishing(null)}
          footer={(
            <>
              <button type="button" onClick={() => setFinishing(null)} disabled={finishing.busy} className={secondaryButtonClass}>Keep counting</button>
              <button type="button" onClick={finish} disabled={finishing.busy} className={primaryButtonClass}>{finishing.busy ? 'Saving…' : 'Save count'}</button>
            </>
          )}
        >
          <p className="text-sm leading-relaxed text-text-secondary">Your inventory is worth <strong className="text-text">{formatMoney(totals.total, symbol)}</strong> today. This saves one count for the day. If you count again today, it is updated.</p>
          {totals.todo - totals.never > 0 ? <p className="mt-3 text-sm text-text-secondary">{totals.todo - totals.never === 1 ? '1 ingredient wasn’t' : `${totals.todo - totals.never} ingredients weren’t`} counted this time, so the last amount is used.</p> : null}
          {totals.never ? <p className="mt-3 text-sm text-text-secondary">{totals.never === 1 ? '1 ingredient was' : `${totals.never} ingredients were`} never counted and {totals.never === 1 ? 'is' : 'are'} left out.</p> : null}
          {finishing.error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{finishing.error}</p> : null}
        </Dialog>
      ) : null}
    </PageBody>
  );
}
