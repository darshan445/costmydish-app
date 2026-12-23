import { ToolArticle } from '@/components/ToolArticle';
import { UnitPriceCalculator } from '@/components/UnitPriceCalculator';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/unit-price-calculator';
const TITLE = 'Unit Price Calculator: Price per Ounce, Pound or Unit';
const DESCRIPTION =
  'Which pack is the better buy? Enter the price and size of two or more packs, in any mix of units, and see the cheapest one and how much you save.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How do you calculate the unit price?',
    a: 'Divide the price by the number of units in the pack. A 32 oz jar for $8 costs 8 ÷ 32 = $0.25 per ounce.',
  },
  {
    q: 'How do I change price per ounce to price per pound?',
    a: 'Multiply by 16, because a pound has 16 ounces. $0.25 per ounce is $4.00 per pound. To go back, divide the price per pound by 16.',
  },
  {
    q: 'Are ounces and fluid ounces the same?',
    a: 'No. Ounces measure weight and fluid ounces measure volume. Compare weight with weight and volume with volume. Honey is much heavier than water, so 12 oz of honey is not 12 fl oz.',
  },
  {
    q: 'Can I save a price for my recipes?',
    a: 'Yes. Pick the pack under the results and save it to the ingredients of a free account. Every recipe that uses the ingredient is then costed from that price.',
  },
  {
    q: 'Is the biggest pack always cheapest?',
    a: 'No. Sales, store brands and multi-buys often beat it. A big pack is also no bargain if you throw some away: if a quarter of a bag spoils, its real unit price is a third higher.',
  },
  {
    q: 'How do I compare a multipack with a single pack?',
    a: 'Put the number in “Packs” and the size of one in “Size of one pack”. For 6 cans of 12 fl oz enter 6 and 12, with the price of the whole multipack.',
  },
];

export default function UnitPriceCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Unit price calculator"
      eyebrow="Free · no sign-up"
      h1="Unit price calculator: find the cheapest pack"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="unit-price-calculator"
      quickAnswer={{
        q: 'What is a unit price?',
        a: 'It is the price of one ounce, pound, liter or piece: price ÷ amount in the pack. This unit price calculator works it out for packs of different sizes, converts the units, and marks the cheapest. A $15.99 bag of 25 lb is $0.64 a pound; a $3.49 bag of 5 lb is $0.70.',
      }}
      tool={<UnitPriceCalculator />}
      sections={[
        {
          h2: 'Unit price formula',
          formula: ['Unit price = pack price ÷ amount in the pack', 'Saving % = (higher unit price − lower unit price) ÷ higher unit price × 100'],
          body: ['Used as a price per unit calculator, it needs three things for each pack: the price, the size and the unit. The units don’t have to match. It turns 80 oz into 5 lb before it compares.'],
        },
        {
          h2: 'Price per ounce calculator',
          table: {
            caption: 'Pack price to price per ounce',
            head: ['Pack', 'Price', 'Per ounce', 'Per pound'],
            rows: [
              ['8 oz', '$3.00', '$0.375', '$6.00'],
              ['16 oz (1 lb)', '$5.00', '$0.313', '$5.00'],
              ['32 oz (2 lb)', '$8.00', '$0.25', '$4.00'],
              ['5 lb (80 oz)', '$17.50', '$0.219', '$3.50'],
            ],
          },
          body: ['A cost per ounce calculator is handy for spices, cheese and coffee, where packs are small and prices look low. For drinks and oils, pick “fl oz” instead: that is volume, not weight.'],
        },
        {
          h2: 'Price per pound calculator: meat, flour and produce',
          body: [
            'Divide the price by the pounds in the pack. A 3.5 lb chicken for $8.75 is 8.75 ÷ 3.5 = $2.50 a pound. Buying in kilos? One kilo is about 2.2 lb, and the tool shows both.',
            'Shelf labels don’t show what you throw away. If you trim 20% off a $6 a pound cut, the part you can cook costs 6 ÷ 0.80 = $7.50 a pound.',
          ],
        },
        {
          h2: 'Unit cost calculator for a food business',
          body: [
            'A few cents an ounce add up when you use the same ingredient every day. A kitchen that uses 50 lb of flour a week saves about $3 a week on the example above by buying the bigger bag: 50 × ($0.698 − $0.64). Check butter, meat and cheese first, because they cost the most.',
            'Before you switch, ask three things: will you use it before it spoils, do you have the space, and is the quality the same in the finished dish?',
          ],
          links: [
            { href: '/recipe-cost-calculator', label: 'Put the new price into a recipe' },
            { href: '/bakery-ingredient-prices', label: 'What US bakers pay for ingredients' },
            { href: '/restaurant-inventory-template', label: 'Keep unit costs in a stock count sheet' },
            { href: '/food-cost-calculator', label: 'See what trimming does to plate cost' },
            { href: '/pizza-dough-calculator', label: 'See how flour price changes the cost of a dough ball' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
