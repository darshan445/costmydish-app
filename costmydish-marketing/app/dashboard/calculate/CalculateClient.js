'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthLoading } from '@/components/AuthShell';
import { DishEditor } from '@/components/dish-editor/DishEditor';
import { SaveDishPanel } from '@/components/SaveDishPanel';
import { track } from '@/lib/analytics';
import { isCurrencyCode } from '@/lib/currency';
import { loadDishCount, loadLibrary } from '@/lib/dashboard-data';
import { clearDishDraft, readDishDraft } from '@/lib/dish-draft';
import { loadHourlyRate, saveExtraCosts } from '@/lib/extra-costs';
import { FREE_DISH_LIMIT, UPGRADE_PATH, WEB_BILLING_ENABLED } from '@/lib/plans';
import { noteSaved } from '@/lib/saved-notice';
import { getSupabase } from '@/lib/supabase';
import { useWizardAutosave } from '@/lib/use-wizard-autosave';
import { readWizardDraft, writeLeftovers, writeWizardDraft } from '@/lib/wizard-draft';
import { useDashboardUser } from '../DashboardGate';

async function loadSettings(userId) {
  const { data, error } = await getSupabase()
    .from('user_settings')
    .select('currency, default_food_cost_percent, unit_system')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  const target = Number(data?.default_food_cost_percent);
  return {
    currency: isCurrencyCode(data?.currency) ? data.currency : 'USD',
    target: target > 0 && target <= 100 ? target : 30,
    unitSystem: data?.unit_system === 'imperial' ? 'imperial' : 'metric',
  };
}

/** A dish brought over from a public calculator (or a pricing guide's example recipe). */
function DraftNotice({ draft, accountCurrency, onDiscard }) {
  const otherCurrency = draft.currencyCode && draft.currencyCode !== accountCurrency;
  const currencyNote = otherCurrency
    ? ` You entered these prices in ${draft.currencyCode}, but your account uses ${accountCurrency}. Prices aren’t converted.`
    : '';
  if (draft.source === 'example') {
    return (
      <div className="mb-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm">
        <p className="font-bold text-primary-dark">Your {draft.dish?.name || 'recipe'} is ready to cost</p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          We filled in the example recipe{otherCurrency ? ` (prices in ${draft.currencyCode}; your account uses ${accountCurrency})` : ''}.
          Change the prices and amounts to what you pay and use, then tap Save dish.
        </p>
        <button type="button" onClick={onDiscard} className="inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline">
          Start a blank dish instead
        </button>
      </div>
    );
  }
  return (
    <div className="mb-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm" role="status" data-testid="handoff-notice">
      <p className="font-bold text-primary-dark">We brought over your dish from the calculator.</p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        Check the numbers and tap Save dish.{currencyNote}
      </p>
      <button type="button" onClick={onDiscard} className="inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline">
        Discard and start a new dish
      </button>
    </div>
  );
}

