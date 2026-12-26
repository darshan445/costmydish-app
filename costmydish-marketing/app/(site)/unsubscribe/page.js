import { Suspense } from 'react';
import { AuthLoading } from '@/components/AuthShell';
import { siteConfig } from '@/lib/site';
import { UnsubscribeClient } from './UnsubscribeClient';

export const metadata = {
  title: 'Unsubscribe — CostMyDish',
  robots: { index: false, follow: false },
};

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <UnsubscribeClient supportEmail={siteConfig.supportEmail} />
    </Suspense>
  );
}
