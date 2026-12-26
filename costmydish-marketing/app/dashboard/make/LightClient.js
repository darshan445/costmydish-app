'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RecipeInput } from '@/components/NutritionTools';
import { ToolShell } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { countDishes, isBusinessTier, loadAccountCurrency, loadTier } from '@/lib/dashboard-data';
import { saveDishDraft } from '@/lib/dish-draft';
import { loadLabelSettings } from '@/lib/dish-label-store';
import { hasOtherLabel } from '@/lib/dish-nutrition-store';
import { emptyLightRow, lightDish, lightProblem, lightToForm, lightWithAmounts, tidyLightRows } from '@/lib/light-recipe';
import { deleteLightRecipe, LightLimitError, loadLightRecipe, loadLightRecipes, saveLightLabel, saveLightNutrition, saveLightRecipe } from '@/lib/light-store';
import { dropLocalDraft, readLocalDraft, writeLocalDraft } from '@/lib/local-draft';
import { DISH_FEATURES, newDishHref } from '@/lib/make-features';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, planLimits, unpricedFull, upgradePathFor } from '@/lib/plans';
import { startUnits } from '@/lib/unit-system';
import { useDashboardUser } from '../DashboardGate';
import { DishLabel } from '../dishes/label/DishLabelClient';
import { DishNutrition } from '../dishes/nutrition/DishNutritionClient';
import { ConfirmDialog, ErrorState, ListSkeleton, PageBody, UpgradePrompt, primaryButtonClass, secondaryButtonClass } from '../ui';

const KINDS = {
  label: {
    list: '/dashboard/labels', listName: 'labels', edit: '/dashboard/labels/edit', title: (name) => `Label for ${name}`, newTitle: 'New food label', next: 'Next: the label',
    text: 'Filled in from your ingredients. Check it, add what’s missing, then print.', free: ['/food-label-maker', 'Make a label without saving it'],
  },
  nutrition: {
    list: '/dashboard/nutrition', listName: 'nutrition', edit: '/dashboard/nutrition/edit', title: (name) => `Nutrition of ${name}`, newTitle: 'New nutrition facts', next: 'Next: the nutrition',
    text: 'Worked out from your ingredients with USDA food data. Check the foods, then make a label if you need one.', free: ['/recipe-nutrition-calculator', 'See the nutrition without saving it'],
  },
};
const OTHER = { label: ['/dashboard/nutrition/edit', 'See its nutrition'], nutrition: ['/dashboard/labels/edit', 'Make a food label'] };

const blank = (unit) => ({ name: '', rows: [emptyLightRow(unit), emptyLightRow(unit), emptyLightRow(unit)] });

/** The unit new amounts start in: ounces for an imperial account. */
const startUnit = (userId) => loadAccountCurrency(userId).then(({ unitSystem }) => startUnits(unitSystem)[1], () => 'g');

/** Name, ingredients and amounts. recipe: the saved one, or null for a new one, which is kept in this browser until it is saved. */
function RecipeForm({ user, recipe, unit, button, onSaved, onCancel }) {
  const [work, setWork] = useState(() => recipe ?? readLocalDraft('light', user.id) ?? blank(unit));
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  function set(patch) {
    const next = { ...work, ...patch };
    setWork(next);
    setProblem('');
    if (!recipe) writeLocalDraft('light', user.id, next);
  }
  async function save() {
    const missing = lightProblem(work);
    if (missing) { setProblem(missing); return; }
    setSaving(true);
    try {
      const id = await saveLightRecipe({ id: recipe?.id, name: work.name, rows: work.rows });
      if (!recipe) dropLocalDraft('light', user.id);
      onSaved(id);
    } catch (error) {
      setSaving(false);
      setProblem(error instanceof LightLimitError ? `Your plan has no room for another recipe. ${PAID_FEATURE_COPY.unpriced}` : 'This wasn’t saved. What you typed is still here. Please try again.');
    }
  }
  return (
    <div className="mx-auto max-w-2xl">
      <ToolShell title="What’s in it?">
        <RecipeInput state={{ work, set, unit }} />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={saving} className={primaryButtonClass}>{saving ? 'Saving…' : button}</button>
          {onCancel ? <button type="button" onClick={onCancel} disabled={saving} className={secondaryButtonClass}>Cancel</button> : null}
        </div>
        {problem ? <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{problem}</p> : null}
        <p className="mt-3 text-xs text-text-secondary">No prices needed. You can add them later to see what it costs.</p>
      </ToolShell>
    </div>
  );
}