function savedAgo(savedAt) {
  const minutes = Math.round((Date.now() - savedAt) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** The unsaved dish from an earlier visit was put back. */
function RestoredNotice({ restored, onDiscard }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3">
      <p className="text-xs leading-relaxed text-text-secondary">
        <span className="font-bold text-primary-dark">Welcome back — we kept your {restored.dish.name.trim() || 'unsaved dish'}.</span>{' '}
        Last edited {savedAgo(restored.savedAt)}.
      </p>
      <button type="button" onClick={onDiscard} className="inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline">
        Start a blank dish instead
      </button>
    </div>
  );
}

/** Free account with every dish used: say so before they fill anything in. */
function DishLimitNotice() {
  return (
    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm" role="status" data-testid="dish-limit">
      <p className="font-bold text-amber-900">You’ve saved all {FREE_DISH_LIMIT} dishes of the free plan</p>
      <p className="mt-1 text-xs leading-relaxed text-amber-900">
        You can still work out a cost here. To save another dish,{' '}
        {WEB_BILLING_ENABLED ? <a href={UPGRADE_PATH} target="_blank" rel="noopener" className="font-semibold underline">choose a plan</a> : 'upgrade in the app'} or delete one you don’t need.
      </p>
    </div>
  );
}

export function CalculateClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const router = useRouter();
  const [settings, setSettings] = useState(null);
  const [draft, setDraft] = useState(null);
  const [restored, setRestored] = useState(null);
  const autosave = useWizardAutosave(user.id);
  const [loadError, setLoadError] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [library, setLibrary] = useState([]);
  const [plan, setPlan] = useState(null);
  // The calculator hand-off is taken out of storage once; kept here so a re-run of refresh still shows it
  const handoffRef = useRef(undefined);

  const reloadLibrary = useCallback(async () => {
    try {
      const [loaded, dishCount] = await Promise.all([loadLibrary(user.id), loadDishCount()]);
      setLibrary(loaded.items);
      setPlan({ isFree: loaded.isFree, libraryCount: loaded.items.length, dishCount });
    } catch {
      // Suggestions are optional; saving still matches the Library by name
    }
  }, [user.id]);

  const refresh = useCallback(async () => {
    setLoadError(false);
    try {
      const [loaded, hourlyRate] = await Promise.all([loadSettings(user.id), loadHourlyRate(user.id), reloadLibrary()]);
      // A dish handed over from a public calculator wins; otherwise pick up this user's unsaved dish.
      // The hand-off moves into this user's autosaved draft (so a reload keeps it) and leaves storage;
      // it is never saved to the account until they tap Save dish.
      if (handoffRef.current === undefined) {
        const handoff = readDishDraft();
        handoffRef.current = handoff;
        if (handoff) {
          writeWizardDraft(user.id, handoff.dish);
          clearDishDraft();
          track('pending_dish_loaded', {
            ingredient_count: handoff.dish.ingredients.filter((row) => row.name.trim()).length,
            source: handoff.source,
            from_page: handoff.fromPath,
          });
        }
      }
      const handoff = handoffRef.current;
      setDraft(handoff);
      setRestored(handoff ? null : readWizardDraft(user.id));
      setSettings({ ...loaded, hourlyRate });
    } catch {
      setLoadError(true);
    }
  }, [user.id, reloadLibrary]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const startOver = () => {
    clearDishDraft();
    handoffRef.current = null;
    autosave.clear();
    setDraft(null);
    setRestored(null);
    setResetKey((key) => key + 1);
  };

  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-extrabold text-text sm:text-3xl">Calculate food cost</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Put in what you make and what you pay. See what it costs and what to charge.
        </p>

        <div className="mt-6">
          {loadError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
              Could not load your settings.{' '}
              <button type="button" onClick={refresh} className="font-semibold underline">
                Try again
              </button>
            </div>
          ) : settings ? (
            <>
              {draft ? <DraftNotice draft={draft} accountCurrency={settings.currency} onDiscard={startOver} /> : null}
              {restored ? <RestoredNotice restored={restored} onDiscard={startOver} /> : null}
              {plan?.isFree && plan.dishCount >= FREE_DISH_LIMIT ? <DishLimitNotice /> : null}
              <DishEditor
                key={resetKey}
                initial={draft?.dish ?? restored?.dish}
                title="New dish"
                currencyCode={settings.currency}
                defaultTarget={settings.target}
                defaultRate={settings.hourlyRate}
                library={library}
                plan={plan}
                suggest={{ userId: user.id, currency: settings.currency, unitSystem: settings.unitSystem }}
                onDraftChange={autosave.schedule}
                draftStatus={autosave.status}
                renderSave={({ blocker, dish, extras, left, onReview }) => (
                  <SaveDishPanel
                    canSave={!blocker}
                    dish={dish}
                    left={{ names: left.ingredients.map((row) => row.name.trim() || 'One without a name'), estimates: left.ingredients.filter((row) => row.priceFrom === 'estimate').length }}
                    onReview={onReview}
                    cantSaveHint={blocker}
                    saveExtras={(recipeId) => saveExtraCosts({ userId: user.id, recipeId, extras, startRate: settings.hourlyRate })}
                    onSaved={({ recipeId, extrasFailed }) => {
                      clearDishDraft();
                      handoffRef.current = null;
                      autosave.pause();
                      writeLeftovers(user.id, recipeId, left);
                      if (extrasFailed) return;
                      noteSaved(recipeId, 'new');
                      router.push(`/dashboard/dishes/view?id=${recipeId}`);
                    }}
                    appStoreHref={appStoreHref}
                    playStoreHref={playStoreHref}
                  />
                )}
              />
            </>
          ) : (
            <AuthLoading label="Loading…" />
          )}
        </div>
      </div>
    </div>
  );
}
