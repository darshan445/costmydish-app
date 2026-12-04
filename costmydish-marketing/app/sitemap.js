import { SEO_LANDING_PAGES } from '@/lib/landing-pages';
import { PRICING_ITEMS } from '@/lib/pricing-items';
import { siteConfig } from '@/lib/site';

// Real content dates, so Google can tell which pages changed. Bump a date when you edit that page.
const UPDATED = {
  default: '2026-11-05',
  content: '2026-12-04', // pricing guides, guides and calculators: answer-first rewrite
  legal: '2026-11-05',
};

/** @type {import('next').MetadataRoute.Sitemap} */
export default function sitemap() {
  const staticPages = [
    { path: '', priority: 1.0, changeFrequency: 'weekly', updated: UPDATED.content },
    { path: '/compare', priority: 0.85, changeFrequency: 'monthly', updated: UPDATED.content },
    { path: '/about', priority: 0.6, changeFrequency: 'yearly', updated: UPDATED.content },
    { path: '/contact', priority: 0.6, changeFrequency: 'monthly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly', updated: UPDATED.legal },
    { path: '/terms', priority: 0.3, changeFrequency: 'yearly', updated: UPDATED.legal },
    { path: '/refund-policy', priority: 0.3, changeFrequency: 'yearly', updated: UPDATED.legal },
  ];

  const landingPages = SEO_LANDING_PAGES.map((page) => ({
    path: `/${page.slug}`,
    priority: page.kind === 'tool' ? 0.95 : 0.85,
    changeFrequency: page.kind === 'tool' ? 'weekly' : 'monthly',
    updated: page.dateModified ?? UPDATED.content,
  }));

  const pricingPages = [
    { path: '/pricing', priority: 0.85, changeFrequency: 'monthly', updated: UPDATED.content },
    ...PRICING_ITEMS.map((item) => ({ path: `/pricing/${item.slug}`, priority: 0.8, changeFrequency: 'monthly', updated: UPDATED.content })),
  ];

  return [...staticPages, ...landingPages, ...pricingPages].map((page) => ({
    url: `${siteConfig.url}${page.path}`,
    lastModified: new Date(page.updated ?? UPDATED.default),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
