'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { loadDishes, loadTier } from '@/lib/dashboard-data';
import { loadLightRecipes } from '@/lib/light-store';
import { DISH_FEATURES, newDishHref } from '@/lib/make-features';
import { useDashboardUser } from '../DashboardGate';
import { ErrorState, ListSkeleton, PageBody } from '../ui';
import { DishPicker } from './DishPicker';

const PAGES = {
  label: {
    title: 'Which dish is the label for?',
    text: 'The label needs only the ingredients and how much of each. You don’t need prices.',
    back: ['/dashboard/labels', 'labels'],
    typed: { href: '/dashboard/labels/edit?new=1', title: 'Type the ingredients', text: 'Name, ingredients and amounts. No prices.' },
    recipeHref: (id) => `/dashboard/labels/edit?id=${id}`,
  },
  nutrition: {
    title: 'Which dish do you want the nutrition of?',
    text: 'Calories and nutrition need only the ingredients and how much of each. You don’t need prices.',
    back: ['/dashboard/nutrition', 'nutrition'],
    typed: { href: '/dashboard/nutrition/edit?new=1', title: 'Type the ingredients', text: 'Name, ingredients and amounts. No prices.' },
    recipeHref: (id) => `/dashboard/nutrition/edit?id=${id}`,
  },
  batch: {
    title: 'Make a batch',
    text: 'Pick what you’re going to make. You get the amounts for the size you want and a shopping list.',
    recipeHref: (id) => `/dashboard/batch/recipe?id=${id}`,
  },
};

/** The "Which dish?" step. feature: 'label' | 'nutrition' | 'batch'. */
export function PickClient({ feature }) {
  const user = useDashboardUser();
  const page = PAGES[feature];
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [dishes, tier, recipes] = await Promise.all([loadDishes(), loadTier(user.id), loadLightRecipes().catch(() => [])]);
      setData({ dishes, recipes, isFree: tier === 'free' });
      track('dish_picker_viewed', { feature, dish_count: dishes.length });
    } catch {
      setFailed(true);
    }
  }, [user.id, feature]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  return (
    <PageBody>
      <div className="mx-auto max-w-2xl">
        {page.back ? <Link href={page.back[0]} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to {page.back[1]}</Link> : null}
        <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">{page.title}</h1>
        <p className="mt-1 text-sm text-text-secondary">{page.text}</p>
        <div className="mt-6">
          {failed ? <ErrorState message="Couldn’t load your dishes." onRetry={refresh} />
            : !data ? <ListSkeleton rows={4} />
              : <DishPicker {...data} typed={page.typed} dishHref={(id) => DISH_FEATURES[feature].href(id)} recipeHref={page.recipeHref} newHref={newDishHref(feature)} />}
        </div>
      </div>
    </PageBody>
  );
}
