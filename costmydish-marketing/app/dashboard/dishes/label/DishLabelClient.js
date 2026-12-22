'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { LabelForm } from '@/components/FoodLabelMaker';
import { useToolTracking } from '@/components/ToolKit';
import { DashboardError, loadDish } from '@/lib/dashboard-data';
import { labelRecord, labelStart } from '@/lib/dish-label';
import { LabelTooLongError, loadDishLabel, loadLabelSettings, saveDishLabel } from '@/lib/dish-label-store';
import { currentLabel, loadDishNutrition, nutritionState } from '@/lib/dish-nutrition-store';
import { readLeftovers } from '@/lib/wizard-draft';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody, secondaryButtonClass } from '../../ui';

const names = (rows) => rows.map((row) => row.name || row.text).filter(Boolean).join(', ');

/** Things the label can't know about: they have to be sorted out in the dish or on the label itself. */
function MissingIngredients({ dishId, removed, leftovers }) {
  if (!removed && !leftovers.length) return null;
  return (
    <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="label-missing">
      <p className="font-bold">This label may be missing ingredients</p>
      {leftovers.length ? <p className="mt-1">Not finished in the dish yet: {names(leftovers)}. <Link href={`/dashboard/dishes/edit?id=${dishId}`} className="font-semibold underline">Finish the dish</Link> or add {leftovers.length === 1 ? 'it' : 'them'} below.</p> : null}
      {removed ? <p className="mt-1">{removed === 1 ? 'One ingredient of this dish was' : `${removed} ingredients of this dish were`} deleted from your Library. Add {removed === 1 ? 'it' : 'them'} below.</p> : null}
    </div>
  );
}

function RecipeChanged({ changes }) {
  return (
    <div role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="recipe-changed">
      <p className="font-bold">Your recipe changed. Check this label again.</p>
      {changes.length ? <ul className="mt-1 list-disc pl-5">{changes.map((change) => <li key={change}>{change}</li>)}</ul> : null}
      <p className="mt-1">Look over the ingredients, weights and allergens, then tick that you checked them.</p>
    </div>
  );
}

/** What the label form shows about the dish's Nutrition Facts panel. loaded: null when it couldn't be loaded. */
function nutritionPart(dish, loaded) {
  const href = `/dashboard/dishes/nutrition?id=${dish.id}`;
  if (!loaded) return { href, action: 'Open nutrition', text: 'Couldn’t load the nutrition label, so this label has no Nutrition Facts panel.' };
  const label = currentLabel(dish, loaded);
  if (label) return { href, label };
  if (nutritionState(dish, loaded) === 'changed') return { href, action: 'Check the nutrition label', text: 'Your recipe changed since you checked the nutrition label, so it isn’t added here.' };
  return { href, action: 'Make a nutrition label', text: 'This label has no Nutrition Facts panel. You can make one for this dish and add it to the 4 × 6 in label.' };
}

function DishLabel({ user, dish, loaded, nutrition, onReload }) {
  const { markUsed, event } = useToolTracking('dish-label', 'Dish label');
  const [start] = useState(() => labelStart(dish, loaded ?? {}));
  const [values, setValues] = useState(start.values);
  const [stored, setStored] = useState(() => labelRecord(dish, start.values));
  const [hasSaved, setHasSaved] = useState(Boolean(loaded?.record));
  const [state, setState] = useState('');
  const [leftovers] = useState(() => { const left = readLeftovers(user.id, dish.id); return [...left.ingredients, ...left.unread]; });
  const dirty = JSON.stringify(labelRecord(dish, values)) !== JSON.stringify(stored);

  useEffect(() => {
    if (!dirty || !loaded) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, loaded]);

  async function save(current) {
    if (state === 'saving') return;
    setState('saving');
    try {
      setStored(await saveDishLabel({ userId: user.id, dish, values: current, before: stored }));
      setHasSaved(true);
      setState('saved');
    } catch (error) {
      setState(error instanceof LabelTooLongError ? 'long' : 'failed');
    }
  }

  const status = loaded ? (
    <div className="mt-4 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" onClick={() => save(values)} disabled={state === 'saving' || (hasSaved && !dirty)} className={secondaryButtonClass}>{state === 'saving' ? 'Saving…' : 'Save label'}</button>
        <span role="status" className="text-xs text-text-secondary">{['saving', 'failed', 'long'].includes(state) ? '' : dirty ? 'Changes not saved yet' : hasSaved ? 'Saved with this dish' : 'Printing saves it too'}</span>
      </div>
      {state === 'long' ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">This label has too much text to save. Shorten “Made of” on the ingredients you added here. You can still print it.</p> : null}
      {state === 'failed' ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Your label wasn’t saved. You can still print it. Try saving again.</p> : null}
      <p className="mt-2 text-xs text-text-secondary">Your business details are used on new labels too. Pick the date again for each batch.</p>
    </div>
  ) : null;

  return (
    <>
      {!loaded ? (
        <div role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="label-offline">
          Couldn’t load your saved label details. You can make and print a label now, but it won’t be saved.{' '}
          <button type="button" onClick={onReload} className="font-semibold underline">Try again</button>
        </div>
      ) : null}
      {start.changed && !(hasSaved && stored.confirmed) ? <RecipeChanged changes={start.changes} /> : null}
      <MissingIngredients dishId={dish.id} removed={start.removed} leftovers={leftovers} />
      <LabelForm
        start={start.values}
        markUsed={markUsed}
        event={event}
        dish={{ onChange: setValues, onPrint: (current) => { if (loaded && (dirty || !hasSaved)) save(current); }, status, nutrition: nutritionPart(dish, nutrition) }}
      />
    </>
  );
}

export function DishLabelClient() {
  const user = useDashboardUser();
  const id = useSearchParams().get('id');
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
      // Without the saved details the label can still be made and printed
      const [loaded, nutrition] = await Promise.all([
        Promise.all([loadDishLabel(dish), loadLabelSettings(user.id)]).then(([label, settings]) => ({ ...label, settings }), () => null),
        loadDishNutrition(dish).catch(() => null),
      ]);
      setState({ dish, loaded, nutrition, key: Date.now() });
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
      <Link href={id ? `/dashboard/dishes/view?id=${id}` : '/dashboard/dishes'} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to dish</Link>
      <h1 className="mt-1 text-2xl font-extrabold text-text [overflow-wrap:anywhere] sm:text-3xl">{state ? `Label for ${state.dish.name}` : 'Food label'}</h1>
      <p className="mt-1 text-sm text-text-secondary">Filled in from your recipe. Check it, add what’s missing, then print.</p>
      <div className="mt-6">
        {error === 'not_found' ? <ErrorState message="This dish doesn’t exist or was deleted." />
          : error ? <ErrorState message="Couldn’t load this dish." onRetry={refresh} />
            : !state ? <ListSkeleton rows={4} />
              : <DishLabel key={state.key} user={user} dish={state.dish} loaded={state.loaded} nutrition={state.nutrition} onReload={refresh} />}
      </div>
    </PageBody>
  );
}
