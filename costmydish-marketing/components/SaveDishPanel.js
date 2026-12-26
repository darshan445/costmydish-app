'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CheckField } from '@/components/ToolKit';
import { getCurrency } from '@/lib/currency';
import { saveExtraCosts } from '@/lib/extra-costs';
import { formatMoney } from '@/lib/food-cost';
import { saveMethod } from '@/lib/recipe-method';
import { UPGRADE_HINT, UPGRADE_PATH, WEB_BILLING_ENABLED, editWithoutNewHint, planLimits } from '@/lib/plans';
import { DishSaveError, previewDishSave, saveDish } from '@/lib/save-dish';

const buttonClass =
  'block w-full rounded-full bg-primary px-5 py-3 text-center text-sm font-bold text-white shadow-md transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50';
const secondaryClass =
  'block w-full rounded-full border border-border bg-surface px-5 py-3 text-center text-sm font-bold text-text transition hover:border-primary/30';

function limitMessage(code, tier) {
  const plan = planLimits(tier);
  return code === 'dish_limit'
    ? `You have reached the ${plan.dishes} recipes included in the ${plan.name} plan.`
    : `Saving this recipe would go over the ${plan.ingredients} ingredients included in the ${plan.name} plan.`;
}

/**
 * Save button for a signed-in user: checks the plan's limits, the account currency and the Library
 * for name matches, asks about Library price changes, then saves the dish exactly as the app would.
 *
 * currencyCode: currency the prices were typed in; the user is warned when the account uses another.
 * autoStart: start saving on mount (the visitor already tapped Save before signing in).
 * onSignedOut: called instead of showing an error when the saved session turns out to be gone.
 * unfinishedCount: started ingredients that are left out of this save (new dish saved early).
 * savedExtras: packaging, labor and overhead this dish has already (null when none) · startRate: the hourly pay the form opened with.
 * usedIn: [{ id, name }] dishes that have this one as an ingredient; their cost follows.
 * startGoal: the profit the form opened with (profitGoal), so only a changed one is remembered for new dishes.
 * saveSignal: goes up when Save is tapped somewhere else on the page (the bar on a phone) · onStep(step): what the panel is showing.
 * savedSteps: the steps this recipe has already. dish.steps undefined leaves them alone. category: her own category for a new recipe (a copy keeps it).
 * onSaved(id, dish): called once everything is saved.
 * unpricedId: the recipe without prices this one was made from: it doesn't count for the plan twice.
 * cantSaveHint: replaces the default "fill in everything" hint while saving isn't possible yet.
 */
