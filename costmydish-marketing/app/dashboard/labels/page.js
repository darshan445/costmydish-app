import { Suspense } from 'react';
import { SavedClient } from '../make/SavedClient';

export const metadata = {
  title: 'Food labels — CostMyDish',
  robots: { index: false, follow: false },
};

export default function LabelsPage() {
  return (
    <Suspense>
      <SavedClient kind="label" />
    </Suspense>
  );
}
