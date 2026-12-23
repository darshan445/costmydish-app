import { Suspense } from 'react';
import { QuotesClient } from './QuotesClient';

export const metadata = {
  title: 'Quotes — CostMyDish',
  robots: { index: false, follow: false },
};

export default function QuotesPage() {
  return (
    <Suspense>
      <QuotesClient />
    </Suspense>
  );
}
