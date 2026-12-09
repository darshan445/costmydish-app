import { ComparisonArticle } from '@/components/ComparisonArticle';
import { CHECKED_ON, COSTMYDISH, competitor } from '@/lib/competitors';
import { BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS } from '@/lib/plans';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/recipal-alternative';
const TITLE = 'ReciPal Alternative: CostMyDish vs ReciPal Pricing';
const DESCRIPTION =
  'Looking for a ReciPal alternative? CostMyDish vs ReciPal compared honestly: prices from ReciPal’s pricing page, nutrition labels, recipe costing and who each one suits.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('recipal-alternative') });

const FAQS = [
  {
    q: 'How much does ReciPal cost?',
    a: 'ReciPal’s pricing page (checked 9 December 2026) lists $29 per recipe, Business at $59 a month ($49 billed yearly) and Business Plus at $129 a month ($107 billed yearly), with inventory as a paid add-on.',
  },
  {
    q: 'Does CostMyDish make nutrition labels?',
    a: 'No. If you sell packaged food and need FDA or CFIA nutrition facts labels, ReciPal is built for that. CostMyDish is for costing recipes and setting prices.',
  },
  {
    q: 'Is there a free alternative to ReciPal for recipe costing?',
    a: `Yes, if you only need costing: CostMyDish’s free plan covers ${FREE_PLAN_LIMITS}, and the online food cost calculators need no account.`,
  },
  {
    q: 'Can I use both?',
    a: 'Yes. Some small brands make labels in ReciPal and use CostMyDish on their phone to cost and price bakes, menu items and catering orders.',
  },
];

export default function RecipalAlternativePage() {
  const recipal = competitor('recipal');
  return (
    <ComparisonArticle
      path={PATH}
      crumb="ReciPal alternative"
      h1="ReciPal alternative: CostMyDish vs ReciPal"
      updated={CHECKED_ON}
      description={DESCRIPTION}
      campaign="recipal-alternative"
      shortAnswer={`ReciPal is nutrition label software for food brands, with product costing, from $29 per recipe or $59/month ($49 billed yearly). CostMyDish does not make labels; it costs recipes and sets prices, with a free plan, iPhone and Android apps, and unlimited dishes for ${BUSINESS_MONTHLY_PRICE}/month. Need FDA or CFIA labels? Use ReciPal. Need to know what a dish or bake costs and what to charge? Use CostMyDish.`}
      rows={[COSTMYDISH, recipal]}
      sections={[
        {
          h2: 'Where ReciPal is the better choice',
          list: [
            'You sell packaged food and need nutrition facts labels in FDA or CFIA formats',
            'You want label-ready ingredient lists alongside product costing',
            'You want inventory and lot tracing as an add-on in the same tool',
          ],
        },
        {
          h2: 'Where CostMyDish is the better choice',
          list: [
            `You want to start free (${FREE_PLAN_LIMITS}) instead of paying per recipe`,
            `You want unlimited dishes for ${BUSINESS_MONTHLY_PRICE}/month or ${BUSINESS_ANNUAL_PRICE}/year`,
            'You price menu items, bakes and catering orders rather than packaged products',
            'You want to cost on your phone (native iPhone and Android apps, plus web)',
            'You sell one recipe several ways (whole and by the slice, single and box) and want profit for each',
          ],
        },
        {
          h2: 'Pricing a product you sell',
          body: [
            'Whichever tool you use, the maths is the same: cost per unit = recipe cost ÷ units made; price = cost per unit ÷ target food cost %, plus packaging and your time.',
          ],
          links: [
            { href: '/bakery-pricing-calculator', label: 'Bakery pricing calculator' },
            { href: '/profit-margin-calculator', label: 'Profit margin calculator' },
            { href: '/recipe-costing-software', label: 'Compare all recipe costing software' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
