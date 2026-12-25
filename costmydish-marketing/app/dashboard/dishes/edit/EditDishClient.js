'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FoodCostCalculator } from '@/components/FoodCostCalculator';
import { SaveDishPanel } from '@/components/SaveDishPanel';
import { DashboardError, loadAccountCurrency, loadDish, loadDishes, loadLibrary } from '@/lib/dashboard-data';
import { typedAmount, usedQuantity } from '@/lib/dish-rows';
import { loadHourlyRate } from '@/lib/extra-costs';
import { EMPTY_EXTRAS, hasExtras, profitGoal } from '@/lib/full-cost';
import { applyAmounts, readAmountsParam } from '@/lib/try-amounts';
import { libraryRowFields } from '@/lib/library-match';
import { recipeChoices } from '@/lib/made-recipes';
import { loadPackaging } from '@/lib/packaging-store';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody } from '../../ui';

/** A saved dish in the calculator's start shape, plus the extra selling formats to keep. */
function toEditorDish(dish, amounts = []) {
  const [main, ...others] = dish.cost.formats;
  const rows = applyAmounts((dish.recipe_ingredients ?? []).filter((row) => row.ingredient), amounts, (row) => ({ id: row.ingredient.id, unit: row.unit, qty: Number(row.quantity) }), (row, quantity) => ({ ...row, quantity, notes: null }));
  return {
    initial: {
      name: dish.name,
      yieldQty: main ? String(main.quantity) : '1',
      yieldUnit: main?.unitName ?? 'piece',
      targetPercent: String(dish.cost.target),
      sellingPrice: main?.price != null ? String(main.price) : '',
      ...(dish.extras ? { extras: dish.extras } : {}),
      ingredients: rows.map((row) => {
        // As it was typed: 3 cups, not the 360 g it is saved as
        const typed = typedAmount({ ...row, name: row.ingredient.name });
        return {
          ...libraryRowFields(row.ingredient),
          useQty: typed?.text ?? usedQuantity(row.quantity, row.unit),
          useUnit: typed?.unit ?? row.unit,
        };
      }),
    },
    extraFormats: others.map((format) => ({ unitName: format.unitName, unitQuantity: format.quantity, sellingPrice: format.price })),
    droppedCount: (dish.recipe_ingredients ?? []).filter((row) => !row.ingredient).length,
  };
}

export function EditDishClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const params = useSearchParams();
  const id = params.get('id');
  // Amounts tried on the nutrition page: filled in here, saved by the person
  const amounts = params.get('amounts');
  const [state, setState] = useState(null);
  const [library, setLibrary] = useState([]);
  // null until they are loaded; the form works without them
  const [dishes, setDishes] = useState(null);
  const [packaging, setPackaging] = useState([]);
  const unitSystem = state?.currency.unitSystem;
  const recipes = useMemo(() => dishes && recipeChoices(dishes, { self: id, unitSystem }), [dishes, id, unitSystem]);
  const [error, setError] = useState(null);
  const [panelKey, setPanelKey] = useState(0);

  const reloadLibrary = useCallback(async () => {
    loadDishes().then(setDishes, () => {});
    loadPackaging().then(setPackaging, () => {});
    try {
      setLibrary((await loadLibrary(user.id)).items);
    } catch {
      // Suggestions are optional; saving still matches the Library by name
    }
  }, [user.id]);

  const refresh = useCallback(async () => {
    setError(null);
    if (!id) {
      setError('not_found');
      return;
    }
    try {
      const [dish, currency, labourRate] = await Promise.all([loadDish(id), loadAccountCurrency(user.id), loadHourlyRate(user.id), reloadLibrary()]);
      setState({ dish, currency, savedExtras: dish.extras, startExtras: { ...EMPTY_EXTRAS, labourRate }, ...toEditorDish(dish, readAmountsParam(amounts)), tried: Boolean(amounts) });
    } catch (loadError) {
      setError(loadError instanceof DashboardError ? loadError.code : 'failed');
    }
  }, [id, amounts, user.id, reloadLibrary]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const backHref = id ? `/dashboard/dishes/view?id=${id}` : '/dashboard/dishes';

  return (
    <PageBody>
      <Link href={backHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">
        ← Back to recipe
      </Link>
      <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Edit recipe</h1>
      <p className="mt-1 text-sm text-text-secondary">Changes save to your account and show up in the app too.</p>

      <div className="mt-6">
        {error === 'not_found' ? (
          <ErrorState message="This recipe doesn’t exist or was deleted." />
        ) : error ? (
          <ErrorState message="Couldn’t load this recipe." onRetry={refresh} />
        ) : !state ? (
          <ListSkeleton rows={4} />
        ) : (
          <>
            {state.tried ? <p role="status" className="mb-4 rounded-xl bg-primary/5 px-4 py-3 text-sm text-primary-dark" data-testid="tried-amounts">We filled in the amounts you tried. Check the cost, then save.</p> : null}
            {state.extraFormats.length > 0 ? (
              <p className="mb-4 rounded-xl bg-primary/5 px-4 py-3 text-xs text-primary-dark">
                This recipe is also sold {state.extraFormats.length === 1 ? 'one other way' : `${state.extraFormats.length} other ways`}. Those prices stay as they are.
              </p>
            ) : null}
            {state.droppedCount > 0 ? (
              <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
                {state.droppedCount === 1 ? 'One ingredient was' : `${state.droppedCount} ingredients were`} deleted from your ingredients, so
                {state.droppedCount === 1 ? ' it isn’t' : ' they aren’t'} shown. Saving removes {state.droppedCount === 1 ? 'it' : 'them'} from this recipe.
              </p>
            ) : null}
            <FoodCostCalculator
              blank
              initial={state.initial}
              title={state.dish.name}
              currencyCode={state.currency.code}
              library={library}
              recipes={recipes}
              packaging={packaging}
              suggest={{ userId: user.id, currency: state.currency.code, unitSystem: state.currency.unitSystem }}
              fullCost={!state.dish.extrasFailed}
              startExtras={state.startExtras}
              renderSave={({ canSave, dish, saveSignal, onStep }) => (
                <SaveDishPanel
                  key={panelKey}
                  canSave={canSave}
                  dish={dish}
                  recipeId={state.dish.id}
                  extraFormats={state.extraFormats}
                  savedExtras={state.savedExtras}
                  usedIn={state.dish.usedIn}
                  startGoal={profitGoal(state.savedExtras)}
                  saveSignal={saveSignal}
                  onStep={onStep}
                  startRate={state.dish.extras?.labourRate || state.startExtras.labourRate}
                  onSaved={(savedId, dish) => {
                    setState((before) => ({ ...before, savedExtras: dish.extras && (hasExtras(dish.extras) || profitGoal(dish.extras)) ? dish.extras : null }));
                    reloadLibrary();
                  }}
                  onReset={() => setPanelKey((key) => key + 1)}
                  resetLabel="Keep editing"
                  appStoreHref={appStoreHref}
                  playStoreHref={playStoreHref}
                />
              )}
            />
          </>
        )}
      </div>
    </PageBody>
  );
}
