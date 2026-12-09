import { ComparisonArticle } from '@/components/ComparisonArticle';
import { CHECKED_ON, COMPETITORS, COSTMYDISH } from '@/lib/competitors';
import { BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS } from '@/lib/plans';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/recipe-costing-software';
const TITLE = 'Recipe Costing Software Compared: Food Cost Software 2026';
const DESCRIPTION =
  'Food costing software compared: CostMyDish, meez, ReciPal, MarketMan, Apicbase, Galley and spreadsheets. Prices from each vendor’s site, platforms and who each one fits.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('recipe-costing-software') });

const FAQS = [
  {
    q: 'What is the best recipe costing software?',
    a: 'It depends on the size of the business. For one kitchen, café, bakery, caterer or food truck that wants recipe costs and menu prices, CostMyDish is free to start and runs on the web, iPhone and Android. For restaurant groups that also need inventory, ordering and invoice automation, platforms such as MarketMan, Apicbase, Galley or meez’s higher plans fit better. Food brands that need nutrition labels usually look at ReciPal.',
  },
  {
    q: 'How much does food costing software cost?',
    a: `On their pricing pages (checked December 2026): meez starts at $24 a month ($19 billed yearly), ReciPal at $59 a month or $29 per recipe, MarketMan at $249 a month, and Apicbase and Galley quote per location. CostMyDish has a free plan, and Business is ${BUSINESS_MONTHLY_PRICE} a month or ${BUSINESS_ANNUAL_PRICE} a year.`,
  },
  {
    q: 'Is there free recipe costing software?',
    a: `Yes. CostMyDish’s free plan covers ${FREE_PLAN_LIMITS} with no card, and our online food cost calculators need no account. A spreadsheet is also free if you are happy to maintain the formulas.`,
  },
  {
    q: 'What is the difference between food cost software and food cost management software?',
    a: 'Food cost (recipe costing) software works out what each dish costs and what to charge. Food cost management software adds the operational side: stock counts, purchasing, invoice scanning, waste logs and POS sales, so it can compare actual and theoretical food cost across sites.',
  },
  {
    q: 'Does CostMyDish do inventory or nutrition labels?',
    a: 'No. CostMyDish focuses on recipe costing, food cost % and pricing. If you need stock counts, purchase orders or nutrition labels, one of the other tools in the table is a better fit.',
  },
];

export default function RecipeCostingSoftwarePage() {
  return (
    <ComparisonArticle
      path={PATH}
      crumb="Recipe costing software"
      h1="Recipe costing software: food cost software compared"
      updated={CHECKED_ON}
      description={DESCRIPTION}
      campaign="recipe-costing-software"
      shortAnswer={`If you run one kitchen, a café, a bakery, a catering business or a food truck and want to know what each dish costs and what to charge, CostMyDish does that on the web and on your phone, free to start and ${BUSINESS_MONTHLY_PRICE}/month for unlimited dishes. If you run several sites and need inventory, ordering and invoice automation, MarketMan, Apicbase, Galley or meez’s higher plans are built for that. If you need nutrition labels for packaged food, look at ReciPal.`}
      rows={[COSTMYDISH, ...COMPETITORS]}
      sections={[
        {
          h2: 'What recipe costing software should do',
          list: [
            'Cost each recipe from what you actually paid, with unit conversion (kg, g, oz, lb, ml, cups) and waste %',
            'Keep one price per ingredient, so a price change updates every recipe that uses it',
            'Show cost per serving, food cost % and a suggested menu price',
            'Handle one recipe sold several ways: whole cake and by the slice, single and box',
            'Be quick to use where the work happens: in the kitchen, at the supplier, on a phone',
          ],
        },
        {
          h2: 'How to choose food costing software',
          list: [
            'One site, costing and pricing only: CostMyDish, or a spreadsheet for a handful of recipes',
            'Chef-led kitchens that share recipes with a team: meez',
            'Packaged food brands that need FDA or CFIA nutrition labels: ReciPal',
            'Independent restaurants to chains that need inventory, ordering and invoices: MarketMan',
            'Multi-site restaurant, hotel and catering groups: Apicbase or Galley',
          ],
          body: [
            'Price is not only the monthly fee. Enterprise platforms usually involve onboarding, integrations and per-location licences, which pay off when you have the volume to use them.',
          ],
        },
        {
          h2: 'Menu costing software vs a spreadsheet',
          body: [
            'A spreadsheet is free and flexible, but every supplier price change means editing every recipe by hand, and unit mix-ups quietly break formulas. Software keeps each ingredient price in one place and recalculates everything when it changes.',
          ],
          links: [
            { href: '/recipe-costing-template', label: 'Free recipe costing template' },
            { href: '/food-cost-calculator', label: 'Free food cost calculator' },
            { href: '/meez-alternative', label: 'CostMyDish vs meez' },
            { href: '/recipal-alternative', label: 'CostMyDish vs ReciPal' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
