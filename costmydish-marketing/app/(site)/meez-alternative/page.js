import { ComparisonArticle } from '@/components/ComparisonArticle';
import { CHECKED_ON, COSTMYDISH, competitor } from '@/lib/competitors';
import { BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS } from '@/lib/plans';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/meez-alternative';
const TITLE = 'meez Alternative: CostMyDish vs meez Pricing & Features';
const DESCRIPTION =
  'Looking for a meez alternative? CostMyDish vs meez compared honestly: pricing, platforms, inventory and who each one suits.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('meez-alternative') });

const FAQS = [
  {
    q: 'How much does meez cost?',
    a: 'meez’s pricing page (checked 23 December 2026) lists Starter at $24 a month ($19 billed yearly), Pro at $119 ($89 yearly), Premium at $199 ($179 yearly) and Enterprise at a custom price, with add-ons such as inventory counting per location.',
  },
  {
    q: 'Is there a free alternative to meez?',
    a: `CostMyDish has a free plan (${FREE_PLAN_LIMITS}) and free online calculators. It covers recipe costing and pricing, with a simple stock count and US nutrition labels on the website, but not meez’s team, training and POS features.`,
  },
  {
    q: 'Is CostMyDish better than meez?',
    a: 'For a single cook, baker, café or food truck that mainly needs recipe costs and prices, CostMyDish is simpler and cheaper, with phone apps. For kitchen teams that share recipes, train staff and want inventory and invoices, meez does more.',
  },
  {
    q: 'Can I move my recipes from meez to CostMyDish?',
    a: 'There is no direct import from meez. On the website you can paste a recipe’s ingredient list, or rows copied from a spreadsheet, and we fill in the dish. You add what you paid for each pack once, and it is saved to your Library.',
  },
];

export default function MeezAlternativePage() {
  const meez = competitor('meez');
  return (
    <ComparisonArticle
      path={PATH}
      crumb="meez alternative"
      h1="meez alternative: CostMyDish vs meez"
      published="2026-12-09"
      updated={CHECKED_ON}
      description={DESCRIPTION}
      campaign="meez-alternative"
      shortAnswer={`meez is a culinary operations platform for chefs and kitchen teams, from $24/month ($19 billed yearly) up to Enterprise. CostMyDish is for recipe costing and menu pricing on the web, with a free plan, unlimited dishes for ${BUSINESS_MONTHLY_PRICE}/month, and iPhone and Android apps for the core costing. Choose meez if your team needs shared recipes, training, a POS link or invoice processing; choose CostMyDish if you need to know what each dish costs and what to charge.`}
      rows={[COSTMYDISH, meez]}
      sections={[
        {
          h2: 'Where meez is the better choice',
          list: [
            'Kitchen teams that build, share and train on recipes together',
            'Restaurants that want inventory for several locations (from Pro) or invoice processing (from Premium) in the same tool',
            'Groups that need POS integration or USDA nutrition labels (Enterprise on meez’s pricing page)',
          ],
        },
        {
          h2: 'Where CostMyDish is the better choice',
          list: [
            `You want to start free: ${FREE_PLAN_LIMITS}, no card`,
            `You want unlimited dishes for ${BUSINESS_MONTHLY_PRICE}/month or ${BUSINESS_ANNUAL_PRICE}/year`,
            'You cost recipes on your phone in the kitchen or at the supplier (native iPhone and Android apps, plus web)',
            'You want US Nutrition Facts labels without an Enterprise plan: one saved dish is free, every dish on paid plans, on the website',
            'A stock count by hand and a receipt scan that updates prices are enough (both on the website)',
            'You sell one recipe several ways (a whole cake and by the slice) and want profit for each',
            'You are a home baker, café, caterer or food truck and need prices, not a team platform',
          ],
        },
        {
          h2: 'What both do',
          body: [
            'Both cost recipes from ingredient prices, convert units, scale batches and recalculate when a price changes. The difference is scope: meez adds team, training, POS and multi-location features on higher plans; CostMyDish stays with one owner and one location.',
          ],
          links: [
            { href: '/recipe-costing-software', label: 'Compare all food costing software' },
            { href: '/food-cost-calculator', label: 'Try the free food cost calculator' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
