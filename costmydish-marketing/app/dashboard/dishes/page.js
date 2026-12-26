import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { DishesClient } from './DishesClient';

export const metadata = {
  title: 'Recipes — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open it with the ?show= of another link (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function DishesPage() {
  return (
    <Suspense>
      <DishesClient appStoreHref={appStoreLink('dashboard-limit')} playStoreHref={playStoreLink('dashboard-limit')} />
    </Suspense>
  );
}
