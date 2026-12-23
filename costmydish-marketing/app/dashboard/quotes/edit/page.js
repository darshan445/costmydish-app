import { Suspense } from 'react';
import { QuoteClient } from './QuoteClient';

export const metadata = {
  title: 'Quote — CostMyDish',
  robots: { index: false, follow: false },
};

// Not a static page: Next's router could then open the ?id= of another item (tests/e2e/addresses.spec.mjs)
export const dynamic = 'force-dynamic';

export default function EditQuotePage() {
  return (
    <Suspense>
      <QuoteClient />
    </Suspense>
  );
}
