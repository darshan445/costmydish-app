import { ComparisonArticle } from '@/components/ComparisonArticle';
import { CHECKED_ON, COSTMYDISH, competitor } from '@/lib/competitors';
import { BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS } from '@/lib/plans';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/recipal-alternative';
const TITLE = 'ReciPal Alternative: CostMyDish vs ReciPal Pricing';
const DESCRIPTION =
  'Looking for a ReciPal alternative? CostMyDish vs ReciPal compared honestly: pricing, nutrition labels, recipe costing and who each one suits.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('recipal-alternative') });

const FAQS = [
  {
    q: 'How much does ReciPal cost?',
    a: 'ReciPal’s pricing page (checked 23 December 2026) lists $29 per recipe, Business at $59 a month ($49 billed yearly) and Business Plus at $129 a month ($107 billed yearly), with inventory as a paid add-on.',
  },
  {
    q: 'Does CostMyDish make nutrition labels?',
    a: 'Yes, on the website: US Nutrition Facts labels worked out from USDA food data, free for one saved dish and for every dish on paid plans. The online label maker is free without an account. For Canadian (CFIA) labels, or if labels are your main job, ReciPal is the better fit.',
  },
  {
    q: 'Is there a free alternative to ReciPal for recipe costing?',
    a: `Yes, if you only need costing: CostMyDish’s free plan covers ${FREE_PLAN_LIMITS}, and the online food cost calculators need no account.`,
  },
  {
    q: 'Can I use both?',
    a: 'Yes. You could make labels in ReciPal and cost and price bakes, menu items and catering orders in CostMyDish.',
  },
];

export default function RecipalAlternativePage() {
  const recipal = competitor('recipal');
  return (
    <ComparisonArticle
      path={PATH}
      crumb="ReciPal alternative"
      h1="ReciPal alternative: CostMyDish vs ReciPal"
      published="2026-12-09"
      updated={CHECKED_ON}
      description={DESCRIPTION}
      campaign="recipal-alternative"
      shortAnswer={`ReciPal is nutrition label software for food brands, with product costing, from $29 per recipe or $59/month ($49 billed yearly). CostMyDish starts from costs and prices, with a free plan and unlimited dishes for ${BUSINESS_MONTHLY_PRICE}/month, and makes US Nutrition Facts labels on the website. Need Canadian labels, or labels as your main job? Use ReciPal. Need to know what a dish or bake costs, what to charge, and a US label for it? CostMyDish covers that.`}
      rows={[COSTMYDISH, recipal]}
      sections={[
        {
          h2: 'Where ReciPal is the better choice',
          list: [
            'You need labels in Canadian (CFIA) as well as US (FDA) formats',
            'Labels are your main job, and you want a tool built around them',
            'You want inventory and lot tracing as an add-on in the same tool',
          ],
        },
        {
          h2: 'Where CostMyDish is the better choice',
          list: [
            `You want to start free (${FREE_PLAN_LIMITS}) instead of paying per recipe`,
            `You want unlimited dishes for ${BUSINESS_MONTHLY_PRICE}/month or ${BUSINESS_ANNUAL_PRICE}/year`,
            'You price menu items, bakes and catering orders as well as packaged products',
            'You want to cost on your phone (native iPhone and Android apps, plus web)',
            'You need a US nutrition label or an ingredient and allergen label for a dish you already cost (on the website)',
            'You sell one recipe several ways (whole and by the slice, single and box) and want profit for each',
          ],
        },
        {
          h2: 'Pricing a product you sell',
          body: [
            'Whichever tool you use, the maths is the same: cost per unit = recipe cost ÷ units made; price = cost per unit ÷ target food cost %, plus packaging and your time.',
          ],
          links: [
            { href: '/nutrition-label-maker', label: 'Free nutrition label maker' },
            { href: '/bakery-pricing-calculator', label: 'Bakery pricing calculator' },
            { href: '/profit-margin-calculator', label: 'Profit margin calculator' },
            { href: '/recipe-costing-software', label: 'Compare all food costing software' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
