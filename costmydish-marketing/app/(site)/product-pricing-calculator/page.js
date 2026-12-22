import { ProductPricingCalculator } from '@/components/ProductPricingCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/product-pricing-calculator';
const TITLE = 'Product Pricing Calculator and Selling Price Formula';
const DESCRIPTION =
  'Add up materials, packaging, your time and overheads, or start from a cost you know. Get a wholesale price, a retail price and the profit in each. Free.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How do I price a handmade or homemade product?',
    a: 'Add materials, packaging and your time (minutes × hourly rate), add a share for overheads, then add profit to get the wholesale price. Retail is often twice wholesale. Check the result against what similar products sell for.',
  },
  {
    q: 'What is the formula for product pricing?',
    a: 'Wholesale price = (materials + packaging + labour) × (1 + overhead %) × (1 + profit %). Retail price = wholesale × 2, or whatever multiplier your shops use.',
  },
  {
    q: 'What is the difference between wholesale and retail price?',
    a: 'Wholesale is what a shop pays you; retail is what the customer pays the shop. Doubling the wholesale price is called keystone pricing, so your wholesale price must already cover all your costs and profit.',
  },
  {
    q: 'Should I pay myself in the price?',
    a: 'Yes. If your time is not in the price, you are working for free and can’t grow or hire later. Put a realistic hourly rate in the calculator, even if you do not pay yourself yet.',
  },
  {
    q: 'Is this a wholesale price calculator or a retail price calculator?',
    a: 'Both. It shows the wholesale price, what you keep at that price, and the retail price next to it. If you buy stock and resell it, put the price you pay your supplier in “Cost per item” and read the first selling price: that is already your shop price.',
  },
  {
    q: 'I sell food. Is there a calculator for recipes?',
    a: 'Yes. For baked goods and dishes, the recipe cost calculator works out the ingredient cost per item from what you paid, with unit conversion and waste, and the bakery pricing calculator adds your time and packaging.',
  },
];

export default function ProductPricingCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Product pricing calculator"
      eyebrow="Free · no sign-up"
      h1="Product pricing calculator: selling price, wholesale and retail"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="product-pricing-calculator"
      quickAnswer={{
        q: 'How do you calculate the price of a product?',
        a: 'Selling price = cost per item ÷ (1 − profit margin). If one item costs $8 and you want a 20% margin, 8 ÷ 0.80 = $10. This product pricing calculator does that from a cost you know, or adds up materials, packaging and time first, then gives you a wholesale and a retail price.',
      }}
      tool={<ProductPricingCalculator />}
      sections={[
        {
          h2: 'Selling price formula',
          formula: [
            'Selling price = cost ÷ (1 − profit margin %)',
            'Selling price = cost + profit',
          ],
          body: [
            'Both formulas give the same price when the numbers match. A candle costs $8 to make. For a 20% profit margin: 8 ÷ (1 − 0.20) = 8 ÷ 0.80 = $10. Or add the $2 profit you want: 8 + 2 = $10.',
            'To use the tool above as a selling price calculator, choose “I know my cost”. Don’t add the margin on top of the cost: $8 plus 20% is $9.60, and $1.60 profit on $9.60 is only a 16.7% margin.',
          ],
        },
        {
          h2: 'Product pricing formula: from materials to retail',
          formula: [
            'Cost = (materials + packaging + labour) × (1 + overhead %)',
            'Wholesale = cost × (1 + profit %)',
            'Retail = wholesale × 2',
          ],
          table: {
            caption: 'Worked example: one handmade item, starting numbers in the calculator',
            head: ['Step', 'Working', 'Result'],
            rows: [
              ['Labour', '10 minutes ÷ 60 × $18 an hour', '$3.00'],
              ['Direct cost', '$1.20 materials + $0.40 packaging + $3.00 labour', '$4.60'],
              ['Cost with overheads', '$4.60 × 1.15', '$5.29'],
              ['Wholesale price', '$5.29 × 1.30', '$6.88'],
              ['Retail price', 'Wholesale × 2', '$13.75'],
            ],
          },
          body: [
            'Packaging, time and overheads are optional: leave them empty and only the materials count. With “Work out my cost first” the tool is a product cost calculator as well: read “Cost per item” before you look at any price. The 15% overheads and 30% profit are example settings. For your own overhead %, divide a month of power, equipment, market and website fees by what you spend on materials, packaging and labour in the same month.',
          ],
        },
        {
          h2: 'Wholesale vs retail pricing',
          body: [
            'Wholesale is the price a shop pays you. Retail is the price on the shelf. Doubling the wholesale price is known as keystone pricing, and it is the starting point in the calculator; change the multiplier if your shops work differently.',
            'Set the wholesale price first, even if you only sell direct today. If you launch at $8 retail and a shop later asks for half of that, $4 has to cover your materials, packaging and time.',
          ],
          sources: [{ href: 'https://en.wikipedia.org/wiki/Keystone_pricing', label: 'Keystone pricing (Wikipedia)' }],
        },
        {
          h2: 'How to price products you make',
          items: [
            { h3: 'How to price handmade items', body: 'Time a whole batch, including set-up and packing, and divide by the number you finish. A craft pricing calculator is only as good as the minutes you give it, and in the example above the time costs more than the materials and packaging together.' },
            { h3: 'How to price food to sell', body: 'Cost the recipe first: ingredients are bought in packs that do not match the recipe, and some is lost to trimming. Then use the cost per item as the materials number here and add the box, label and your time.' },
            { h3: 'How to price products you resell', body: 'Your cost is the supplier price plus delivery to you. Pick “I know my cost”, set a margin that covers rent, fees and unsold stock, and use the first selling price.' },
          ],
          links: [
            { href: '/markup-calculator', label: 'Only have a cost and a markup %? Use the markup calculator →' },
            { href: '/recipe-cost-calculator', label: 'Work out the ingredient cost with the recipe cost calculator →' },
            { href: '/bakery-pricing-calculator', label: 'Price baked goods with the bakery pricing calculator →' },
            { href: '/profit-margin-calculator', label: 'Check a price you already charge with the margin calculator →' },
            { href: '/food-label-maker', label: 'Selling packed food? Print the ingredient labels →' },
            { href: '/unit-price-calculator', label: 'Compare what each supplier charges per unit →' },
            { href: '/margin-vs-markup', label: 'Why a 40% markup is not a 40% margin →' },
          ],
        },
        {
          h2: 'Common pricing mistakes',
          list: [
            'Leaving your time out, or using a rate you would not accept from an employer',
            'Pricing from competitors only, without knowing your own cost',
            'Setting a retail price that leaves no room for wholesale',
            'Forgetting packaging, fees and shipping supplies',
            'Not re-checking prices when material costs go up',
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
