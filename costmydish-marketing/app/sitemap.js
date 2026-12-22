import { SEO_LANDING_PAGES } from '@/lib/landing-pages';
import { PRICING_ITEMS } from '@/lib/pricing-items';
import { INGREDIENTS } from '@/lib/baking-conversions';
import { siteConfig } from '@/lib/site';
import { TOOL_PAGES } from '@/lib/tool-pages';

// Real content dates, so Google can tell which pages changed. Bump a date when you edit that page.
const UPDATED = {
  default: '2026-11-05',
  content: '2026-12-04', // pricing guides, guides and calculators: answer-first rewrite
  growth: '2026-12-20', // seller titles on pricing guides, People-also-ask FAQs, trimmed descriptions
  keywords: '2026-12-22', // keyword pass on the calculators and guides
  webFirst: '2026-12-23', // software comparisons, optional full cost, web-first buttons
  legal: '2026-11-05',
};

/** @type {import('next').MetadataRoute.Sitemap} */
export default function sitemap() {
  const staticPages = [
    { path: '', priority: 1.0, changeFrequency: 'weekly', updated: UPDATED.webFirst },
    { path: '/compare', priority: 0.85, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    { path: '/recipe-costing-software', priority: 0.9, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    { path: '/meez-alternative', priority: 0.8, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    { path: '/recipal-alternative', priority: 0.8, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    { path: '/profit-margin-calculator', priority: 0.95, changeFrequency: 'weekly', updated: UPDATED.webFirst },
    { path: '/menu-engineering', priority: 0.85, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    { path: '/bakery-ingredient-prices', priority: 0.8, changeFrequency: 'monthly', updated: '2026-12-20' },
    { path: '/product-pricing-calculator', priority: 0.9, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    { path: '/cups-to-grams', priority: 0.8, changeFrequency: 'monthly', updated: UPDATED.webFirst },
    ...INGREDIENTS.map((item) => ({ path: `/cups-to-grams/${item.slug}`, priority: 0.6, changeFrequency: 'yearly', updated: UPDATED.webFirst })),
    ...TOOL_PAGES.map((page) => ({ path: `/${page.slug}`, priority: 0.9, changeFrequency: 'monthly', updated: page.updated })),
    { path: '/about', priority: 0.6, changeFrequency: 'yearly', updated: UPDATED.keywords },
    { path: '/contact', priority: 0.6, changeFrequency: 'monthly', updated: UPDATED.keywords },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly', updated: UPDATED.legal },
    { path: '/terms', priority: 0.3, changeFrequency: 'yearly', updated: UPDATED.legal },
    { path: '/refund-policy', priority: 0.3, changeFrequency: 'yearly', updated: UPDATED.legal },
  ];

  const landingPages = SEO_LANDING_PAGES.map((page) => ({
    path: `/${page.slug}`,
    priority: page.kind === 'tool' ? 0.95 : 0.85,
    changeFrequency: page.kind === 'tool' ? 'weekly' : 'monthly',
    updated: page.dateModified ?? UPDATED.growth,
  }));

  const pricingPages = [
    { path: '/pricing', priority: 0.85, changeFrequency: 'monthly', updated: UPDATED.content },
    ...PRICING_ITEMS.map((item) => ({ path: `/pricing/${item.slug}`, priority: 0.8, changeFrequency: 'monthly', updated: UPDATED.growth })),
  ];

  return [...staticPages, ...landingPages, ...pricingPages].map((page) => ({
    url: `${siteConfig.url}${page.path}`,
    lastModified: new Date(page.updated ?? UPDATED.default),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
