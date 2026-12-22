'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { DashboardError, deleteDish, isPaidTier, loadAccountCurrency, loadDish, loadTier } from '@/lib/dashboard-data';
import { downloadTextFile, printHtml } from '@/lib/download';
import { dishSheetFilename, generateDishCsv, generateDishSheetHtml } from '@/lib/export-dish';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { useDashboardUser } from '../../DashboardGate';
import {
  ConfirmDialog,
  DownloadIcon,
  ErrorState,
  ListSkeleton,
  LockIcon,
  PageBody,
  StatusPill,
  UpgradePrompt,
  primaryButtonClass,
  secondaryButtonClass,
  unitLabel,
  unitWord,
  yieldText,
} from '../../ui';

function Stat({ label, value, tone, hint }) {
  const toneClass = tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text';
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">{label}</p>
      <p className={`mt-1 text-xl font-extrabold ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-text-secondary">{hint}</p> : null}
    </div>
  );
}

function quantityText(quantity) {
  return Number.isInteger(quantity) ? String(quantity) : String(Number(quantity.toFixed(3)));
}

/**
 * Cost sheet downloads, as in the app's dish screen: paid plans get a PDF (through the print window)
 * and a CSV; a free account sees the locked button, and tapping it shows the upgrade prompt.
 */
function CostSheetCard({ dish, symbol, canExport, appStoreHref, playStoreHref }) {
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  const ingredientCount = dish.cost.lines.length;
  const formatCount = dish.cost.formats.length;
  const empty = ingredientCount === 0;

  function openUpgrade() {
    track('dish_export_tapped', { can_export: false, ingredient_count: ingredientCount });
    track('paywall_triggered', { reason: 'export', source: 'dish_detail' });
    setShowUpgrade(true);
  }

  async function download(format) {
    track('dish_export_tapped', { can_export: true, ingredient_count: ingredientCount, format });
    setBusy(format);
    setFailed(false);
    try {
      const payload = { dish, symbol, generatedAt: new Date() };
      if (format === 'pdf') await printHtml(generateDishSheetHtml(payload), dishSheetFilename(dish));
      else downloadTextFile(generateDishCsv(payload), dishSheetFilename(dish, 'csv'));
      track('dish_export_completed', {
        format,
        method: format === 'pdf' ? 'print' : 'download',
        ingredient_count: ingredientCount,
        format_count: formatCount,
      });
    } catch (error) {
      track('dish_export_failed', { format, message: error?.message ?? 'unknown' });
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${canExport ? 'bg-primary/10 text-primary' : 'bg-surface-alt text-text-secondary'}`}>
            {canExport ? <DownloadIcon size={18} /> : <LockIcon size={18} />}
          </span>
          <div className="min-w-0">
            <p className="font-bold text-text">Cost sheet</p>
            <p className="mt-0.5 text-xs text-text-secondary">
              {empty
                ? 'Add ingredients to this dish to download its cost sheet.'
                : canExport
                  ? 'Save a printable PDF (choose “Save as PDF” in the print window) or a spreadsheet for Excel and Google Sheets.'
                  : 'Printable PDF and spreadsheet of this dish’s costs, prices and margins. Comes with Hobbyist and Business.'}
            </p>
          </div>
        </div>
        {canExport ? (
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
            <button type="button" onClick={() => download('pdf')} disabled={empty || busy !== null} className={`${primaryButtonClass} whitespace-nowrap px-3! sm:px-5!`}>
              <DownloadIcon />{busy === 'pdf' ? 'Opening…' : 'Download PDF'}
            </button>
            <button type="button" onClick={() => download('csv')} disabled={empty || busy !== null} className={`${secondaryButtonClass} whitespace-nowrap px-3! sm:px-5!`}>
              <DownloadIcon />{busy === 'csv' ? 'Downloading…' : 'Download CSV'}
            </button>
          </div>
        ) : (
          <button type="button" onClick={openUpgrade} disabled={empty} className={`${secondaryButtonClass} shrink-0`}>
            <LockIcon />Download cost sheet · Upgrade
          </button>
        )}
      </div>
      {failed ? <p className="mt-2 text-xs font-semibold text-red-600" role="alert">Couldn’t download. Please try again.</p> : null}
      {showUpgrade ? (
        <div className="mt-3">
          <UpgradePrompt
            title="Downloads come with Hobbyist and Business"
            message={PAID_FEATURE_COPY.export}
            upgradeHref={upgradePathFor('export')}
            billingEnabled={WEB_BILLING_ENABLED}
            appStoreHref={appStoreHref}
            playStoreHref={playStoreHref}
            onDismiss={() => setShowUpgrade(false)}
          />
        </div>
      ) : null}
    </section>
  );
}