/** The plan is full: said before anything is typed. */
function LimitReached({ kind, tier, appStoreHref, playStoreHref }) {
  const [href, text] = KINDS[kind].free;
  const plan = planLimits(tier);
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <UpgradePrompt
        title={plan.unpriced == null ? `Your ${plan.name} plan holds ${plan.dishes} recipes` : `Your plan keeps ${plan.unpriced} recipes without prices`}
        message={PAID_FEATURE_COPY.unpriced}
        upgradeHref={upgradePathFor('unpriced')}
        reason="unpriced"
        source={`unpriced_${kind}`}
        billingEnabled={WEB_BILLING_ENABLED}
        appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
        playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
      />
      <p className="text-sm text-text-secondary">{plan.unpriced == null ? 'You can also delete one you don’t need, or make a label for a recipe you saved.' : 'You can also delete one you don’t need, or add prices to one to see what it costs.'}</p>
      <Link href={href} className={secondaryButtonClass}>{text}</Link>
    </div>
  );
}

/** What can be done with the recipe, over its label or nutrition. */
function RecipeBar({ kind, recipe, busy, leave, onEdit, onPrices, onDelete }) {
  const router = useRouter();
  const [otherHref, otherText] = OTHER[kind];
  const count = recipe.rows.length;
  return (
    <section className="mb-4 rounded-2xl border border-border bg-surface p-4" aria-label="Your recipe" data-testid="light-bar">
      <p className="text-sm text-text"><strong>{count === 1 ? '1 ingredient' : `${count} ingredients`}</strong> · No prices yet</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => leave(onPrices)} className={primaryButtonClass}>Add prices to see what it costs</button>
        <button type="button" disabled={busy} onClick={() => leave(onEdit)} className={secondaryButtonClass}>Change ingredients</button>
        <button type="button" disabled={busy} onClick={() => leave(() => router.push(`${otherHref}?id=${recipe.id}`))} className={secondaryButtonClass}>{otherText}</button>
        <button type="button" disabled={busy} onClick={onDelete} className="min-h-11 px-2 text-sm font-semibold text-text-secondary underline hover:text-red-600">Delete</button>
      </div>
    </section>
  );
}

function DeleteRecipe({ recipe, onClose, onDeleted }) {
  const [state, setState] = useState('');
  async function remove() {
    setState('busy');
    try {
      await deleteLightRecipe(recipe.id);
      onDeleted();
    } catch {
      setState('Couldn’t delete it. Please try again.');
    }
  }
  return <ConfirmDialog title={`Delete ${recipe.name}?`} message="Its ingredients, food label and nutrition are deleted too. This can’t be undone." confirmLabel="Delete" busy={state === 'busy'} error={state === 'busy' ? '' : state} onConfirm={remove} onClose={onClose} />;
}

