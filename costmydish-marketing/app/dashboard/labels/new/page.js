import { Suspense } from 'react';
import { PickClient } from '../../make/PickClient';

export const metadata = {
  title: 'New food label — CostMyDish',
  robots: { index: false, follow: false },
};

export default function NewLabelPage() {
  return (
    <Suspense>
      <PickClient feature="label" />
    </Suspense>
  );
}
