import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { EditDishClient } from './EditDishClient';

export const metadata = {
  title: 'Edit recipe — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function EditDishPage() {
  return (
    <Suspense>
      <EditDishClient appStoreHref={appStoreLink('dashboard-limit')} playStoreHref={playStoreLink('dashboard-limit')} />
    </Suspense>
  );
}
