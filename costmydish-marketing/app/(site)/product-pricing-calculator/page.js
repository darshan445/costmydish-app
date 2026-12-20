import { ProductPricingCalculator } from '@/components/ProductPricingCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/product-pricing-calculator';
const TITLE = 'Product Pricing Calculator (Free): Wholesale & Retail Price';
const DESCRIPTION =
  'Free product pricing calculator for makers and home bakers: add materials, your time, packaging and overheads to get wholesale and retail prices.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How do I price a handmade or homemade product?',
    a: 'Add materials, packaging and your time (minutes × hourly rate), add 10–20% for overheads, then add profit to get the wholesale price. Retail is usually about twice wholesale. Check the result against what similar products sell for.',
  },
  {
    q: 'What is the formula for product pricing?',
    a: 'Wholesale price = (materials + packaging + labour) × (1 + overhead %) × (1 + profit %). Retail price = wholesale × 2, or whatever multiplier your shops use.',
  },
  {
    q: 'What is the difference between wholesale and retail price?',
    a: 'Wholesale is what a shop pays you; retail is what the customer pays the shop. Shops usually double the wholesale price (keystone pricing), so your wholesale price must already cover all your costs and profit.',
  },
  {
    q: 'Should I pay myself in the price?',
    a: 'Yes. If your time is not in the price, you are working for free and can’t grow or hire later. Put a realistic hourly rate in the calculator, even if you do not pay yourself yet.',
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
      h1="Product pricing calculator: wholesale and retail price"
      metaDescription={DESCRIPTION}
      campaign="product-pricing-calculator"
      quickAnswer={{
        q: 'How do you calculate the price of a product?',
        a: 'Add the cost per item (materials + packaging + your time × hourly rate), add 10–20% for overheads, then add your profit for the wholesale price. Retail is usually wholesale × 2. Example: $1.20 materials + $0.40 packaging + 10 minutes at $18/hour = $4.60; +15% overheads = $5.29; +30% profit = $6.88 wholesale, $13.75 retail.',
      }}
      tool={<ProductPricingCalculator />}
      sections={[
        {
          h2: 'Product pricing formula',
          formula: 'Wholesale = (materials + packaging + labour) × (1 + overhead %) × (1 + profit %) · Retail = wholesale × 2',
          list: [
            'Materials or ingredients: what goes into one item, at what you actually paid',
            'Packaging: box, bag, label, ribbon, sticker',
            'Labour: minutes per item ÷ 60 × your hourly rate (batch time ÷ items in the batch)',
            'Overheads: power, equipment wear, market and card fees, usually 10–20% on top',
            'Profit: what the business keeps after paying you, often 20–50%',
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
        {
          h2: 'Pricing food products',
          body: [
            'Bakers and food makers usually have many ingredients per item, bought in packs that do not match the recipe. Cost the recipe first, then use the ingredient cost per item as the materials number above.',
          ],
          link: { href: '/bakery-pricing-calculator', label: 'Price baked goods with the bakery pricing calculator →' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
