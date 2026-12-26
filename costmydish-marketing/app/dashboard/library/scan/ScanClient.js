'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { loadAccountCurrency, loadLibrary, loadTier } from '@/lib/dashboard-data';
import { loadPackaging } from '@/lib/packaging-store';
import { PAID_FEATURE_COPY, UPGRADE_HINT, WEB_BILLING_ENABLED, planLimits, upgradePathFor } from '@/lib/plans';
import { boughtRows, receiptStock, reviewRows, startRows, withTarget } from '@/lib/receipt';
import { loadAllowance, readReview, saveReceiptRows, scanReceipt, writeReview } from '@/lib/receipt-store';
import { dayText } from '@/lib/stock';
import { flushPending, loadStock } from '@/lib/stock-store';
import { useDashboardUser } from '../../DashboardGate';
import { StockChange } from '../../stock/StockChange';
import { ConfirmDialog, ErrorState, ListSkeleton, PageBody, PageHeader, UpgradePrompt, primaryButtonClass, secondaryButtonClass } from '../../ui';
import { PriceImpact } from '../PriceImpact';
import { usePriceReport } from '../use-price-report';
import { ReceiptPicker } from './ReceiptPicker';
import { ReceiptRow } from './ReceiptRow';

const NEEDS_YOU = ['fix', 'choose', 'check'];
/** Ids of the lines that can't be saved without the person. */
/** What a shop can sell: a recipe of her own in the Library is never on a receipt. */
const shopped = (items) => items.filter((item) => !item.made);
const needsYou = (rows, library, packaging) => reviewRows(rows, library, {}, packaging).filter((state) => NEEDS_YOU.includes(state.status)).map((state) => state.row.id);
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const STOCK_TEXT = {
  title: 'Add this to your inventory?',
  intro: 'Optional. Puts what you bought on top of what you have. You see the new amounts first.',
  nothing: 'Nothing to add: the units on this receipt don’t fit your count.',
  first: 'Not counted before, so it starts with what you bought. Had some left? Change it on the Inventory page.',
  open: 'Show the new amounts',
  again: 'Show the new amounts',
  column: 'Bought',
  done: 'Added to your inventory',
  unfit: 'Left alone, because the unit doesn’t fit your count',
};

/** The stock count, or null when it can't be loaded: prices are saved without it. */
async function loadShelf(userId) {
  try {
    const { waiting } = await flushPending(userId);
    return { stock: await loadStock(), waiting: Object.keys(waiting).length > 0 };
  } catch {
    return null;
  }
}

function LimitNote({ allowance, tier, appStoreHref, playStoreHref }) {
  const monthly = allowance?.period === 'month';
  return (
    <div className="mt-6 space-y-3" data-testid="scan-limit">
      {tier === 'business' ? (
        <div className="rounded-2xl border border-border bg-surface p-4"><p className="font-bold text-text">You’ve used all {allowance?.limit} scans of this month</p></div>
      ) : (
        <UpgradePrompt
          title={allowance ? `You’ve used your ${allowance.limit} ${monthly ? 'scans of this month' : 'free scans'}` : 'You’ve used all your scans'}
          message={PAID_FEATURE_COPY.receiptScan}
          upgradeHref={upgradePathFor('receiptScan')}
          billingEnabled={WEB_BILLING_ENABLED}
          appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
          playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
        />
      )}
      <p className="px-1 text-sm text-text-secondary">{monthly ? 'New scans start on the 1st. ' : ''}Typing prices yourself stays free: <Link href="/dashboard/library" className="font-semibold text-primary underline">open your ingredients</Link>.</p>
    </div>
  );
}

