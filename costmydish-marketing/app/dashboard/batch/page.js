import { Suspense } from 'react';
import { PickClient } from '../make/PickClient';

export const metadata = {
  title: 'Make a batch — CostMyDish',
  robots: { index: false, follow: false },
};

export default function BatchPage() {
  return (
    <Suspense>
      <PickClient feature="batch" />
    </Suspense>
  );
}
