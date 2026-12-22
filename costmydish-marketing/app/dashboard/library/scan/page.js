import { appStoreLink, playStoreLink } from '@/lib/site';
import { ScanClient } from './ScanClient';

export const metadata = {
  title: 'Scan a receipt — CostMyDish',
  robots: { index: false, follow: false },
};

export default function ScanPage() {
  return <ScanClient appStoreHref={appStoreLink('dashboard-limit')} playStoreHref={playStoreLink('dashboard-limit')} />;
}
