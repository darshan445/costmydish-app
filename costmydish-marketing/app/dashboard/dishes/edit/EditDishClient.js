'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { DishEditor } from '@/components/dish-editor/DishEditor';
import { SaveDishPanel } from '@/components/SaveDishPanel';
import { DashboardError, loadAccountCurrency, loadDish, loadLibrary } from '@/lib/dashboard-data';
import { withLibraryItem } from '@/lib/dish-rows';
import { libraryRowFields, nameKey } from '@/lib/library-match';
import { loadExtraCosts, loadHourlyRate, saveExtraCosts } from '@/lib/extra-costs';
import { costNote, fromOpenRows } from '@/lib/open-rows';
import { saveOpenRows } from '@/lib/open-rows-store';
import { noteSaved } from '@/lib/saved-notice';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody } from '../../ui';

/** A saved dish in the calculator's start shape, plus the extra selling formats to keep. */
function toEditorDish(dish, library) {
  const open = fromOpenRows(dish.open_rows);
  const [main, ...others] = dish.cost.formats;
  const rows = (dish.recipe_ingredients ?? []).filter((row) => row.ingredient);
  return {
    initial: {
      name: dish.name,
      yieldQty: main ? String(main.quantity) : '1',
      yieldUnit: main?.unitName ?? 'piece',
      targetPercent: String(dish.cost.target),
      sellingPrice: main?.price != null ? String(main.price) : '',
      ingredients: [
        ...rows.map((row) => ({
          ...libraryRowFields(row.ingredient),
          useQty: String(Number(row.quantity)),
          useUnit: row.unit,
        })),
        // Without a price from the user yet, unless their Library has one by now
        ...open.ingredients.map((row) => { const item = library.find((entry) => nameKey(entry.name) === nameKey(row.name)); return item ? withLibraryItem(row, item) : row; }),
      ],
      unread: open.unread,
      extras: dish.extras ?? undefined,
    },
    savedRowCount: rows.length,
    extraFormats: others.map((format) => ({ unitName: format.unitName, unitQuantity: format.quantity, sellingPrice: format.price })),
    droppedCount: (dish.recipe_ingredients ?? []).length - rows.length,
  };
}

export function EditDishClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const router = useRouter();
  const id = useSearchParams().get('id');
  const [state, setState] = useState(null);
  const [library, setLibrary] = useState([]);
  const [error, setError] = useState(null);
  const [plan, setPlan] = useState(null);

  const reloadLibrary = useCallback(async () => {
    try {
      const loaded = await loadLibrary(user.id);
      setLibrary(loaded.items);
      setPlan({ isFree: loaded.isFree, libraryCount: loaded.items.length });
      return loaded.items;
    } catch {
      // Suggestions are optional; saving still matches the Library by name
      return [];
    }
  }, [user.id]);

  const refresh = useCallback(async () => {
    setError(null);
    if (!id) {
      setError('not_found');
      return;
    }
    try {
      const [dish, currency, hourlyRate, items] = await Promise.all([loadDish(id), loadAccountCurrency(user.id), loadHourlyRate(user.id), reloadLibrary()]);
      // Saving without knowing them could lose them
      if (dish.openFailed) throw new DashboardError('failed', 'Couldn’t load this dish.');
      setState({ dish, currency, hourlyRate, extrasFailed: dish.extrasFailed, ...toEditorDish(dish, items) });
    } catch (loadError) {
      setError(loadError instanceof DashboardError ? loadError.code : 'failed');
    }
  }, [id, user.id, reloadLibrary]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  // Only the extra costs failed to load: fetch them again without losing edits elsewhere on the page
  async function retryExtras() {
    try {
      const extras = await loadExtraCosts(id);
      setState((current) => ({ ...current, extrasFailed: false, dish: { ...current.dish, extras } }));
    } catch {
      // The section keeps its message and its button
    }
  }

  const backHref = id ? `/dashboard/dishes/view?id=${id}` : '/dashboard/dishes';

  return (
    <PageBody>
      <Link href={backHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">
        ← Back to dish
      </Link>
      <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Edit dish</h1>
      <p className="mt-1 text-sm text-text-secondary">Your changes show in the phone app too.</p>

      <div className="mt-6">
        {error === 'not_found' ? (
          <ErrorState message="This dish doesn’t exist or was deleted." />
        ) : error ? (
          <ErrorState message="Couldn’t load this dish." onRetry={refresh} />
        ) : !state ? (
          <ListSkeleton rows={4} />
        ) : (
          <>
            {state.extraFormats.length > 0 ? (
              <p className="mb-4 rounded-xl bg-primary/5 px-4 py-3 text-xs text-primary-dark">
                This dish is also sold {state.extraFormats.length === 1 ? 'one other way' : `${state.extraFormats.length} other ways`}. Those prices stay as they are.
              </p>
            ) : null}
            {state.droppedCount > 0 ? (
              <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
                {state.droppedCount === 1 ? 'One ingredient was' : `${state.droppedCount} ingredients were`} deleted from your Library, so
                {state.droppedCount === 1 ? ' it isn’t' : ' they aren’t'} shown. Saving removes {state.droppedCount === 1 ? 'it' : 'them'} from this dish.
              </p>
            ) : null}
            {state.dish.cost.missing + state.dish.cost.estimates > 0 ? (
              <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900" role="status">
                {costNote(state.dish.cost)}. {state.dish.cost.missing ? 'Fill in what is missing below, then save.' : 'Put in what you pay to replace them. Until then they stay estimates.'}
              </p>
            ) : null}
            <DishEditor
              initial={state.initial}
              title={state.dish.name}
              currencyCode={state.currency.code}
              defaultRate={state.hourlyRate}
              library={library}
              plan={plan}
              editing
              savedRowCount={state.savedRowCount}
              suggest={{ userId: user.id, currency: state.currency.code, unitSystem: state.currency.code === 'USD' ? 'imperial' : 'metric' }}
              extrasFailed={state.extrasFailed}
              loadedExtras={state.dish.extras}
              onRetryExtras={retryExtras}
              openExtras={window.location.hash === '#extra-costs'}
              renderSave={({ blocker, dish, extras, left }) => (
                <SaveDishPanel
                  canSave={!blocker}
                  cantSaveHint={blocker}
                  dish={dish}
                  left={left}
                    saveLeft={(recipeId) => (left.ingredients.length + left.unread.length + state.dish.open_rows.length ? saveOpenRows(user.id, recipeId, left) : null)}
                  recipeId={state.dish.id}
                  extraFormats={state.extraFormats}
                  saveExtras={(recipeId) => (state.extrasFailed
                    ? null
                    : saveExtraCosts({ userId: user.id, recipeId, extras, saved: state.dish.extras, startRate: state.dish.extras?.labourRate || state.hourlyRate }))}
                  onSaved={({ recipeId, extrasFailed }) => {
                    if (extrasFailed) return;
                    noteSaved(recipeId, 'changes');
                    router.push(`/dashboard/dishes/view?id=${recipeId}`);
                  }}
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
