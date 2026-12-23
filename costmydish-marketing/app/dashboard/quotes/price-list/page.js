import { PriceListClient } from './PriceListClient';

export const metadata = {
  title: 'Wholesale price list — CostMyDish',
  robots: { index: false, follow: false },
};

export default function PriceListPage() {
  return <PriceListClient />;
}
