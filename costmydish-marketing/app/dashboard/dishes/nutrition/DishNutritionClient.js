'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { NutritionLabelForm } from '@/components/NutritionLabelForm';
import { CalculatorLayout, finishedGrams, IngredientCheck, NutritionResult, PortionFields, useNutrition } from '@/components/NutritionParts';
import { ToolShell, useToolTracking } from '@/components/ToolKit';
import { TryAmounts } from '@/components/TryAmounts';
import { track } from '@/lib/analytics';
import { DashboardError, isBusinessTier, loadDish, loadTier } from '@/lib/dashboard-data';
import { hasOtherLabel, loadDishNutrition, saveDishNutrition } from '@/lib/dish-nutrition-store';
import { flatRows } from '@/lib/made-recipes';
import { portions } from '@/lib/nutrition';
import { readLabelForm } from '@/lib/nutrition-form';
import { linesFromDish, nutritionRecord, nutritionStart } from '@/lib/nutrition-recipe';
import { dropWork, readWork, SAVE_KEY, workForDish } from '@/lib/pending-nutrition';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { readNumber } from '@/lib/tool-number';
import { amountsParam } from '@/lib/try-amounts';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody, secondaryButtonClass, UpgradePrompt, unitWord, yieldText } from '../../ui';

const noticeClass = 'mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900';

