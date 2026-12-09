import { ProfitMarginCalculator } from '@/components/ProfitMarginCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/profit-margin-calculator';
const TITLE = 'Profit Margin Calculator (Free): Margin, Markup & Price';
const DESCRIPTION =
  'Free profit margin calculator for restaurants, bakeries and food businesses: find your margin and markup, or the selling price for a target margin. Works in any currency.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('profit-margin-calculator') });

const FAQS = [
  {
    q: 'How do you calculate profit margin?',
    a: 'Profit margin = (selling price − cost) ÷ selling price × 100. A dish that costs $3.20 and sells for $12 makes $8.80 profit, a 73.3% margin.',
  },
  {
    q: 'What is the difference between margin and markup?',
    a: 'Margin is profit as a share of the selling price; markup is profit as a share of the cost. The same $3.20 dish sold at $12 has a 73.3% margin and a 275% markup. A 50% markup is only a 33.3% margin.',
  },
  {
    q: 'How do I set a price from a target margin?',
    a: 'Price = cost ÷ (1 − margin). For a 70% margin on a $3.20 cost: 3.20 ÷ 0.30 = $10.67.',
  },
  {
    q: 'What is a good profit margin for a restaurant?',
    a: 'On ingredients (gross margin), most restaurants aim for 65–72%, the same as a 28–35% food cost. After labour, rent and other costs, net profit margins for restaurants are usually in single digits.',
  },
  {
    q: 'How do profit margin and food cost % relate?',
    a: 'They add up to 100% when the cost is ingredients only: a 30% food cost leaves a 70% gross margin.',
  },
];

export default function ProfitMarginCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Profit margin calculator"
      eyebrow="Free · no sign-up"
      h1="Profit margin calculator for food businesses"
      metaDescription={DESCRIPTION}
      campaign="profit-margin-calculator"
      quickAnswer={{
        q: 'How do you calculate profit margin?',
        a: 'Profit margin = (price − cost) ÷ price × 100. Markup = (price − cost) ÷ cost × 100. To price from a target margin: price = cost ÷ (1 − margin). Example: $3.20 cost, $12 price → $8.80 profit, 73.3% margin, 275% markup, 26.7% food cost.',
      }}
      tool={<ProfitMarginCalculator />}
      sections={[
        {
          h2: 'Profit margin formulas',
          formula: 'Margin % = (price − cost) ÷ price × 100 · Markup % = (price − cost) ÷ cost × 100',
          list: [
            'Price from a target margin: cost ÷ (1 − margin). $3.20 at 70% → $10.67',
            'Price from a markup: cost × (1 + markup). $3.20 with 200% markup → $9.60',
            'Margin from markup: markup ÷ (1 + markup). A 200% markup is a 66.7% margin',
            'Food cost % = 100% − gross margin, when cost is ingredients only',
          ],
        },
        {
          h2: 'Margin vs markup: why it matters when pricing food',
          body: [
            'Many people price by adding a markup and think of it as the margin. A 50% markup on a $4 cost gives a $6 price, but only a 33.3% margin: two thirds of every sale still pays for ingredients. Food businesses usually need a gross margin of 65% or more to cover labour and rent.',
          ],
        },
        {
          h2: 'Typical gross margins by food business',
          list: [
            'Full-service restaurants: around 65–72% (28–35% food cost)',
            'Pizzerias and quick service: around 68–75%',
            'Coffee drinks: often 75–85%',
            'Bakeries: around 65–75% on ingredients; custom cakes need labour priced in too',
          ],
          body: ['These are common industry ranges, not targets for every item. Popular dishes with low prep can run a lower margin if they sell in volume.'],
          link: { href: '/how-to-calculate-food-cost', label: 'Food cost formula and ideal food cost percentage →' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
