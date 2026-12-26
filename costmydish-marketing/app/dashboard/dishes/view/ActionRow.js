'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { recipeFingerprint } from '@/lib/dish-label';
import { loadDishLabel } from '@/lib/dish-label-store';
import { loadDishNutrition, nutritionState } from '@/lib/dish-nutrition-store';
import { downloadTextFile, printHtml } from '@/lib/download';
import { dishSheetFilename, generateDishCsv, generateDishSheetHtml } from '@/lib/export-dish';
import { linesFromDish } from '@/lib/nutrition-recipe';
import { readWork, SAVE_KEY, workForDish } from '@/lib/pending-nutrition';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { DownloadIcon, LockIcon, UpgradePrompt } from '../../ui';

const pill = 'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10';
const quiet = `${pill} border-border bg-surface text-text hover:border-primary/40 hover:text-primary`;
const alert = `${pill} border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400`;

const LABEL = { none: 'Make a label', saved: 'Open the label', changed: 'Check the label' };
const NUTRITION = { none: 'See nutrition', brought: 'See nutrition', saved: 'Open nutrition', label: 'Open nutrition', changed: 'Check nutrition' };

/** Label and nutrition: 'none', 'saved' or 'changed' since. Only a bonus: when they can't be loaded, the links still work. */
function useSavedWork(dish) {
  const [label, setLabel] = useState('none');
  const [nutrition, setNutrition] = useState('none');
  useEffect(() => {
    let current = true;
    loadDishLabel(dish).then(({ record, madeOf }) => {
      if (current && record) setLabel(record.checked_at && record.recipe_fingerprint !== recipeFingerprint(dish, madeOf) ? 'changed' : 'saved');
    }).catch(() => {});
    loadDishNutrition(dish).then((loaded) => {
      if (!current) return;
      setNutrition(!loaded.record && workForDish(readWork(SAVE_KEY), linesFromDish(dish)) ? 'brought' : nutritionState(dish, loaded));
    }).catch(() => {});
    return () => { current = false; };
  }, [dish]);
  return { label, nutrition };
}

/**
 * Everything to do with a finished recipe, on one line: scale it, label it, nutrition, and the sheets to print or download.
 * The cost sheet comes with a paid plan, as in the app; a free account sees the locked button and what it is.
 */
export function ActionRow({ dish, symbol, canExport, appStoreHref, playStoreHref }) {
  const { label, nutrition } = useSavedWork(dish);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  const count = dish.cost.lines.length;

  function openUpgrade() {
    track('dish_export_tapped', { can_export: false, ingredient_count: count });
    track('paywall_triggered', { reason: 'export', source: 'dish_detail' });
    setShowUpgrade(true);
  }
  async function download(format) {
    track('dish_export_tapped', { can_export: true, ingredient_count: count, format });
    setBusy(format);
    setFailed(false);
    try {
      const payload = { dish, symbol, generatedAt: new Date() };
      if (format === 'pdf') await printHtml(generateDishSheetHtml(payload), dishSheetFilename(dish));
      else downloadTextFile(generateDishCsv(payload), dishSheetFilename(dish, 'csv'));
      track('dish_export_completed', { format, method: format === 'pdf' ? 'print' : 'download', ingredient_count: count, format_count: dish.cost.formats.length });
    } catch (error) {
      track('dish_export_failed', { format, message: error?.message ?? 'unknown' });
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  const notes = [
    label === 'changed' ? 'Your recipe changed. Check this label again.' : null,
    nutrition === 'changed' ? 'Your recipe changed. Check the nutrition label again.' : null,
    nutrition === 'brought' ? 'Your food choices from the calculator are ready in Nutrition.' : null,
  ].filter(Boolean);
  return (
    <section className="mt-4" aria-label="Use this recipe" data-testid="actions">
      <div className="flex flex-wrap gap-2">
        <Link href={`/dashboard/dishes/batch?dishes=${dish.id}`} className={quiet}>Scale this recipe</Link>
        <Link href={`/dashboard/dishes/label?id=${dish.id}`} className={label === 'changed' ? alert : quiet}>{LABEL[label]}</Link>
        <Link href={`/dashboard/dishes/nutrition?id=${dish.id}`} className={nutrition === 'changed' ? alert : quiet}>{NUTRITION[nutrition]}</Link>
        <a href="#kitchen" className={quiet}>Kitchen sheet</a>
        {canExport ? (
          <>
            <button type="button" onClick={() => download('pdf')} disabled={!count || busy !== null} title="Costs and prices. Choose “Save as PDF” in the print window" className={quiet}><DownloadIcon />{busy === 'pdf' ? 'Opening…' : 'Cost sheet PDF'}</button>
            <button type="button" onClick={() => download('csv')} disabled={!count || busy !== null} title="Costs and prices for Excel and Google Sheets" className={quiet}><DownloadIcon />{busy === 'csv' ? 'Downloading…' : 'Cost sheet CSV'}</button>
          </>
        ) : <button type="button" onClick={openUpgrade} disabled={!count} className={quiet}><LockIcon />Cost sheet · Upgrade</button>}
      </div>
      {notes.map((note) => <p key={note} className={`mt-2 text-xs font-semibold ${note.startsWith('Your recipe') ? 'text-amber-800' : 'text-primary'}`} data-testid="action-note">{note}</p>)}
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
