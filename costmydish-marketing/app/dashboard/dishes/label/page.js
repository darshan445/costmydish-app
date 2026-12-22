import { Suspense } from 'react';
import { DishLabelClient } from './DishLabelClient';

export const metadata = {
  title: 'Food label — CostMyDish',
  robots: { index: false, follow: false },
};

export default function DishLabelPage() {
  return (
    <Suspense>
      <DishLabelClient />
    </Suspense>
  );
}
