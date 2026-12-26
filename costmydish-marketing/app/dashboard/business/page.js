import { Suspense } from 'react';
import { BusinessClient } from './BusinessClient';

export const metadata = {
  title: 'My business — CostMyDish',
  robots: { index: false, follow: false },
};

export default function BusinessPage() {
  return <Suspense><BusinessClient /></Suspense>;
}