export function DishDetailClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const router = useRouter();
  const id = useSearchParams().get('id');
  const [dish, setDish] = useState(null);
  const [symbol, setSymbol] = useState('$');
  const [tier, setTier] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const refresh = useCallback(async () => {
    setError(null);
    if (!id) {
      setError({ code: 'not_found' });
      return;
    }
    try {
      const [loaded, currency, plan] = await Promise.all([loadDish(id), loadAccountCurrency(user.id), loadTier(user.id)]);
      setSymbol(currency.symbol);
      setTier(plan);
      setDish(loaded);
    } catch (loadError) {
      setError({ code: loadError instanceof DashboardError ? loadError.code : 'failed' });
    }
  }, [id, user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteDish(dish.id);
      router.replace('/dashboard/dishes');
    } catch (failure) {
      setDeleteError(failure instanceof DashboardError ? failure.message : 'Couldn’t delete this dish. Please try again.');
      setDeleting(false);
    }
  }

  const backLink = (
    <Link href="/dashboard/dishes" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">
      ← All dishes
    </Link>
  );

  if (error) {
    return (
      <PageBody>
        {backLink}
        <div className="mt-4">
          {error.code === 'not_found'
            ? <ErrorState message="This dish doesn’t exist or was deleted." />
            : <ErrorState message="Couldn’t load this dish." onRetry={refresh} />}
        </div>
      </PageBody>
    );
  }

  if (!dish) {
    return (
      <PageBody>
        {backLink}
        <div className="mt-4"><ListSkeleton rows={4} /></div>
      </PageBody>
    );
  }

  const { cost } = dish;
  const { main } = cost;
  const word = unitWord(main.unitName, main.unitLabel);
  const missingCosts = cost.lines.some((line) => line.cost == null);

  return (
    <PageBody>
      {backLink}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-text sm:text-3xl">{dish.name}</h1>
            <StatusPill status={main.status} />
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            Makes {yieldText(main.quantity, main.unitName, main.unitLabel)} · Target food cost {formatPercent(cost.target)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/dashboard/dishes/edit?id=${dish.id}`} className={primaryButtonClass}>
            Edit dish
          </Link>
          <button type="button" onClick={() => setConfirming(true)} className={`${secondaryButtonClass} text-red-600`}>
            Delete
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total cost" value={formatMoney(cost.totalCost, symbol)} hint="All ingredients" />
        <Stat label={`Cost per ${word}`} value={formatMoney(main.costPerUnit, symbol)} />
        <Stat
          label={main.price != null ? `Price per ${word}` : 'Suggested price'}
          value={formatMoney(main.price ?? main.suggestedPrice, symbol)}
          hint={main.price != null ? `Suggested ${formatMoney(main.suggestedPrice, symbol)}` : `At ${formatPercent(cost.target)} food cost`}
        />
        <Stat
          label="Food cost"
          value={formatPercent(main.foodCostPercent)}
          tone={main.profit != null ? (main.profit < 0 ? 'bad' : 'good') : undefined}
          hint={main.profit != null ? `Profit ${formatMoney(main.profit, symbol)} per ${word}` : 'Add a price to see profit'}
        />
      </div>

      <CostSheetCard
        dish={dish}
        symbol={symbol}
        canExport={isPaidTier(tier)}
        appStoreHref={appStoreHref}
        playStoreHref={playStoreHref}
      />

      {cost.formats.length > 1 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-text">Ways you sell it</h2>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full min-w-[32rem] text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-text-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Format</th>
                  <th className="px-4 py-3 text-right font-semibold">Cost each</th>
                  <th className="px-4 py-3 text-right font-semibold">Price</th>
                  <th className="px-4 py-3 text-right font-semibold">Food cost</th>
                  <th className="px-4 py-3 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {cost.formats.map((format) => (
                  <tr key={format.id} className="border-b border-border/70 last:border-0">
                    <td className="px-4 py-3 font-medium text-text">
                      {yieldText(format.quantity, format.unitName, format.unitLabel)}
                      {format.isDefault ? <span className="ml-2 text-xs text-text-secondary">(main)</span> : null}
                    </td>
                    <td className="px-4 py-3 text-right">{formatMoney(format.costPerUnit, symbol)}</td>
                    <td className="px-4 py-3 text-right">{formatMoney(format.price, symbol)}</td>
                    <td className="px-4 py-3 text-right">{formatPercent(format.foodCostPercent)}</td>
                    <td className="px-4 py-3 text-right"><StatusPill status={format.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-lg font-bold text-text">Ingredient costs</h2>
        <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-text-secondary">
              <tr>
                <th className="px-3 py-3 sm:px-4 font-semibold">Ingredient</th>
                <th className="px-3 py-3 sm:px-4 text-right font-semibold">Used</th>
                <th className="px-3 py-3 sm:px-4 text-right font-semibold">Cost</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Share</th>
              </tr>
            </thead>
            <tbody>
              {cost.lines.map((line) => (
                <tr key={line.id} className="border-b border-border/70 last:border-0">
                  <td className="px-3 py-3 sm:px-4 font-medium text-text [overflow-wrap:anywhere]">
                    {line.name}
                    {line.error ? <span className="mt-0.5 block text-xs font-normal text-red-600">{line.error}</span> : null}
                  </td>
                  <td className="px-3 py-3 sm:px-4 text-right text-text-secondary">{quantityText(line.quantity)} {unitLabel(line.unit)}</td>
                  <td className="px-3 py-3 sm:px-4 text-right font-semibold">{formatMoney(line.cost, symbol)}</td>
                  <td className="hidden px-4 py-3 text-right text-text-secondary sm:table-cell">
                    {line.cost != null && cost.totalCost > 0 ? formatPercent((line.cost / cost.totalCost) * 100) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border">
                <td className="px-3 py-3 sm:px-4 font-bold text-text" colSpan={2}>Total</td>
                <td className="px-3 py-3 sm:px-4 text-right font-bold">{formatMoney(cost.totalCost, symbol)}</td>
                <td className="hidden sm:table-cell" />
              </tr>
            </tfoot>
          </table>
        </div>
        {missingCosts ? (
          <p className="mt-2 text-xs text-amber-700">Some ingredients have no cost yet, so the total may be low. Edit the dish to fix them.</p>
        ) : null}
        <p className="mt-3 text-xs text-text-secondary">
          Change a buy price in your <Link href="/dashboard/library" className="font-semibold text-primary underline">Library</Link> and
          this dish updates. To change quantities or ingredients,{' '}
          <Link href={`/dashboard/dishes/edit?id=${dish.id}`} className="font-semibold text-primary underline">edit the dish</Link>.
        </p>
      </section>

      {confirming ? (
        <ConfirmDialog
          title="Delete dish"
          message={`Delete “${dish.name}”? This removes it from the web and the app. Your Library ingredients stay.`}
          confirmLabel="Delete"
          busy={deleting}
          error={deleteError}
          onConfirm={handleDelete}
          onClose={() => {
            setConfirming(false);
            setDeleteError('');
          }}
        />
      ) : null}
    </PageBody>
  );
}
