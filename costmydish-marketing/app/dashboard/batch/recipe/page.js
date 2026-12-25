import { Suspense } from 'react';
import { RecipeBatchClient } from './RecipeBatchClient';

export const metadata = {
  title: 'Scale & shopping list — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function RecipeBatchPage() {
  return (
    <Suspense>
      <RecipeBatchClient />
    </Suspense>
  );
}
