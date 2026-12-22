import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { DishNutritionClient } from './DishNutritionClient';

export const metadata = {
  title: 'Nutrition — CostMyDish',
  robots: { index: false, follow: false },
};

export default function DishNutritionPage() {
  return (
    <Suspense>
      <DishNutritionClient appStoreHref={appStoreLink('dashboard-nutrition')} playStoreHref={playStoreLink('dashboard-nutrition')} />
    </Suspense>
  );
}
