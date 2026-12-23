import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { DishNutritionClient } from './DishNutritionClient';

export const metadata = {
  title: 'Nutrition — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function DishNutritionPage() {
  return (
    <Suspense>
      <DishNutritionClient appStoreHref={appStoreLink('dashboard-nutrition')} playStoreHref={playStoreLink('dashboard-nutrition')} />
    </Suspense>
  );
}
