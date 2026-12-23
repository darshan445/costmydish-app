import { appStoreLink, playStoreLink } from '@/lib/site';
import { StockClient } from './StockClient';

export const metadata = {
  title: 'Inventory — CostMyDish',
  robots: { index: false, follow: false },
};

export default function StockPage() {
  return <StockClient appStoreHref={appStoreLink('dashboard-stock')} playStoreHref={playStoreLink('dashboard-stock')} />;
}
