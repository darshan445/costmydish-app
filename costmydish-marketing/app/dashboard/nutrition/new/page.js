import { Suspense } from 'react';
import { PickClient } from '../../make/PickClient';

export const metadata = {
  title: 'New nutrition facts — CostMyDish',
  robots: { index: false, follow: false },
};

export default function NewNutritionPage() {
  return (
    <Suspense>
      <PickClient feature="nutrition" />
    </Suspense>
  );
}
