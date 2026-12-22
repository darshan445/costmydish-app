import { MarkupCalculator } from '@/components/MarkupCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/markup-calculator';
const TITLE = 'Markup Calculator: Work Out Markup and Price';
const DESCRIPTION =
  'Know any two of cost, price, profit and markup %? Type them in and get the other two at once, with examples for wholesale baking, menu items and drinks.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How do I calculate markup percentage?',
    a: 'Subtract the cost from the selling price, divide by the cost and multiply by 100. Bought for $4 and sold for $10: (10 − 4) ÷ 4 × 100 = 150%.',
  },
  {
    q: 'How do I add a 30% markup to a cost?',
    a: 'Multiply the cost by 1.30. An item that costs $20 sells for 20 × 1.30 = $26, which is $6 profit.',
  },
  {
    q: 'What does a 100% markup mean?',
    a: 'You sell for double what you paid. A $5 item sells for $10. Retailers call this keystone pricing.',
  },
  {
    q: 'How do I find the cost from the price and the markup?',
    a: 'Divide the price by 1 plus the markup. A $15 item with a 50% markup cost 15 ÷ 1.50 = $10. In the tool choose “Price and markup”.',
  },
  {
    q: 'Should the cost include my time?',
    a: 'For anything you make yourself, yes, or the markup has to cover your time as well. If you mark up ingredients only, you need a much higher %.',
  },
];

export default function MarkupCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Markup calculator"
      eyebrow="Free · no sign-up"
      h1="Markup calculator: price, profit and markup %"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="markup-calculator"
      quickAnswer={{
        q: 'How do you calculate markup?',
        a: 'Markup % = (selling price − cost) ÷ cost × 100. To get a price, multiply the cost by 1 + markup. This markup calculator takes any two numbers you know and gives you the rest: a $4 cost with a 150% markup sells for $10 and makes $6.',
      }}
      tool={<MarkupCalculator />}
      sections={[
        {
          h2: 'Markup table: price from cost',
          table: {
            caption: 'Multiply your cost by the number in the second column',
            head: ['Markup', 'Multiply by', '$1 cost', '$5 cost', '$12 cost', 'Margin'],
            rows: [
              ['10%', '1.1', '$1.10', '$5.50', '$13.20', '9.1%'],
              ['20%', '1.2', '$1.20', '$6.00', '$14.40', '16.7%'],
              ['25%', '1.25', '$1.25', '$6.25', '$15.00', '20%'],
              ['30%', '1.3', '$1.30', '$6.50', '$15.60', '23.1%'],
              ['40%', '1.4', '$1.40', '$7.00', '$16.80', '28.6%'],
              ['50%', '1.5', '$1.50', '$7.50', '$18.00', '33.3%'],
              ['75%', '1.75', '$1.75', '$8.75', '$21.00', '42.9%'],
              ['100%', '2', '$2.00', '$10.00', '$24.00', '50%'],
              ['150%', '2.5', '$2.50', '$12.50', '$30.00', '60%'],
              ['200%', '3', '$3.00', '$15.00', '$36.00', '66.7%'],
              ['300%', '4', '$4.00', '$20.00', '$48.00', '75%'],
            ],
          },
        },
        {
          h2: 'Markup formula',
          formula: ['Markup % = (price − cost) ÷ cost × 100', 'Price = cost × (1 + markup %)', 'Cost = price ÷ (1 + markup %)', 'Profit = cost × markup %'],
          body: ['Use the percentage as a decimal: 60% is 0.60, so 1 + markup is 1.60. A $12.50 cost with a 60% markup sells for 12.50 × 1.60 = $20.'],
        },
        {
          h2: 'Food markup calculator: three examples',
          body: ['In food, the cost you start from changes everything. The prices here are examples, not targets.'],
          items: [
            { h3: 'Bakery wholesale', body: 'A loaf costs $2.40 with ingredients, labour and packaging. A 40% markup gives a wholesale price of $3.36. The shop doubles it and sells at $6.72.' },
            { h3: 'Menu item', body: 'A pasta dish has $3.50 of ingredients. At $12.50 the markup is 257%. It sounds high, but it has to pay the cook, the server and the rent.' },
            { h3: 'Drinks', body: 'A bottle of soda bought for $0.60 and sold for $2.50 has a 317% markup and makes $1.90. A $9 wine sold for $27 has a 200% markup and makes $18. The lower % earns more money.' },
          ],
          links: [
            { href: '/menu-pricing-calculator', label: 'Price a dish from its food cost %' },
            { href: '/bakery-pricing-calculator', label: 'Find the full cost of a baked item' },
            { href: '/pour-cost-calculator', label: 'Price a glass of wine or a cocktail' },
          ],
        },
        {
          h2: 'How to choose a markup',
          list: [
            'Start with your full cost for one item, including packaging and time',
            'Add a share of rent, power and fees, or choose a markup big enough to cover them',
            'Check what nearby sellers charge for the same quality',
            'Work out the profit in money, not only in %, and multiply it by what you sell in a week',
            'Look again when a supplier raises prices: the same markup on a higher cost means a new price',
          ],
          body: ['Markup and margin are easy to mix up, and the mistake always costs you money.'],
          links: [
            { href: '/margin-vs-markup', label: 'See the two side by side, with a chart' },
            { href: '/profit-margin-calculator', label: 'Start from a margin instead' },
            { href: '/product-pricing-calculator', label: 'Build a price from materials and time' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
