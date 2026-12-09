import { Inter } from 'next/font/google';
import { AnalyticsProvider } from '@/components/AnalyticsProvider';
import { JsonLd, buildPageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { siteConfig } from '@/lib/site';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const defaultMetadata = buildPageMetadata({
  title: 'CostMyDish: Recipe Costing App for Chefs, Bakers & Restaurants',
  description:
    'Recipe costing app for chefs, bakers, cafés and caterers: add ingredients with what you paid, get cost per serving, food cost % and a selling price. Free on web, iPhone and Android.',
  pathname: '/',
});

export const metadata = {
  ...defaultMetadata,
  metadataBase: new URL(siteConfig.url),
  applicationName: 'CostMyDish',
  category: 'food & drink',
  keywords: [
    'recipe costing app',
    'food costing app',
    'recipe cost calculator',
    'restaurant food cost',
    'bakery pricing calculator',
    'menu costing',
    'food cost percentage',
    'recipe costing software',
    'catering food cost',
    'food truck pricing',
  ],
  authors: [{ name: 'CostMyDish' }],
  creator: 'CostMyDish',
  publisher: 'CostMyDish',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
    shortcut: '/logo.png',
  },
  itunes: { appId: '6780339569' },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : {},
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
        {children}
        <AnalyticsProvider />
      </body>
    </html>
  );
}