/** A label or nutrition facts for a recipe without prices. kind: 'label' | 'nutrition'. No id in the address: a new recipe. */
export function LightClient({ kind, appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('id');
  const page = KINDS[kind];
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    setError(null);
    setState(null);
    setEditing(false);
    try {
      if (!id) {
        const [recipes, dishes, tier, unit] = await Promise.all([loadLightRecipes(), countDishes(), loadTier(user.id), startUnit(user.id)]);
        setState({ fresh: true, tier, unit, full: unpricedFull(tier, { dishes, unpriced: recipes.length }) });
        return;
      }
      const recipe = await loadLightRecipe(id);
      if (!recipe) { setError('not_found'); return; }
      // It has prices now: the dish has the label and the nutrition
      if (recipe.dish_id) { router.replace(DISH_FEATURES[kind].href(recipe.dish_id)); return; }
      const [settings, tier, otherLabel, unit] = await Promise.all([loadLabelSettings(user.id), loadTier(user.id), hasOtherLabel(id), startUnit(user.id)]);
      setState({ recipe, unit, dish: lightDish(recipe), settings, everyLabel: isBusinessTier(tier), otherLabel, key: Date.now() });
    } catch {
      setError('failed');
    }
  }, [id, user.id, kind, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  async function addPrices() {
    const [current, currency] = await Promise.all([loadLightRecipe(id).catch(() => state.recipe), loadAccountCurrency(user.id).catch(() => ({ code: '' }))]);
    saveDishDraft(lightToForm(current ?? state.recipe), currency.code, page.edit);
    track('unpriced_recipe_prices_opened', { from: kind });
    router.push(newDishHref(kind, { recipeId: id }));
  }

  async function saveAmounts(changes) {
    const current = await loadLightRecipe(id);
    await saveLightRecipe({ id, name: current.name, rows: lightWithAmounts(current, changes) });
    await refresh();
  }

  const recipe = state?.recipe;
  const above = recipe ? ({ leave, busy }) => <RecipeBar kind={kind} recipe={recipe} busy={busy} leave={leave} onEdit={() => setEditing(true)} onPrices={addPrices} onDelete={() => setDeleting(true)} /> : undefined;
  return (
    <PageBody>
      <Link href={page.list} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to {page.listName}</Link>
      <h1 className="mt-1 text-2xl font-extrabold text-text [overflow-wrap:anywhere] sm:text-3xl">{recipe ? page.title(recipe.name) : page.newTitle}</h1>
      <p className="mt-1 text-sm text-text-secondary">{recipe ? page.text : 'First the ingredients and how much of each. You don’t need prices.'}</p>
      <div className="mt-6">
        {error === 'not_found' ? <ErrorState message="This recipe doesn’t exist or was deleted." />
          : error ? <ErrorState message="Couldn’t load this." onRetry={refresh} />
            : !state ? <ListSkeleton rows={4} />
              : state.fresh ? (
                state.full ? <LimitReached kind={kind} tier={state.tier} appStoreHref={appStoreHref} playStoreHref={playStoreHref} />
                  : <RecipeForm user={user} unit={state.unit} recipe={null} button={page.next} onSaved={(newId) => router.replace(`${page.edit}?id=${newId}`)} />
              ) : editing ? <RecipeForm user={user} unit={state.unit} recipe={{ id, name: recipe.name, rows: tidyLightRows(recipe.rows) }} button="Save changes" onSaved={refresh} onCancel={refresh} />
                : kind === 'label' ? (
                  <DishLabel
                    key={state.key} user={user} dish={state.dish} onReload={refresh} saveLabel={saveLightLabel} above={above}
                    loaded={{ record: recipe.label, madeOf: recipe.label?.madeOf ?? {}, settings: state.settings }}
                    nutrition={{ record: recipe.nutrition?.record ?? null, rows: recipe.nutrition?.rows ?? [] }}
                  />
                ) : (
                  <DishNutrition
                    key={state.key} user={user} dish={state.dish} work={null} onReload={refresh} saveNutrition={saveLightNutrition} saveAmounts={saveAmounts} above={above}
                    loaded={{ record: recipe.nutrition?.record ?? null, rows: recipe.nutrition?.rows ?? [], everyLabel: state.everyLabel, otherLabel: state.otherLabel }}
                    wantsLabel={params.has('label')} appStoreHref={appStoreHref} playStoreHref={playStoreHref}
                  />
                )}
      </div>
      {deleting ? <DeleteRecipe recipe={recipe} onClose={() => setDeleting(false)} onDeleted={() => router.replace(page.list)} /> : null}
    </PageBody>
  );
}