/** saveNutrition: where it is kept · saveAmounts(changes): keeps tried amounts; without it they open in the dish form · above: ({ leave }) => what shows over the numbers; leave(next) saves first, then goes on. */
export function DishNutrition({ user, dish, loaded, work, onReload, wantsLabel, appStoreHref, playStoreHref, saveNutrition = saveDishNutrition, saveAmounts, above }) {
  const router = useRouter();
  const { markUsed, event } = useToolTracking('dish-nutrition', 'Dish nutrition');
  const [start] = useState(() => nutritionStart(dish, loaded ?? {}, work));
  const [values, setValues] = useState(start.values);
  // What the database holds; comparing with it tells whether there is something to save
  const [stored, setStored] = useState({ record: loaded?.record ?? null, rows: loaded?.rows ?? [], values: work ? null : start.values });
  const [state, setState] = useState('');
  // The label is optional: it opens for a dish that has one, or when the person came for it
  const [labelOpen, setLabelOpen] = useState(Boolean(wantsLabel || work || loaded?.record?.label_made_at));
  // Deleted from the Library
  const removed = flatRows(dish.recipe_ingredients).filter((row) => !row.ingredient).length;
  const recipeLines = useMemo(() => linesFromDish(dish), [dish]);
  const nutrition = useNutrition(recipeLines, values.choices);
  const { lines, counted, open, off, totals } = nutrition;
  const finished = finishedGrams(values.finished, values.finishedUnit);
  const parts = portions(totals, { servings: readNumber(values.servings, { allowZero: false, max: 100000 }), finished });
  const { main } = dish.cost;
  const word = unitWord(main.unitName, main.unitLabel);
  const dirty = JSON.stringify(values) !== JSON.stringify(stored.values);
  const loading = lines.some((line) => line.state === 'loading');
  const locked = Boolean(loaded && !loaded.everyLabel && loaded.otherLabel && !stored.record?.label_made_at);

  // A changed food, weight or serving count needs a new look at the label
  const change = (patch) => setValues((before) => ({ ...before, ...patch, label: { ...before.label, confirmed: false, addedConfirmed: false } }));
  const setChoice = (key, choice) => setValues((before) => ({ ...before, choices: { ...before.choices, [key]: choice }, label: { ...before.label, confirmed: false, addedConfirmed: false } }));

  useEffect(() => {
    if (!dirty || !loaded) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, loaded]);

  const unsettled = open.map((line) => line.name);
  async function save() {
    if (state === 'saving' || !loaded) return false;
    setState('saving');
    const { label, layout } = readLabelForm(values.label, { parts, open: unsettled });
    const printed = locked || !label ? null : { ...label, layout };
    const { rows, all, next } = nutritionRecord(dish, { values, lines, finished, printed, savedRows: stored.rows, record: stored.record, made: true });
    try {
      await saveNutrition({ userId: user.id, dishId: dish.id, rows, all, next });
      setStored({ record: next, rows: all, values });
      if (work) dropWork(SAVE_KEY);
      setState('saved');
      return true;
    } catch {
      setState('failed');
      return false;
    }
  }
  // While foods are still being looked up there is nothing to save yet, and leaving loses nothing that was typed
  const leave = async (next) => { if (!loaded || !dirty || loading || await save()) next(); };

  async function useAmounts(changes) {
    track('nutrition_amounts_used', { changed_count: changes.length, unpriced: Boolean(dish.light) });
    // The food choices are saved first; when that fails nothing moves, so the person can try again
    if (loaded && dirty && !loading && !(await save())) throw new Error('not saved');
    if (saveAmounts) await saveAmounts(changes);
    else router.push(`/dashboard/dishes/edit?id=${dish.id}&amounts=${encodeURIComponent(amountsParam(changes))}`);
  }

  const saveRow = loaded ? (
    <div className="mt-4 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" onClick={save} disabled={state === 'saving' || loading || (Boolean(stored.record) && !dirty)} className={secondaryButtonClass}>{state === 'saving' ? 'Saving…' : 'Save nutrition'}</button>
        <span role="status" className="text-xs text-text-secondary">{state === 'saving' || state === 'failed' ? '' : stored.record ? (dirty ? 'Changes not saved yet' : dish.light ? 'Saved' : 'Saved with this recipe') : 'Not saved yet'}</span>
      </div>
      {state === 'failed' ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">This wasn’t saved. The numbers here still work. Try saving again.</p> : null}
      {dish.light ? null : <p className="mt-2 text-xs text-text-secondary">The food you pick for an ingredient is used in all your recipes.</p>}
    </div>
  ) : null;

  return (
    <>
      {!loaded ? (
        <div role="alert" className={noticeClass} data-testid="nutrition-offline">
          Couldn’t load your saved nutrition choices. You can still see the numbers and print a label now, but it won’t be saved.{' '}
          <button type="button" onClick={onReload} className="font-semibold underline">Try again</button>
        </div>
      ) : null}
      {work ? <p role="status" className="mb-4 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary-dark">We brought your food choices from the calculator. Save to keep them with this recipe.</p> : null}
      {start.changed && !stored.values?.label.confirmed ? (
        <div role="alert" className={noticeClass} data-testid="nutrition-changed">
          <p className="font-bold">Your recipe changed. Check the nutrition label again.</p>
          {start.changes.length ? <ul className="mt-1 list-disc pl-5">{start.changes.map((text) => <li key={text}>{text}</li>)}</ul> : null}
          <p className="mt-1">The numbers below are already worked out again.{start.clearedTyped ? ' Numbers you had typed on the label were for the old recipe, so we cleared them.' : ''}</p>
        </div>
      ) : null}
      {removed ? (
        <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="nutrition-missing">
          <p className="font-bold">These numbers miss part of the recipe</p>
          <p className="mt-1">{removed === 1 ? 'One ingredient was' : `${removed} ingredients were`} deleted from your ingredients.</p>
          <Link href={`/dashboard/dishes/edit?id=${dish.id}`} className="inline-flex min-h-11 items-center font-semibold underline">Edit the recipe</Link>
        </div>
      ) : null}
      {above?.({ leave, busy: state === 'saving' })}
      <ToolShell title="Nutrition of this recipe" onUse={markUsed}>
        <CalculatorLayout
          input={
            <PortionFields
              servings={values.servings}
              onServings={(servings) => change({ servings })}
              servingsHint={dish.light ? 'How many people or pieces this recipe makes.' : `The recipe makes ${yieldText(main.quantity, main.unitName, main.unitLabel)}. ${['whole dish', 'dozen', 'box', 'pack'].includes(word) ? 'Type how many people or pieces that is.' : word === 'serving' ? 'Change this if you serve bigger or smaller portions.' : `One serving is one ${word}, unless you change this.`}`}
              finished={values.finished}
              onFinished={(value) => change({ finished: value })}
              unit={values.finishedUnit}
              onUnit={(finishedUnit) => change({ finishedUnit })}
            />
          }
          result={<>
            <NutritionResult parts={parts} open={open} off={off} finished={finished} counted={counted.length} />
            {saveRow}
          </>}
          check={<IngredientCheck state={nutrition} onChoice={setChoice} />}
        />
        {counted.length ? (
          <details className="mt-6 rounded-2xl border border-border bg-surface-alt px-4" data-testid="try-amounts">
            <summary className="flex min-h-12 cursor-pointer items-center font-bold text-primary">Try other amounts to hit a protein or calorie goal</summary>
            <TryAmounts
              nutrition={nutrition}
              servings={readNumber(values.servings, { allowZero: false, max: 100000 })}
              complete={!open.length && !removed}
              onUse={dish.recipe_ingredients?.some((row) => row.ingredient?.made) ? null : useAmounts}
              useText={saveAmounts ? 'Save these amounts' : 'Use in my recipe'}
              useHint={dish.recipe_ingredients?.some((row) => row.ingredient?.made) ? 'Some of these are inside another recipe of yours. To keep new amounts, change them there or in this recipe.' : saveAmounts ? 'Changes your recipe. Check its label again after this.' : 'Opens the recipe with these amounts, so you see the new cost before you save.'}
            />
          </details>
        ) : null}
      </ToolShell>
      <section className="mt-6" aria-label="Nutrition Facts label">
        {locked ? (
          <UpgradePrompt
            title={`A nutrition label for this ${dish.light ? 'recipe' : 'dish'} too`}
            message={PAID_FEATURE_COPY.nutritionLabel}
            upgradeHref={upgradePathFor('nutritionLabel')}
            reason="nutritionLabel"
            source={dish.light ? 'unpriced_nutrition' : 'dish_nutrition'}
            billingEnabled={WEB_BILLING_ENABLED}
            appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref}
            playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref}
          />
        ) : !labelOpen ? (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-border bg-surface p-4" data-testid="label-offer">
            <div className="min-w-0">
              <h2 className="font-bold text-text">Nutrition Facts label (optional)</h2>
              <p className="mt-0.5 text-sm text-text-secondary">For packs that need one. You add the serving size, check the numbers and print.</p>
            </div>
            <button type="button" className={secondaryButtonClass} onClick={() => setLabelOpen(true)}>Make the label</button>
          </div>
        ) : (
          <ToolShell title="Nutrition Facts label" onUse={markUsed}>
            <NutritionLabelForm
              user={user}
              values={values.label}
              onChange={(label) => setValues((before) => ({ ...before, label }))}
              totals={totals}
              parts={parts}
              finished={finished}
              open={unsettled}
              off={[...off.map((line) => line.name), ...(removed ? ['ingredients deleted from your ingredients'] : [])]}
              name={dish.name}
              event={event}
              onPrint={() => { if (loaded && (dirty || !stored.record?.label_made_at)) save(); }}
              status={<p className="mt-3 text-xs text-text-secondary">{loaded ? 'Printing also saves the label. To put it on your food label, choose the 4 × 6 in sheet there.' : 'This label won’t be saved.'}</p>}
            />
          </ToolShell>
        )}
      </section>
    </>
  );
}

