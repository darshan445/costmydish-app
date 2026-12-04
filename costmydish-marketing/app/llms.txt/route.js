import { SEO_LANDING_PAGES } from '@/lib/landing-pages';
import { FREE_PLAN_LIMITS } from '@/lib/plans';
import { PRICING_ITEMS, pricingQuestion } from '@/lib/pricing-items';
import { siteConfig } from '@/lib/site';

export const dynamic = 'force-static';

/** /llms.txt: a plain map of the site for AI assistants, built from the same data as the pages. */
export function GET() {
  const url = (path) => `${siteConfig.url}${path}`;
  const tools = SEO_LANDING_PAGES.filter((page) => page.kind === 'tool');
  const guides = SEO_LANDING_PAGES.filter((page) => page.kind === 'guide');

  const lines = [
    '# CostMyDish',
    '',
    `> Food cost calculator and recipe costing app for home bakers, cafés, restaurants, caterers and food trucks. Add ingredients with what you paid; get cost per serving, food cost % and a selling price. Web, iPhone and Android. Free plan: ${FREE_PLAN_LIMITS}.`,
    '',
    '## Free calculators',
    ...tools.map((page) => `- [${page.navLabel}](${url(`/${page.slug}`)}): ${page.metaDescription}`),
    '',
    '## Guides',
    ...guides.map((page) => `- [${page.navLabel}](${url(`/${page.slug}`)}): ${page.metaDescription}`),
    '',
    '## What it costs to make (pricing guides)',
    `- [All pricing guides](${url('/pricing')})`,
    ...PRICING_ITEMS.map((item) => `- [${pricingQuestion(item)}](${url(`/pricing/${item.slug}`)})`),
    '',
    '## App',
    `- [App Store](${siteConfig.appStoreUrl})`,
    `- [Google Play](${siteConfig.playStoreUrl})`,
    `- [Compare CostMyDish with alternatives](${url('/compare')})`,
    `- [About CostMyDish and its founder](${url('/about')})`,
    `- [Contact and support](${url('/contact')})`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
