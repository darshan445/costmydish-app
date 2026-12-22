import { ProfitMarginCalculator } from '@/components/ProfitMarginCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/profit-margin-calculator';
const TITLE = 'Margin Calculator: Profit Margin and Gross Margin';
const DESCRIPTION =
  'Enter a cost and a price to see your margin and profit, or enter the margin you want to get the price. Works for any product, one item or a month of sales.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('profit-margin-calculator') });

const FAQS = [
  {
    q: 'How do you calculate profit margin?',
    a: 'Profit margin = (selling price − cost) ÷ selling price × 100. An item that costs $12 and sells for $20 makes $8 profit, a 40% margin.',
  },
  {
    q: 'Is margin the same as markup?',
    a: 'No. Margin is profit as a share of the selling price; markup is profit as a share of the cost. A 50% markup is only a 33.3% margin. The calculator shows both.',
  },
  {
    q: 'How do I set a price from a target margin?',
    a: 'Price = cost ÷ (1 − margin). For a 40% margin on a $12 cost: 12 ÷ 0.60 = $20.',
  },
  {
    q: 'What is a good profit margin for a restaurant?',
    a: 'On ingredients (gross margin), most restaurants aim for 65–72%, the same as a 28–35% food cost. Net margin is far lower: the National Restaurant Association reports 2024 medians of 4.3% before tax for full-service restaurants with sales of $2 million or more, and 1.1% for smaller ones.',
  },
  {
    q: 'Is this a gross margin calculator or a net margin calculator?',
    a: 'Both, depending on the cost you enter. With ingredients or cost of goods only, the result is gross margin. Put in every cost, including labour, rent and fees, and the same formula gives net margin.',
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
      h1="Margin calculator: profit margin and gross margin"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="profit-margin-calculator"
      quickAnswer={{
        q: 'How do you calculate profit margin?',
        a: 'Profit margin = (price − cost) ÷ price × 100. An item that costs $12 and sells for $20 makes $8, a 40% margin. To price from a target margin, price = cost ÷ (1 − margin). This margin calculator does both.',
      }}
      tool={<ProfitMarginCalculator />}
      sections={[
        {
          h2: 'Profit margin formulas',
          formula: [
            'Profit margin % = (price − cost) ÷ price × 100',
            'Price = cost ÷ (1 − target margin)',
          ],
          list: [
            'Price from a target margin: cost ÷ (1 − margin). $12 at 40% → 12 ÷ 0.60 = $20',
            'Profit in money: price − cost. $20 − $12 = $8 per item',
            'If you price by markup, pick “Price from a markup” and read the margin it gives you. A 50% markup is a 33.3% margin',
          ],
        },
        {
          h2: 'Price for the margin you want',
          table: {
            caption: 'Divide your cost by the number in the second column',
            head: ['Margin', 'Divide by', '$5 cost', '$12 cost', '$50 cost', 'Same as markup'],
            rows: [
              ['10%', '0.90', '$5.56', '$13.33', '$55.56', '11.1%'],
              ['20%', '0.80', '$6.25', '$15.00', '$62.50', '25%'],
              ['30%', '0.70', '$7.14', '$17.14', '$71.43', '42.9%'],
              ['40%', '0.60', '$8.33', '$20.00', '$83.33', '66.7%'],
              ['50%', '0.50', '$10.00', '$24.00', '$100.00', '100%'],
              ['60%', '0.40', '$12.50', '$30.00', '$125.00', '150%'],
              ['70%', '0.30', '$16.67', '$40.00', '$166.67', '233.3%'],
            ],
          },
        },
        {
          h2: 'Gross margin calculator: gross profit for a whole business',
          formula: 'Gross margin % = (sales − cost of goods sold) ÷ sales × 100',
          body: [
            'To use this as a gross profit margin calculator, enter totals instead of one item: cost of goods sold in “Cost per item” and sales in “Selling price”. Cost of goods sold is what the things you sold cost you: stock for a shop, materials for a maker, food and drink for a café.',
            'Example: a café has $20,000 of sales in a month and used $6,000 of food and drink. Gross profit is $14,000, and 14,000 ÷ 20,000 = a 70% gross margin.',
          ],
          link: { href: '/how-to-calculate-food-cost', label: 'How to work out food used from opening and closing stock →' },
        },
        {
          h2: 'Gross margin vs net margin',
          table: {
            caption: 'One month at a café, from gross to net',
            head: ['Line', 'Amount', 'Share of sales'],
            rows: [
              ['Sales', '$20,000', '100%'],
              ['Food, drink and packaging', '$6,000', '30%'],
              ['Gross profit', '$14,000', '70% (gross margin)'],
              ['Labour, rent, energy, fees', '$13,000', '65%'],
              ['Net profit before tax', '$1,000', '5% (net margin)'],
            ],
          },
          body: [
            'Gross margin tells you whether your prices are right. Net margin tells you whether the business works. A menu can have a healthy gross margin and still lose money when labour or rent is too high for the sales.',
          ],
        },
        {
          h2: 'What is a good margin for a food business?',
          body: [
            'Take one plate. Ingredients cost $3.20 and it sells for $12, so it makes $8.80, a 73.3% gross margin. Turn it around and the ingredients are 26.7% of the price. That second number is the food cost %, and the two always add up to 100%.',
            'Most restaurants aim for a 28–35% food cost, which leaves a gross margin of 65–72%. In the National Restaurant Association’s 2024 figures, food and non-alcoholic drink cost a median 31.0% of sales at full-service restaurants with sales of $2 million or more, and 33.7% at smaller ones.',
            'What is left at the end is much smaller: the same report puts median income before tax at 4.3% of sales for the larger group and 1.1% for the smaller one. That is why a few points of margin on a popular dish matter.',
          ],
          sources: [
            { href: 'https://restaurant.org/research-and-media/research/restaurant-economic-insights/analysis-commentary/higher-volume-restaurants-reported-lower-food-cost-ratios-in-2024/', label: 'National Restaurant Association: food cost ratios in 2024' },
            { href: 'https://get.chownow.com/blog/restaurant-food-cost-percentage/', label: 'ChowNow: restaurant food cost percentage' },
          ],
          links: [
            { href: '/menu-pricing-calculator', label: 'Price a dish with the menu pricing calculator →' },
            { href: '/product-pricing-calculator', label: 'Selling products? Use the product pricing calculator →' },
            { href: '/markup-calculator', label: 'Price from a markup % with the markup calculator →' },
            { href: '/margin-vs-markup', label: 'Margin or markup? See the chart →' },
            { href: '/restaurant-profit-calculator', label: 'Whole business? Work out profit, prime cost and break-even →' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
