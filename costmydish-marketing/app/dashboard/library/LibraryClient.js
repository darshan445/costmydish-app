'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DashboardError,
  addIngredient,
  deleteIngredient,
  loadAccountCurrency,
  loadLibrary,
  saveMadeIngredient,
  updateIngredient,
} from '@/lib/dashboard-data';
import { track } from '@/lib/analytics';
import { downloadTextFile } from '@/lib/download';
import { generateLibraryCsv, libraryFilename } from '@/lib/export-dish';
import { formatMoney } from '@/lib/food-cost';
import { PAID_FEATURE_COPY, UPGRADE_HINT, UPGRADE_PATH, WEB_BILLING_ENABLED, planLimits, upgradePathFor } from '@/lib/plans';
import { alreadySaved } from '@/lib/receipt';
import { dropIngredient, readIngredient } from '@/lib/pending-ingredient';
import { useDashboardUser } from '../DashboardGate';
import {
  ConfirmDialog,
  DownloadIcon,
  EmptyState,
  ErrorState,
  ListSkeleton,
  LockIcon,
  PageBody,
  PageHeader,
  SearchInput,
  UpgradePrompt,
  primaryButtonClass,
  secondaryButtonClass,
  unitLabel,
} from '../ui';
import { startUnits } from '@/lib/unit-system';
import { IngredientDialog } from './IngredientDialog';
import { MadeDialog } from './MadeDialog';
import { PackagingTab } from './PackagingTab';
import { PriceHistoryDialog } from './PriceHistoryDialog';
import { PriceImpact } from './PriceImpact';
import { usePriceReport } from './use-price-report';

const SCAN_PATH = '/dashboard/library/scan';

function quantityText(value) {
  const n = Number(value);
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));
}

