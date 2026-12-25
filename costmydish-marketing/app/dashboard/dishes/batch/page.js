import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { BatchClient } from './BatchClient';

export const metadata = {
  title: 'Scale & shopping list — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function BatchPage() {
  return (
    <Suspense>
      <BatchClient appStoreHref={appStoreLink('dashboard-batch')} playStoreHref={playStoreLink('dashboard-batch')} />
    </Suspense>
  );
}
