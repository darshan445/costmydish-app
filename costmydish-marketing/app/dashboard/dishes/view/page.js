import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { DishDetailClient } from './DishDetailClient';

export const metadata = {
  title: 'Recipe — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function DishDetailPage() {
  return (
    <Suspense>
      <DishDetailClient appStoreHref={appStoreLink('dashboard-export')} playStoreHref={playStoreLink('dashboard-export')} />
    </Suspense>
  );
}