export function LibraryClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const [library, setLibrary] = useState(null);
  const [symbol, setSymbol] = useState('$');
  const [defaultUnit, setDefaultUnit] = useState('kg');
  const [currencyCode, setCurrencyCode] = useState('');
  // The pack price brought from the unit price calculator
  const [kept, setKept] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  // 'ingredients' | 'packaging'
  const [tab, setTab] = useState('ingredients');
  const [addingPackaging, setAddingPackaging] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [showLimit, setShowLimit] = useState(false);
  // 'export' | 'priceHistory' when a free account taps a paid feature
  const [lockedFeature, setLockedFeature] = useState(null);
  const [historyFor, setHistoryFor] = useState(null);
  const [downloadError, setDownloadError] = useState('');
  // What the last price changes did to the dishes
  const report = usePriceReport(user.id);

  const refresh = useCallback(async () => {
    setLoadError(false);
    try {
      const [loaded, currency] = await Promise.all([loadLibrary(user.id), loadAccountCurrency(user.id)]);
      setSymbol(currency.symbol);
      setDefaultUnit(startUnits(currency.unitSystem)[0]);
      setCurrencyCode(currency.code ?? '');
      setLibrary(loaded);
    } catch {
      setLoadError(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address and browser storage can only be read after the first render
    if (params.get('tab') === 'packaging') setTab('packaging');
    if (params.get('add') !== 'kept') return;
    setKept(readIngredient());
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const items = useMemo(() => library?.items ?? [], [library]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase().replace(/\s+/g, ' ');
    return query ? items.filter((item) => item.name.toLowerCase().includes(query)) : items;
  }, [items, search]);
  const plan = planLimits(library?.tier);
  const atLimit = Boolean(library) && items.length >= plan.ingredients;
  const canExport = Boolean(library?.isPaid);

  function handleDownload() {
    track('library_download_tapped', { can_export: canExport, ingredient_count: items.length });
    setDownloadError('');
    if (!canExport) {
      track('paywall_triggered', { reason: 'export', source: 'library_tab' });
      setLockedFeature('export');
      return;
    }
    try {
      downloadTextFile(generateLibraryCsv({ items, symbol, generatedAt: new Date() }), libraryFilename());
      track('library_download_completed', { method: 'download', ingredient_count: items.length });
    } catch (error) {
      track('library_download_failed', { message: error?.message ?? 'unknown' });
      setDownloadError('Couldn’t download your library. Please try again.');
    }
  }

  function openPriceHistory(item) {
    track('price_history_tapped', { can_view: canExport, source: 'library_edit' });
    setEditing(null);
    if (!canExport) {
      track('paywall_triggered', { reason: 'priceHistory', source: 'library_edit' });
      setLockedFeature('priceHistory');
      return;
    }
    setHistoryFor(item);
  }

  function startAdd() {
    if (atLimit) {
      setShowLimit(true);
      return;
    }
    setEditing('new');
  }

  async function handleSave(values) {
    const before = editing === 'new' ? null : editing;
    try {
      if (editing === 'new') await addIngredient(user.id, values);
      else await updateIngredient(editing.id, values);
    } catch (error) {
      if (error instanceof DashboardError && error.code === 'limit') {
        setEditing(null);
        setShowLimit(true);
        return;
      }
      throw new Error(error instanceof DashboardError ? error.message : 'Couldn’t save this ingredient. Please try again.');
    }
    setEditing(null);
    if (!before && kept) {
      dropIngredient();
      setKept(null);
    }
    await refresh();
    if (before?.dishCount > 0 && !(alreadySaved(before, values) && Number(before.waste_percent) === values.waste_percent)) {
      await report.add([before]);
    }
  }

  /** The size of a batch changed: the dishes that use the recipe cost something else per gram, piece or cup. */
  async function handleSaveMade({ name, quantity, unit, batch }) {
    const before = editing;
    await saveMadeIngredient({ recipeId: before.made.recipeId, name, cost: batch.cost, quantity, unit, grams: batch.grams, makes: before.made.makes });
    setEditing(null);
    await refresh();
    if (before.dishCount > 0 && (Number(before.purchase_quantity) !== quantity || before.purchase_unit !== unit)) await report.add([before]);
  }

  function openTab(next) {
    setTab(next);
    window.history.replaceState(null, '', next === 'packaging' ? '?tab=packaging' : window.location.pathname);
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteIngredient(pendingDelete.id);
      setPendingDelete(null);
      await refresh();
    } catch (error) {
      setDeleteError(error instanceof DashboardError ? error.message : 'Couldn’t delete this ingredient. Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  const subtitle = tab === 'packaging' ? 'Boxes, bags and labels: save the price once, use it on every dish' : library
    ? `${items.length} item${items.length === 1 ? '' : 's'}${Number.isFinite(plan.ingredients) ? ` of ${plan.ingredients} on the ${plan.name} plan` : ''} · Your buy prices — reuse across dishes`
    : 'Your buy prices — reuse across dishes';

  return (
    <PageBody>
      <PageHeader
        title="Library"
        subtitle={subtitle}
        action={library && tab === 'packaging' ? <button type="button" onClick={() => setAddingPackaging(true)} className={primaryButtonClass}>Add packaging</button> : library ? (
          <div className="flex flex-wrap gap-2">
            {items.length > 0 ? (
              <button
                type="button"
                onClick={handleDownload}
                className={secondaryButtonClass}
                aria-label={canExport ? 'Download library as CSV' : 'Download library — upgrade to unlock'}
              >
                {canExport ? <DownloadIcon /> : <LockIcon />}
                {canExport ? <>Download<span className="hidden sm:inline"> library</span></> : <>Download<span className="hidden sm:inline"> · Upgrade</span></>}
              </button>
            ) : null}
            {items.length > 0 ? <Link href={SCAN_PATH} onClick={() => track('receipt_scan_opened', { source: 'library' })} className={secondaryButtonClass}>Scan receipt</Link> : null}
            <button type="button" onClick={startAdd} className={primaryButtonClass}>Add to library</button>
          </div>
        ) : null}
      />

      <div role="tablist" aria-label="Library" className="mt-4 inline-flex rounded-full border border-border bg-surface p-1">
        {[['ingredients', 'Ingredients'], ['packaging', 'Packaging']].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => openTab(key)} className={`min-h-11 rounded-full px-5 text-sm font-bold transition ${tab === key ? 'bg-primary text-white' : 'text-text-secondary hover:text-primary'}`}>{label}</button>
        ))}
      </div>

      {downloadError ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{downloadError}</p> : null}

      {lockedFeature ? (
        <div className="mt-6">
          <UpgradePrompt
            title={lockedFeature === 'export' ? 'Downloads come with Hobbyist and Business' : 'Price history comes with Hobbyist and Business'}
            message={PAID_FEATURE_COPY[lockedFeature]}
            upgradeHref={upgradePathFor(lockedFeature)}
            billingEnabled={WEB_BILLING_ENABLED}
            appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
            playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
            onDismiss={() => setLockedFeature(null)}
          />
        </div>
      ) : null}

      {showLimit ? (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4" role="alert">
          <p className="text-sm font-bold text-amber-800">You have reached the {plan.ingredients} ingredients included in the {plan.name} plan.</p>
          <p className="mt-1 text-xs text-amber-800/90">
            {UPGRADE_HINT}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {WEB_BILLING_ENABLED ? (
              <Link href={UPGRADE_PATH} className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm">Choose a plan</Link>
            ) : (
              <>
                <a href={appStoreHref} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-4 py-2 text-xs font-bold text-text shadow-sm">App Store</a>
                <a href={playStoreHref} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-4 py-2 text-xs font-bold text-text shadow-sm">Google Play</a>
              </>
            )}
            <button type="button" onClick={() => setShowLimit(false)} className="px-2 text-xs font-semibold text-amber-800 underline">Dismiss</button>
          </div>
        </div>
      ) : null}

      {kept && library ? (
        <div className="mt-6 rounded-2xl border border-primary/25 bg-primary/5 p-4" role="status">
          <p className="text-sm font-bold text-text">{kept.name || 'Your pack'}: {formatMoney(kept.price, kept.currency && kept.currency !== currencyCode ? `${kept.currency} ` : symbol)} for {quantityText(kept.quantity)} {unitLabel(kept.unit)}</p>
          <p className="mt-1 text-xs text-text-secondary">From the unit price calculator.{kept.currency && currencyCode && kept.currency !== currencyCode ? ' This price is in another currency than your account, so change it before you save.' : ' Check it and save.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={startAdd} className={primaryButtonClass}>Check and save</button>
            <button type="button" onClick={() => { dropIngredient(); setKept(null); }} className={secondaryButtonClass}>Not now</button>
          </div>
        </div>
      ) : null}

      {library && report.shown?.dishes ? <div className="mt-6"><PriceImpact key={report.shown.at} report={report.shown.report} dishes={report.shown.dishes} library={items} symbol={symbol} onDismiss={report.close} /></div> : null}

      {tab === 'packaging' ? <div className="mt-6"><PackagingTab userId={user.id} symbol={symbol} adding={addingPackaging} onAdding={setAddingPackaging} /></div> : (
      <div className="mt-6">
        {loadError && !library ? (
          <ErrorState message="Couldn’t load your library." onRetry={refresh} />
        ) : !library ? (
          <ListSkeleton rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            title="Library is empty"
            description="Add buy prices here, or save ingredients while you calculate food cost for a dish."
            actionLabel="Add to library"
            onAction={startAdd}
          >
            <p className="mt-5 text-sm text-text-secondary">Have a shop receipt or invoice? Start with all your prices at once.</p>
            <Link href={SCAN_PATH} onClick={() => track('receipt_scan_opened', { source: 'library_empty' })} className={`${secondaryButtonClass} mt-3`}>Scan a receipt</Link>
          </EmptyState>
        ) : (
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search library…" />
            {visible.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No results" description={`No items matching “${search.trim()}”.`} />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
                {visible.map((item) => (
                  <li key={item.id} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => setEditing(item)}
                      className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-alt"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-text">{item.name}</p>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {formatMoney(Number(item.purchase_price), symbol)} per {quantityText(item.purchase_quantity)} {unitLabel(item.purchase_unit)}
                          {item.made ? <span className="font-semibold text-primary"> · your recipe</span> : null}
                          {Number(item.waste_percent) > 0 ? <span className="text-amber-700"> · {Number(item.waste_percent)}% waste</span> : null}
                          {item.dishCount > 0 ? ` · in ${item.dishCount} dish${item.dishCount === 1 ? '' : 'es'}` : ''}
                        </p>
                      </div>
                      <span className="hidden text-xs font-semibold text-primary sm:inline">Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      aria-label={`Delete ${item.name}`}
                      className="flex min-h-16 min-w-14 items-center justify-center border-l border-border text-red-600 transition hover:bg-red-50"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      )}

      {editing?.made ? <MadeDialog item={editing} symbol={symbol} onSave={handleSaveMade} onClose={() => setEditing(null)} /> : editing ? (
        <IngredientDialog
          ingredient={editing === 'new' ? null : editing}
          start={editing === 'new' ? kept : null}
          defaultUnit={defaultUnit}
          symbol={symbol}
          canViewPriceHistory={canExport}
          onPriceHistory={editing === 'new' ? null : () => openPriceHistory(editing)}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {historyFor ? (
        <PriceHistoryDialog ingredient={historyFor} symbol={symbol} onClose={() => setHistoryFor(null)} />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Remove from library"
          message={
            pendingDelete.dishCount > 0
              ? `Remove “${pendingDelete.name}”? It’s used in ${pendingDelete.dishCount} dish${pendingDelete.dishCount === 1 ? '' : 'es'} — it will be taken out of them and their costs will change.`
              : `Remove “${pendingDelete.name}” from your library?`
          }
          confirmLabel="Delete"
          busy={deleting}
          error={deleteError}
          onConfirm={handleDelete}
          onClose={() => {
            setPendingDelete(null);
            setDeleteError('');
          }}
        />
      ) : null}
    </PageBody>
  );
}
