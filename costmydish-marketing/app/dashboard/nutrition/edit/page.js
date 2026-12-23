import { Suspense } from 'react';
import { LightClient } from '../../make/LightClient';
import { appStoreLink, playStoreLink } from '@/lib/site';

export const metadata = {
  title: 'Nutrition — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function EditNutritionPage() {
  return (
    <Suspense>
      <LightClient kind="nutrition" appStoreHref={appStoreLink('dashboard-nutrition')} playStoreHref={playStoreLink('dashboard-nutrition')} />
    </Suspense>
  );
}
