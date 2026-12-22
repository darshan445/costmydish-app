import { Suspense } from 'react';
import { appStoreLink, playStoreLink } from '@/lib/site';
import { BatchClient } from './BatchClient';

export const metadata = {
  title: 'Make a batch — CostMyDish',
  robots: { index: false, follow: false },
};

export default function BatchPage() {
  return (
    <Suspense>
      <BatchClient appStoreHref={appStoreLink('dashboard-batch')} playStoreHref={playStoreLink('dashboard-batch')} />
    </Suspense>
  );
}
