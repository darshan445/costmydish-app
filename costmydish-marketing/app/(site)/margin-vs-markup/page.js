import { MarginMarkupConverter } from '@/components/MarginMarkupConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { marginFromMarkup, markupFromMargin, percentText } from '@/lib/markup';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/margin-vs-markup';
const TITLE = 'Margin vs Markup: Difference, Formulas and Chart';
const DESCRIPTION =
  'One is a share of the price, the other a share of the cost. Convert between them, read the chart, and see how a planned 40% can turn into 28.6%.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const MARGINS = [10, 15, 20, 25, 30, 33.3, 40, 50, 60, 65, 70, 75, 80];
const MARKUPS = [10, 20, 25, 30, 50, 75, 100, 150, 200, 300];
const multiplier = (markup) => `× ${Number((1 + markup / 100).toFixed(2))}`;

const FAQS = [
  {
    q: 'What is the difference between margin and markup?',
    a: 'Both describe the same profit. Margin divides it by the selling price, and markup divides it by the cost. A $6 cost and a $10 price give a 40% margin and a 66.7% markup.',
  },
  {
    q: 'Is a 50% markup the same as a 50% margin?',
    a: 'No. A 50% markup on a $10 cost gives a $15 price, which is a 33.3% margin. For a 50% margin you need a 100% markup, so a $20 price.',
  },
  {
    q: 'Can margin or markup be more than 100%?',
    a: 'Markup can: a 200% markup means you sell for three times the cost. Margin can’t reach 100%, because the profit would have to be the whole price and the item would have cost you nothing.',
  },
  {
    q: 'Which one should I use for a food business?',
    a: 'Use margin to compare dishes and read your accounts, because everything there is a share of sales. Use markup for a quick price from a supplier’s cost. Write down which one you mean.',
  },
];

export default function MarginVsMarkupPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Margin vs markup"
      eyebrow="Free converter and chart"
      h1="Margin vs markup: what’s the difference?"
      updated="2026-12-22"
      metaDescription={DESCRIPTION}
      campaign="margin-vs-markup"
      quickAnswer={{
        q: 'Margin vs markup in one line?',
        a: 'Margin is profit ÷ price. Markup is profit ÷ cost. Because the cost is smaller than the price, the markup is always the bigger number: a 50% margin is a 100% markup. Type either one below to convert it.',
      }}
      tool={<MarginMarkupConverter />}
      sections={[
        {
          h2: 'The two formulas, and how to switch between them',
          formula: ['Margin = markup ÷ (1 + markup)', 'Markup = margin ÷ (1 − margin)'],
          body: [
            'Use decimals. A 25% markup: 0.25 ÷ 1.25 = 0.20, a 20% margin. A 30% margin: 0.30 ÷ 0.70 = 0.429, a 42.9% markup. The markup vs margin calculator above does the same sum in either direction.',
          ],
          table: {
            caption: 'One sandwich, both ways: costs $3, sells for $8, makes $5',
            head: ['', 'Divide profit by', 'Result'],
            rows: [['Margin', 'Price: 5 ÷ 8', '62.5%'], ['Markup', 'Cost: 5 ÷ 3', '166.7%']],
          },
        },
        {
          h2: 'Margin to markup chart',
          body: ['Find the margin you want, then multiply your cost by the last column.'],
          table: {
            caption: 'The markup you need for each margin',
            head: ['Margin you want', 'Markup to use', 'Multiply cost by'],
            rows: MARGINS.map((margin) => [percentText(margin), percentText(markupFromMargin(margin)), multiplier(markupFromMargin(margin))]),
          },
        },
        {
          h2: 'Markup to margin chart',
          table: {
            caption: 'The margin each markup gives you',
            head: ['Markup', 'Margin', 'A $10 cost sells for'],
            rows: MARKUPS.map((markup) => [percentText(markup), percentText(marginFromMarkup(markup)), `$${(10 * (1 + markup / 100)).toFixed(2)}`]),
          },
        },
        {
          h2: 'The pricing mistake: adding your margin to the cost',
          body: [
            'A caterer wants a 40% margin on a job that costs $1,000. They add 40% and quote $1,400. The profit is $400, but 400 ÷ 1,400 is only 28.6%.',
            'The right price is 1,000 ÷ (1 − 0.40) = $1,667. The quick sum left $267 on the table, on one job.',
            'The gap grows with the number. At 20% the mistake costs you 3.3 points of margin. At 30% it is 6.9 points, and at 50% it is 16.7.',
          ],
        },
        {
          h2: 'Which number are people talking about?',
          list: [
            'Suppliers and shops often quote markup: “we put 50% on it”',
            'Accountants, banks and restaurant reports use margin',
            'Food cost % belongs with margin: a 30% food cost is a 70% margin on ingredients',
            '“Two times” or “three times” is a multiplier: a markup of 100% or 200%',
          ],
          body: ['If a deal depends on it, ask for the price in money. Nobody can misread $1,667.'],
          links: [
            { href: '/markup-calculator', label: 'Work out a price from cost and markup' },
            { href: '/profit-margin-calculator', label: 'Work out margin from cost and price' },
            { href: '/catering-pricing-calculator', label: 'Price a catering job per person' },
            { href: '/how-to-calculate-food-cost', label: 'How food cost % is worked out' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