export function DishNutritionClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const params = useSearchParams();
  const id = params.get('id');
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setError(null);
    setState(null);
    if (!id) {
      setError('not_found');
      return;
    }
    try {
      const dish = await loadDish(id);
      // Without the saved choices the numbers and the label still work
      const loaded = await Promise.all([loadDishNutrition(dish), loadTier(user.id), hasOtherLabel(dish.id)])
        .then(([saved, tier, otherLabel]) => ({ ...saved, everyLabel: isBusinessTier(tier), otherLabel }), () => null);
      const work = loaded && !loaded.record ? workForDish(readWork(SAVE_KEY), linesFromDish(dish)) : null;
      setState({ dish, loaded, work, key: Date.now() });
    } catch (loadError) {
      setError(loadError instanceof DashboardError ? loadError.code : 'failed');
    }
  }, [id, user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  return (
    <PageBody>
      <Link href={id ? `/dashboard/dishes/view?id=${id}` : '/dashboard/dishes'} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to recipe</Link>
      <h1 className="mt-1 text-2xl font-extrabold text-text [overflow-wrap:anywhere] sm:text-3xl">{state ? `Nutrition of ${state.dish.name}` : 'Nutrition'}</h1>
      <p className="mt-1 text-sm text-text-secondary">Worked out from your recipe with USDA food data. Check the foods, then make a label if you need one.</p>
      <div className="mt-6">
        {error === 'not_found' ? <ErrorState message="This recipe doesn’t exist or was deleted." />
          : error ? <ErrorState message="Couldn’t load this recipe." onRetry={refresh} />
            : !state ? <ListSkeleton rows={4} />
              : <DishNutrition key={state.key} user={user} dish={state.dish} loaded={state.loaded} work={state.work} onReload={refresh} wantsLabel={params.has('label')} appStoreHref={appStoreHref} playStoreHref={playStoreHref} />}
      </div>
    </PageBody>
  );
}
