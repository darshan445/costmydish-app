'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { loadDishes } from '@/lib/dashboard-data';
import { labelIngredients, labelStart } from '@/lib/dish-label';
import { loadAllLabels } from '@/lib/dish-label-store';
import { loadAllNutrition, nutritionState } from '@/lib/dish-nutrition-store';
import { lightDish } from '@/lib/light-recipe';
import { loadLightRecipes } from '@/lib/light-store';
import { DISH_FEATURES } from '@/lib/make-features';
import { EmptyState, ErrorState, ListSkeleton, PageBody, PageHeader, primaryButtonClass } from '../ui';

const CHECKED = ['Checked', 'bg-emerald-50 text-emerald-700 border-emerald-200'];
const CHANGED = ['Recipe changed: check again', 'bg-amber-50 text-amber-800 border-amber-200'];
const OPEN = ['Not checked yet', 'bg-surface-alt text-text-secondary border-border'];

function labelState(dish, record, madeOf) {
  if (!record?.checked_at) return OPEN;
  return labelStart(dish, { record, madeOf }).changed ? CHANGED : CHECKED;
}

const PAGES = {
  label: {
    title: 'Food labels', subtitle: 'Ingredients, allergens, net weight and your business details, ready to print', button: '+ New label', newHref: '/dashboard/labels/new', editHref: '/dashboard/labels/edit',
    empty: ['No labels yet', 'Type the ingredients or pick a saved recipe. The label puts the heaviest first and points out likely allergens. You don’t need prices.'],
    async load() {
      const [dishes, { records, madeOf }, recipes] = await Promise.all([loadDishes(), loadAllLabels(), loadLightRecipes()]);
      return [
        // A recipe typed for its nutrition only is in the other list
        ...recipes.filter((recipe) => recipe.label || !recipe.nutrition).map((recipe) => ({ recipe, status: labelState(lightDish(recipe), recipe.label, recipe.label?.madeOf ?? {}) })),
        ...dishes.filter((dish) => records.has(dish.id)).map((dish) => ({ dish, status: labelState(dish, records.get(dish.id), madeOf) })),
      ];
    },
  },
  nutrition: {
    title: 'Nutrition', subtitle: 'Calories and nutrition from your ingredients, and US Nutrition Facts labels', button: '+ New nutrition facts', newHref: '/dashboard/nutrition/new', editHref: '/dashboard/nutrition/edit',
    empty: ['No nutrition facts yet', 'Type the ingredients or pick a saved recipe, and see the calories of a serving. You don’t need prices.'],
    async load() {
      const [dishes, { records, rows }, recipes] = await Promise.all([loadDishes(), loadAllNutrition(), loadLightRecipes()]);
      const status = (dish, loaded) => {
        const state = nutritionState(dish, loaded);
        return state === 'changed' ? CHANGED : state === 'label' ? ['Label checked', CHECKED[1]] : ['Numbers saved, no checked label', OPEN[1]];
      };
      return [
        ...recipes.filter((recipe) => recipe.nutrition || !recipe.label).map((recipe) => ({ recipe, status: recipe.nutrition ? status(lightDish(recipe), { record: recipe.nutrition.record, rows: recipe.nutrition.rows ?? [] }) : ['Not saved yet', OPEN[1]] })),
        ...dishes.filter((dish) => records.has(dish.id)).map((dish) => {
          const ids = new Set(labelIngredients(dish).map((item) => item.id));
          return { dish, status: status(dish, { record: records.get(dish.id), rows: rows.filter((row) => ids.has(row.ingredient_id)) }) };
        }),
      ];
    },
  },
};

/** The saved labels or nutrition facts, of dishes and of recipes without prices. */
export function SavedClient({ kind }) {
  const page = PAGES[kind];
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      setItems(await page.load());
    } catch {
      setFailed(true);
    }
  }, [page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  return (
    <PageBody>
      <PageHeader title={page.title} subtitle={page.subtitle} action={items?.length ? <Link href={page.newHref} className={primaryButtonClass}>{page.button}</Link> : null} />
      <div className="mt-6">
        {failed ? <ErrorState message="Couldn’t load this list." onRetry={refresh} />
          : !items ? <ListSkeleton rows={3} />
            : !items.length ? <EmptyState title={page.empty[0]} description={page.empty[1]} actionLabel={page.button} actionHref={page.newHref} />
              : (
                <ul className="space-y-3">
                  {items.map(({ dish, recipe, status: [text, tone] }) => (
                    <li key={(dish ?? recipe).id}>
                      <Link href={dish ? DISH_FEATURES[kind].href(dish.id) : `${page.editHref}?id=${recipe.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-border bg-surface p-4 transition hover:border-primary/30 hover:shadow-sm">
                        <span className="min-w-0">
                          <span className="block font-bold text-text [overflow-wrap:anywhere]">{(dish ?? recipe).name}</span>
                          <span className="block text-xs text-text-secondary">{dish ? 'Saved recipe' : 'No prices yet'}</span>
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${tone}`}>{text}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
      </div>
    </PageBody>
  );
}
