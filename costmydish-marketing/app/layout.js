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
  title: 'Recipe Costing Software & Food Cost App | CostMyDish',
  description:
    'Paste a recipe, type what you paid and see cost per serving, food cost % and a selling price. For bakers, caterers and restaurants. Free in your browser.',
  pathname: '/',
});

export const metadata = {
  ...defaultMetadata,
  metadataBase: new URL(siteConfig.url),
  applicationName: 'CostMyDish',
  category: 'food & drink',
  keywords: [
    'recipe costing software',
    'recipe costing app',
    'food cost app',
    'food costing app',
    'recipe cost calculator',
    'restaurant food cost',
    'bakery pricing calculator',
    'menu costing',
    'food cost percentage',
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
