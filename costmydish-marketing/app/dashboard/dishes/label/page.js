import { Suspense } from 'react';
import { DishLabelClient } from './DishLabelClient';

export const metadata = {
  title: 'Food label — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function DishLabelPage() {
  return (
    <Suspense>
      <DishLabelClient />
    </Suspense>
  );
}
