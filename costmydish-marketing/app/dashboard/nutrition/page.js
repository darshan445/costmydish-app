import { Suspense } from 'react';
import { SavedClient } from '../make/SavedClient';

export const metadata = {
  title: 'Nutrition — CostMyDish',
  robots: { index: false, follow: false },
};

export default function NutritionPage() {
  return (
    <Suspense>
      <SavedClient kind="nutrition" />
    </Suspense>
  );
}
