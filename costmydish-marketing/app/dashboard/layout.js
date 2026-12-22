import { DashboardGate } from './DashboardGate';

export const metadata = {
  title: 'Dashboard — CostMyDish',
  robots: { index: false, follow: false },
  alternates: { canonical: null, languages: null },
};

export default function DashboardLayout({ children }) {
  return <DashboardGate>{children}</DashboardGate>;
}
