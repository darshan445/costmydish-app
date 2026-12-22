import { SEO_LANDING_PAGES } from '@/lib/landing-pages';
import { FREE_PLAN_LIMITS } from '@/lib/plans';
import { PRICING_ITEMS, pricingSellerTitle } from '@/lib/pricing-items';
import { siteConfig } from '@/lib/site';
import { TOOL_PAGES } from '@/lib/tool-pages';

export const dynamic = 'force-static';

/** /llms.txt: a plain map of the site for AI assistants, built from the same data as the pages. */
export function GET() {
  const url = (path) => `${siteConfig.url}${path}`;
  const tools = SEO_LANDING_PAGES.filter((page) => page.kind === 'tool');
  const guides = SEO_LANDING_PAGES.filter((page) => page.kind === 'guide');

  const lines = [
    '# CostMyDish',
    '',
    `> Recipe costing software and food cost app for home bakers, cafés, restaurants, caterers and food trucks. Paste a recipe and type what you paid; get cost per serving, food cost %, a selling price, nutrition and labels. Works in the browser, with iPhone and Android apps. Free plan: ${FREE_PLAN_LIMITS}.`,
    '',
    '## Free calculators',
    ...tools.map((page) => `- [${page.navLabel}](${url(`/${page.slug}`)}): ${page.metaDescription}`),
    `- [Profit margin calculator](${url('/profit-margin-calculator')}): profit margin, gross margin and price from a target margin`,
    `- [Product pricing calculator](${url('/product-pricing-calculator')}): selling price, wholesale and retail price from cost, time and margin`,
    `- [Cups to grams converter](${url('/cups-to-grams')}): baking conversion chart for 29 ingredients`,
    `- [Menu engineering matrix](${url('/menu-engineering')}): stars, plowhorses, puzzles and dogs from cost, price and sales, with a worksheet to download`,
    `- [What US bakers pay for ingredients (2026 data)](${url('/bakery-ingredient-prices')}): median prices for butter, flour, sugar, eggs and more from 466 bakers`,
    ...TOOL_PAGES.map((page) => `- [${page.label}](${url(`/${page.slug}`)}): ${page.summary}`),
    '',
    '## Guides',
    ...guides.map((page) => `- [${page.navLabel}](${url(`/${page.slug}`)}): ${page.metaDescription}`),
    '',
    '## What it costs to make (pricing guides)',
    `- [All pricing guides](${url('/pricing')})`,
    ...PRICING_ITEMS.map((item) => `- [${pricingSellerTitle(item)}](${url(`/pricing/${item.slug}`)})`),
    '',
    '## App',
    `- [App Store](${siteConfig.appStoreUrl})`,
    `- [Google Play](${siteConfig.playStoreUrl})`,
    `- [Compare CostMyDish with alternatives](${url('/compare')})`,
    `- [Best food costing software compared](${url('/recipe-costing-software')})`,
    `- [CostMyDish vs meez](${url('/meez-alternative')})`,
    `- [CostMyDish vs ReciPal](${url('/recipal-alternative')})`,
    `- [Web app sign-up](${url('/signup')})`,
    `- [About CostMyDish and its founder](${url('/about')})`,
    `- [Contact and support](${url('/contact')})`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
