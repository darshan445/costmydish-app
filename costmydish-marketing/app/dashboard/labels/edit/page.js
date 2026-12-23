import { Suspense } from 'react';
import { LightClient } from '../../make/LightClient';

export const metadata = {
  title: 'Food label — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function EditLabelPage() {
  return (
    <Suspense>
      <LightClient kind="label" />
    </Suspense>
  );
}
