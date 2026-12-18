import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { DishDetailClient } from './DishDetailClient';

export const metadata = {
  title: 'Dish — CostMyDish',
  robots: { index: false, follow: false },
};

export default function DishDetailPage() {
  return (
    <Suspense>
      <DishDetailClient appStoreHref={appStoreLink('dashboard-export')} playStoreHref={playStoreLink('dashboard-export')} />
    </Suspense>
  );
}