export function SaveDishPanel({
  canSave,
  dish,
  currencyCode,
  autoStart = false,
  onSaved,
  onSignedOut,
  onReset,
  resetLabel = 'Calculate another recipe',
  recipeId = null,
  extraFormats = [],
  unfinishedCount = 0,
  cantSaveHint,
  savedExtras = null,
  startRate = '',
  startGoal,
  saveSignal = 0,
  onStep,
  usedIn = [],
  savedSteps = '',
  category = null,
  unpricedId = null,
  appStoreHref,
  playStoreHref,
}) {
  const editing = Boolean(recipeId);
  const [step, setStep] = useState('idle');
  const [snapshot, setSnapshot] = useState(null);
  const [conflicts, setConflicts] = useState([]);
  const [updateIds, setUpdateIds] = useState([]);
  const [accountCurrency, setAccountCurrency] = useState('');
  const [message, setMessage] = useState('');
  const [limitCode, setLimitCode] = useState(null);
  const [newCount, setNewCount] = useState(0);
  const [tier, setTier] = useState('free');
  const [savedName, setSavedName] = useState('');
  const [savedId, setSavedId] = useState(null);
  const [extrasFailed, setExtrasFailed] = useState(false);
  const [stepsFailed, setStepsFailed] = useState(false);
  const started = useRef(false);
  // Without a price of her own: does she want the suggested one?
  const [takeSuggested, setTakeSuggested] = useState(false);
  const priceless = (item) => !String(item.sellingPrice ?? '').trim() && Number(item.suggestedPrice) > 0;
  const suggested = (item) => formatMoney(Number(item.suggestedPrice), getCurrency(currencyCode).symbol);

  function handleError(error, fallback) {
    if (error instanceof DishSaveError && error.code === 'not_signed_in' && onSignedOut) {
      onSignedOut();
      return;
    }
    if (error instanceof DishSaveError && (error.code === 'dish_limit' || error.code === 'ingredient_limit')) {
      setLimitCode(error.code);
      setStep('limit');
      return;
    }
    setMessage(error instanceof DishSaveError ? error.message : fallback);
    setStep('error');
  }

  async function runSave(current, ids) {
    setStep('saving');
    try {
      const saved = await saveDish(current, { updateLibrary: ids, recipeId, extraFormats, unpricedId });
      if (current.extras) {
        // The dish itself is safe by now; its extra costs can be added again on its page
        await saveExtraCosts({ userId: saved.userId, recipeId: saved.recipeId, extras: current.extras, saved: savedExtras, startRate, startGoal })
          .then(() => setExtrasFailed(false), () => setExtrasFailed(true));
      }
      let kept = current;
      const stepsChanged = current.steps !== undefined && current.steps.trim() !== savedSteps.trim();
      if (stepsChanged || category) {
        const failed = await saveMethod(saved.userId, saved.recipeId, { ...(stepsChanged ? { steps: current.steps.trim() } : {}), ...(category ? { category } : {}) }).then(() => false, () => true);
        setStepsFailed(failed);
        if (failed) kept = { ...current, steps: undefined };
      }
      setSavedId(saved.recipeId ?? null);
      setSavedName(current.name.trim() || 'Your recipe');
      setStep('saved');
      onSaved?.(saved.recipeId ?? null, kept);
    } catch (error) {
      handleError(error, 'Couldn’t save this recipe. Please try again.');
    }
  }

  function reviewOrSave(current, different) {
    if (different.length > 0) {
      setConflicts(different);
      setUpdateIds([]);
      setStep('review');
      return;
    }
    runSave(current, []);
  }

  async function handleSave() {
    const current = takeSuggested && priceless(dish) ? { ...dish, sellingPrice: String(dish.suggestedPrice) } : dish;
    setSnapshot(current);
    setMessage('');
    setStep('checking');
    try {
      const preview = await previewDishSave(current, { recipeId, unpricedId });
      setNewCount(preview.newCount);
      setTier(preview.tier);
      if (preview.dishLimitReached || preview.ingredientLimitReached) {
        setLimitCode(preview.dishLimitReached ? 'dish_limit' : 'ingredient_limit');
        setStep('limit');
        return;
      }
      const different = preview.matches.filter((match) => !match.samePrice);
      if (currencyCode && preview.currency && preview.currency !== currencyCode) {
        setConflicts(different);
        setAccountCurrency(preview.currency);
        setStep('currency');
        return;
      }
      reviewOrSave(current, different);
    } catch (error) {
      handleError(error, 'Couldn’t check your account. Please try again.');
    }
  }

  useEffect(() => {
    if (!autoStart || !canSave || started.current) return;
    started.current = true;
    handleSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, with the dish as it was when saving was requested
  }, []);

  const answered = useRef(saveSignal);
  useEffect(() => {
    if (saveSignal === answered.current) return;
    answered.current = saveSignal;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- answers a tap on the Save button of the bar
    if (canSave && (step === 'idle' || step === 'error')) handleSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new tap starts a save
  }, [saveSignal]);
  useEffect(() => {
    onStep?.(step);
  }, [step, onStep]);

  function toggleUpdate(id) {
    setUpdateIds((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));
  }

  if (step === 'saved') {
    return (
      <div className="mt-5 rounded-xl border border-primary/20 bg-primary/5 p-4" role="status">
        <p className="text-sm font-bold text-primary-dark">{editing ? `Saved changes to “${savedName}”` : `Saved “${savedName}”`}</p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          {editing
            ? 'The app shows the same changes. New ingredients were saved with their price.'
            : 'It’s in your account now — open the CostMyDish app to see it there too. New ingredients were saved with their price.'}
        </p>
        {snapshot && priceless(snapshot) ? <p className="mt-2 text-xs text-text" data-testid="saved-priceless">It has no price yet. We suggest <strong>{suggested(snapshot)}</strong>. Open the recipe to make it yours or type another.</p> : null}
        {usedIn.length ? <p className="mt-2 text-xs font-semibold text-primary-dark" data-testid="used-in-note">Also used in {usedIn.slice(0, 3).map((dish) => dish.name).join(', ')}{usedIn.length > 3 ? ` and ${usedIn.length - 3} more` : ''}. {usedIn.length === 1 ? 'Its cost is' : 'Their costs are'} updated too.</p> : null}
        {extrasFailed ? <p role="alert" className="mt-2 text-xs font-semibold text-amber-800">Your packaging, labor, overhead and boxes weren’t saved. Open the recipe and add them there.</p> : null}
        {stepsFailed ? <p role="alert" className="mt-2 text-xs font-semibold text-amber-800">Your steps weren’t saved. Open the recipe and add them there.</p> : null}
        <div className="mt-4 space-y-2">
          {onReset ? (
            <button type="button" onClick={onReset} className={buttonClass}>
              {resetLabel}
            </button>
          ) : null}
          <Link href={savedId ? `/dashboard/dishes/view?id=${savedId}` : '/dashboard/dishes'} className={secondaryClass}>
            View recipe
          </Link>
        </div>
      </div>
    );
  }

  if (step === 'limit') {
    return (
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4" role="alert">
        <p className="text-sm font-bold text-amber-800">{limitMessage(limitCode, tier)}</p>
        {editing && limitCode === 'ingredient_limit' ? <p className="mt-1 text-xs font-semibold leading-relaxed text-amber-800">{editWithoutNewHint(newCount)}</p> : null}
        <p className="mt-1 text-xs leading-relaxed text-amber-800/90">
          {UPGRADE_HINT}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {WEB_BILLING_ENABLED ? (
            <a href={UPGRADE_PATH} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm">
              Choose a plan
            </a>
          ) : null}
          {/* Web payments off: the app is the only place to upgrade */}
          {!WEB_BILLING_ENABLED && appStoreHref ? (
            <>
              <a href={appStoreHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-white px-4 py-2 text-xs font-bold text-text shadow-sm">
                App Store
              </a>
              <a href={playStoreHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-white px-4 py-2 text-xs font-bold text-text shadow-sm">
                Google Play
              </a>
            </>
          ) : null}
        </div>
        <button type="button" onClick={() => setStep('idle')} className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-amber-800 underline">
          Back
        </button>
      </div>
    );
  }

  if (step === 'currency') {
    return (
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4" role="alert">
        <p className="text-sm font-bold text-amber-800">Your account uses {accountCurrency}</p>
        <p className="mt-1 text-xs leading-relaxed text-amber-800/90">
          These prices were entered in {currencyCode}. Saving keeps the numbers as they are and shows them in{' '}
          {accountCurrency} — prices aren’t converted.
        </p>
        <div className="mt-4 space-y-2">
          <button type="button" onClick={() => reviewOrSave(snapshot, conflicts)} className={buttonClass}>
            Save anyway
          </button>
          <button type="button" onClick={() => setStep('idle')} className={secondaryClass}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  if (step === 'review') {
    return (
      <div className="mt-5 rounded-xl border border-border bg-surface p-4">
        <p className="text-sm font-bold text-text">You have a saved price for these</p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          These ingredients are saved with a different price. The recipe will use your saved price unless you update it.
          Updating changes every recipe that uses that ingredient.
        </p>
        <ul className="mt-3 space-y-2">
          {conflicts.map((item) => (
            <li key={item.libraryId}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={updateIds.includes(item.libraryId)}
                  onChange={() => toggleUpdate(item.libraryId)}
                  className="h-4 w-4 accent-[var(--color-primary)]"
                />
                <span>
                  Update <strong>{item.name}</strong> to the price entered here
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-2">
          <button type="button" onClick={() => runSave(snapshot, updateIds)} className={buttonClass}>
            Save recipe
          </button>
          <button type="button" onClick={() => setStep('idle')} className={secondaryClass}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const busy = step === 'checking' || step === 'saving';
  return (
    <div className="mt-5 rounded-xl bg-primary/5 p-4">
      {canSave && priceless(dish) ? (
        <div className="mb-3"><CheckField label={`Save ${suggested(dish)} as my price`} checked={takeSuggested} onChange={setTakeSuggested} hint="Leave this off to save without a price." /></div>
      ) : null}
      <button type="button" onClick={handleSave} disabled={!canSave || busy} className={buttonClass}>
        {step === 'checking' ? 'Checking…' : step === 'saving' ? 'Saving…' : editing ? 'Save changes' : 'Save recipe'}
      </button>
      {step === 'error' && message ? (
        <p className="mt-3 text-xs font-semibold text-red-600" role="alert">{message}</p>
      ) : canSave && !editing ? null : (
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">
          {canSave
            ? 'Updates this recipe on the web and in the CostMyDish app.'
            : cantSaveHint ?? 'Fill in the yield and every ingredient’s name, price, quantities and units to save.'}
        </p>
      )}
      {canSave && unfinishedCount > 0 && step !== 'error' ? (
        <p className="mt-2 text-xs font-semibold leading-relaxed text-amber-700">
          {unfinishedCount === 1 ? '1 unfinished ingredient isn’t' : `${unfinishedCount} unfinished ingredients aren’t`} costed yet
          and won’t be saved. You can add {unfinishedCount === 1 ? 'it' : 'them'} to the recipe later.
        </p>
      ) : null}
    </div>
  );
}