export function ScanClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [allowance, setAllowance] = useState(null);
  const [files, setFiles] = useState([]);
  const [reading, setReading] = useState(false);
  // { code, message } of the last scan
  const [scanError, setScanError] = useState(null);
  const [notice, setNotice] = useState('');
  // { receipt: { store, date, currency, truncated }, rows, picked, currencyOk, reported, stocked, lastStocked }
  const [review, setReview] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null);
  const report = usePriceReport(user.id);
  const [shelf, setShelf] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const abort = useRef(null);
  const busy = useRef(false);
  const result = useRef(null);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [library, currency, tier, left, packaging] = await Promise.all([loadLibrary(user.id), loadAccountCurrency(user.id), loadTier(user.id), loadAllowance().catch(() => null), loadPackaging().catch(() => [])]);
      const kept = readReview(user.id);
      setAllowance(left);
      setReview(kept && !kept.asked ? { ...kept, asked: needsYou(kept.rows, shopped(library.items), packaging) } : kept);
      setData({ items: shopped(library.items), packaging, tier, currency });
      if (left?.remaining === 0 && !kept && tier !== 'business') track('paywall_triggered', { reason: 'receiptScan', source: 'receipt_scan' });
      if (kept?.rows.some((row) => row.saved)) setShelf(await loadShelf(user.id));
    } catch {
      setFailed(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
    return () => abort.current?.abort();
  }, [refresh]);

  const sorted = useMemo(() => [...(data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })), [data]);

  if (!data) {
    return (
      <PageBody>
        <PageHeader title="Scan a receipt" subtitle="Update your prices from a photo or PDF" />
        <div className="mt-6">{failed ? <ErrorState message="Couldn’t load your ingredients." onRetry={refresh} /> : <ListSkeleton rows={3} />}</div>
      </PageBody>
    );
  }

  const { items, packaging, tier, currency } = data;
  const limit = planLimits(tier).ingredients;
  const room = Math.max(0, limit - items.length);
  const keep = (next) => { setReview(next); writeReview(user.id, next); };

  async function scan() {
    if (busy.current) return;
    busy.current = true;
    const controller = new AbortController();
    abort.current = controller;
    const started = Date.now();
    setReading(true);
    setScanError(null);
    setNotice('');
    track('receipt_scan_started', { file_type: files[0].type === 'application/pdf' ? 'pdf' : 'photo', file_count: files.length });
    const answer = await scanReceipt(files, controller.signal).catch(() => ({ error: { code: 'connection', message: 'Couldn’t read the receipt. Check your connection and try again.' }, allowance: null }));
    busy.current = false;
    abort.current = null;
    setReading(false);
    if (answer.allowance) setAllowance(answer.allowance);
    if (answer.error) {
      const { code } = answer.error;
      if (code === 'cancelled') {
        track('receipt_scan_cancelled', { seconds: Math.round((Date.now() - started) / 1000) });
        setNotice('Stopped. If the receipt was already read by then, it still counts as a scan.');
        loadAllowance().then((left) => left && setAllowance(left), () => {});
        return;
      }
      track('receipt_scan_failed', { code });
      if (code === 'limit') track('paywall_triggered', { reason: 'receiptScan', source: 'receipt_scan' });
      setScanError(answer.error);
      return;
    }
    const { store, date, currency: printed, truncated, items: lines } = answer.result;
    const rows = startRows(lines, items, room, packaging);
    track('receipt_scan_completed', { item_count: rows.length, matched_count: rows.filter((row) => row.action === 'update').length, packaging_count: rows.filter((row) => row.action === 'packaging').length, seconds: Math.round((Date.now() - started) / 1000) });
    files.forEach((file) => file.preview && URL.revokeObjectURL(file.preview));
    setFiles([]);
    setErrors({});
    keep({ receipt: { store, date, currency: printed, truncated: Boolean(truncated) }, rows, asked: needsYou(rows, items, packaging), picked: {}, currencyOk: false, reported: false, stocked: [], lastStocked: [] });
    window.scrollTo({ top: 0 });
  }

  function finish() {
    keep(null);
    setErrors({});
    setLeaving(false);
    setShelf(null);
    window.scrollTo({ top: 0 });
  }

  const header = (
    <>
      <Link href="/dashboard/library" className="inline-flex min-h-11 items-center text-sm font-semibold text-text-secondary hover:text-primary">← Back to ingredients</Link>
      <div className={review ? 'ph-no-capture' : undefined}><PageHeader title={!review ? 'Scan a receipt' : review.rows.every((row) => row.saved || row.action === 'skip') && review.rows.some((row) => row.saved) ? 'Receipt saved' : 'Check your receipt'} subtitle={review ? [review.receipt.store, review.receipt.date ? dayText(review.receipt.date) : null, plural(review.rows.length, 'line')].filter(Boolean).join(' · ') : 'Update your prices from a photo or PDF'} /></div>
    </>
  );

  if (!review) {
    const spent = scanError?.code === 'limit' || (allowance?.remaining === 0 && !reading);
    return (
      <PageBody>
        <div className="mx-auto max-w-2xl">
          {header}
          {notice ? <p role="status" className="mt-4 rounded-xl bg-surface-alt px-4 py-3 text-sm text-text">{notice}</p> : null}
          {spent ? <LimitNote allowance={allowance} tier={tier} appStoreHref={appStoreHref} playStoreHref={playStoreHref} /> : (
            <ReceiptPicker
              files={files}
              onFiles={(next) => { setFiles(next); setScanError(null); setNotice(''); }}
              allowance={allowance}
              reading={reading}
              error={scanError?.message}
              onScan={scan}
              onCancel={() => abort.current?.abort()}
            />
          )}
          {scanError?.code === 'signed_out' ? <p className="mt-3 text-sm"><Link href={`/login?next=${encodeURIComponent('/dashboard/library/scan')}`} className="font-semibold text-primary underline">Sign in again</Link></p> : null}
        </div>
      </PageBody>
    );
  }

  const states = reviewRows(review.rows, items, review.picked, packaging);
  const waiting = states.filter((state) => state.status !== 'saved');
  const savedCount = states.length - waiting.length;
  const ready = states.filter((state) => state.status === 'ready');
  const same = states.filter((state) => state.status === 'same');
  const needs = states.filter((state) => NEEDS_YOU.includes(state.status));
  const fresh = ready.filter((state) => state.row.action === 'new').length;
  const unknown = states.filter((state) => state.status === 'choose' && !state.row.suggestionId);
  const tooMany = fresh > room;
  const wrongCurrency = review.receipt.currency && review.receipt.currency !== currency.code;
  const blocked = tooMany || (wrongCurrency && !review.currencyOk);
  const changeRow = (next) => {
    setErrors((current) => ({ ...current, [next.id]: undefined }));
    keep({ ...review, rows: review.rows.map((row) => (row.id === next.id ? next : row)) });
  };

  // A line that needed the person stays at the top once it is right, so nothing jumps while they type
  const asked = new Set(review.asked ?? needsYou(review.rows, items, packaging));
  const first = waiting.filter((state) => asked.has(state.row.id));
  const others = waiting.filter((state) => !asked.has(state.row.id));
  const openFirst = first.filter((state) => NEEDS_YOU.includes(state.status)).length;
  const sections = [
    { key: 'first', title: openFirst ? `Look at ${openFirst === 1 ? 'this one' : `these ${openFirst}`} first` : 'These are done', text: openFirst ? 'We need your help with these.' : 'You can save now.', rows: first },
    { key: 'sure', title: 'These look right', text: 'Look them over. One tap on Save confirms them all.', rows: others.filter((state) => state.status !== 'skip'), short: true },
    { key: 'unused', title: `Not used: ${others.filter((state) => state.status === 'skip').length}`, rows: others.filter((state) => state.status === 'skip'), folded: true },
  ];
  const line = (state, short = false) => (
    <ReceiptRow
      key={state.row.id}
      short={short === true}
      state={state}
      library={sorted}
      packaging={packaging}
      symbol={currency.symbol}
      error={errors[state.row.id]}
      disabled={Boolean(saving)}
      onChange={changeRow}
      onUse={(key, id) => keep({ ...review, picked: { ...review.picked, [key]: id } })}
    />
  );

  async function save() {
    if (busy.current) return;
    busy.current = true;
    const list = [...ready, ...same];
    setErrors({});
    setSaving({ done: 0, total: list.length });
    try {
      const { library, packaging: boxes, results } = await saveReceiptRows(user.id, list, (done) => setSaving({ done, total: list.length }));
      const changed = [];
      const problems = {};
      const ids = new Map();
      for (const state of list) {
        const saved = results[state.row.id];
        if (saved.error) problems[state.row.id] = saved.error;
        else {
          ids.set(state.key, saved.id);
          if (state.item && state.status === 'ready') changed.push(state.item);
        }
      }
      // The other lines of a saved ingredient are done too
      const keys = new Map(states.map((state) => [state.row.id, state.key]));
      const rows = review.rows.map((row) => (!row.saved && ids.has(keys.get(row.id)) ? { ...row, ...(row.action === 'packaging' ? { packagingId: ids.get(keys.get(row.id)) } : { action: 'update', libraryId: ids.get(keys.get(row.id)) }), saved: true } : row));
      setErrors(problems);
      if (library || boxes) setData((current) => ({ ...current, ...(library ? { items: shopped(library.items) } : {}), ...(boxes ? { packaging: boxes } : {}) }));
      // Boxes that got a new price change the recipes that use them
      const repriced = ready.filter((state) => state.packagingItem && !problems[state.row.id]).length;
      keep({ ...review, rows, reported: true, repriced: (review.repriced ?? 0) + repriced });
      track('receipt_prices_saved', { updated_count: ready.filter((state) => state.item && !problems[state.row.id]).length, new_count: ready.filter((state) => state.row.action === 'new' && !problems[state.row.id]).length, packaging_count: ready.filter((state) => state.row.action === 'packaging' && !problems[state.row.id]).length, failed_count: Object.keys(problems).length, open_count: needs.length });
      if (ids.size) {
        // The report is about ingredient prices: with only boxes on the receipt it would say that nothing changed
        const food = list.some((state) => state.row.action !== 'packaging');
        const [stock] = await Promise.all([loadShelf(user.id), food ? report.add(changed, { fresh: !review.reported }) : null]);
        setShelf(stock);
        requestAnimationFrame(() => result.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    } catch {
      setErrors({ all: 'Couldn’t reach your account, so nothing was saved. Check your connection and try again.' });
    } finally {
      busy.current = false;
      setSaving(null);
    }
  }

  const bought = boughtRows(review.rows, items, review.stocked);
  const savedBoxes = review.rows.filter((row) => row.saved && row.action === 'packaging').length;
  const savedTo = [savedCount - savedBoxes ? `${plural(savedCount - savedBoxes, 'line')} saved to your ingredients` : '', savedBoxes ? `${savedCount === savedBoxes ? `${plural(savedBoxes, 'line')} saved` : savedBoxes} to your packaging` : ''].filter(Boolean).join(', ');
  const allDone = waiting.every((state) => state.status === 'skip');
  const failedCount = Object.values(errors).filter(Boolean).length - (errors.all ? 1 : 0);
  return (
    <PageBody>
      <div className="mx-auto max-w-3xl">
        {header}
        {savedCount ? (
          <div ref={result} className="mt-5 scroll-mt-20 space-y-4" data-testid="scan-result">
            <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
              {savedTo}.{waiting.some((state) => state.status !== 'skip') ? ' The rest is below.' : ''}
            </p>
            {report.shown?.failed ? <p className="text-sm text-text-secondary">Your prices are saved, but your recipes couldn’t be loaded. <Link href="/dashboard/dishes" className="font-semibold text-primary underline">See your recipes</Link></p> : report.shown ? <PriceImpact key={report.shown.at} report={report.shown.report} dishes={report.shown.dishes} library={items} symbol={currency.symbol} onDismiss={report.close} /> : null}
            {savedBoxes ? <p className="text-sm text-text-secondary">{review.repriced ? 'Recipes that use these boxes or bags count the new price now. ' : 'Pick your boxes and bags on any recipe, and their price comes along. '}<Link href="/dashboard/library?tab=packaging" className="font-semibold text-primary underline">See your packaging</Link></p> : null}
            {shelf && (bought.length || review.lastStocked.length) ? (
              <StockChange
                compute={(stock) => receiptStock(bought, stock)}
                changeKey={bought.map((row) => row.rowId).join()}
                stock={shelf.stock}
                waiting={shelf.waiting}
                userId={user.id}
                onStock={(stock) => setShelf((current) => ({ ...current, stock }))}
                onTaken={(changes, leftOut) => { const rowsOf = (list) => bought.filter((row) => list.some(({ id }) => id === row.item.id)).map((row) => row.rowId); keep({ ...review, stocked: [...review.stocked, ...rowsOf(changes), ...rowsOf(leftOut)], lastStocked: rowsOf(changes) }); }}
                onUndone={(back) => { const undone = review.rows.filter((row) => review.lastStocked.includes(row.id) && back.some(({ id }) => id === row.libraryId)).map((row) => row.id); keep({ ...review, stocked: review.stocked.filter((id) => !undone.includes(id)), lastStocked: [] }); }}
                text={STOCK_TEXT}
                events={['receipt_stock_added', 'receipt_stock_undone']}
                testId="receipt-stock"
              />
            ) : null}
          </div>
        ) : null}

        {allDone && savedCount ? (
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/dashboard/library" onClick={() => writeReview(user.id, null)} className={primaryButtonClass}>Done</Link>
            <button type="button" onClick={finish} className={secondaryButtonClass}>Scan another receipt</button>
          </div>
        ) : (
          <>
            {wrongCurrency ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4" data-testid="currency-warning">
                <p className="text-sm font-bold text-amber-900">This receipt is in {review.receipt.currency}, your account uses {currency.code}</p>
                <p className="mt-1 text-xs text-amber-900/90">Prices aren’t converted. Change the numbers first, or save them as they are.</p>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-bold text-text"><input type="checkbox" className="h-5 w-5 accent-[var(--color-primary)]" checked={review.currencyOk} onChange={(event) => keep({ ...review, currencyOk: event.target.checked })} />Save these numbers as {currency.code}</label>
              </div>
            ) : null}
            {review.receipt.truncated ? <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">This receipt is very long, so only the first {plural(states.length, 'line')} could be read. Scan the rest separately.</p> : null}
            {unknown.length > 1 ? (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
                <p className="text-sm text-text-secondary">{unknown.length} lines aren’t in your ingredients.</p>
                <button type="button" disabled={Boolean(saving)} className={secondaryButtonClass} onClick={() => { const ids = new Set(unknown.map((state) => state.row.id)); keep({ ...review, rows: review.rows.map((row) => (ids.has(row.id) ? withTarget(row, null) : row)) }); }}>Add all {unknown.length} as new</button>
              </div>
            ) : null}
            <div className="ph-no-capture" data-testid="receipt-lines">
              {sections.map(({ key, title, text, rows, short, folded }) => (rows.length === 0 ? null : folded ? (
                <details key={key} className="mt-5 rounded-2xl border border-border bg-surface" data-testid={`lines-${key}`}>
                  <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-text">{title}</summary>
                  <ul className="border-t border-border">{rows.map(line)}</ul>
                </details>
              ) : (
                <section key={key} className="mt-5 rounded-2xl border border-border bg-surface" data-testid={`lines-${key}`}>
                  <div className="border-b border-border px-4 py-3"><h2 className="font-bold text-text">{title}</h2><p className="text-xs text-text-secondary">{text}</p></div>
                  <ul>{rows.map((state) => line(state, short))}</ul>
                </section>
              )))}
            </div>
            <button type="button" onClick={() => setLeaving(true)} disabled={Boolean(saving)} className="mt-3 min-h-11 px-1 text-sm font-semibold text-text-secondary underline">{savedCount ? 'Leave the rest' : 'Discard this receipt'}</button>

            <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mt-2 rounded-2xl border border-border bg-surface/95 p-3 pl-4 shadow-lg backdrop-blur lg:bottom-4" data-testid="save-bar">
              {tooMany ? <p role="alert" className="mb-2 text-xs font-semibold text-red-700">Your plan includes {limit} ingredients, so {room === 0 ? 'no new ones fit' : `${room} new ${room === 1 ? 'one fits' : 'ones fit'}`}. Skip {fresh - room} or pick the ones you have. {UPGRADE_HINT}</p> : null}
              {errors.all ? <p role="alert" className="mb-2 text-xs font-semibold text-red-700">{errors.all}</p> : failedCount ? <p role="alert" className="mb-2 text-xs font-semibold text-red-700">{plural(failedCount, 'line')} couldn’t be saved. The others are safe. Try again.</p> : null}
              <div className="flex items-center justify-between gap-3">
                <p role="status" className="min-w-0 text-xs leading-snug text-text-secondary">
                  <span className="block text-sm font-bold text-text">{ready.length} ready{same.length ? ` · ${same.length} unchanged` : ''}</span>
                  {saving ? `Saving ${saving.done} of ${saving.total}…` : needs.length ? <button type="button" className="font-semibold text-amber-700 underline" onClick={() => document.getElementById(needs[0].row.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{plural(needs.length, 'line needs', 'lines need')} you</button> : savedCount ? 'These aren’t saved yet' : 'Nothing is saved until you tap Save'}
                </p>
                <button type="button" className={`${primaryButtonClass} shrink-0`} disabled={Boolean(saving) || blocked || ready.length + same.length === 0} onClick={save}>{saving ? 'Saving…' : ready.length ? `Save ${plural(ready.length, 'price')}` : 'Continue'}</button>
              </div>
            </div>
          </>
        )}
      </div>
      {leaving ? (
        <ConfirmDialog
          title={savedCount ? 'Leave the rest?' : 'Discard this receipt?'}
          message={savedCount ? 'What you saved stays in your ingredients. The other lines are thrown away.' : 'Nothing is saved, and reading it again uses another scan.'}
          confirmLabel={savedCount ? 'Leave the rest' : 'Discard'}
          onConfirm={finish}
          onClose={() => setLeaving(false)}
        />
      ) : null}
    </PageBody>
  );
}
