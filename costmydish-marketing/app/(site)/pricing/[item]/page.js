import { notFound } from 'next/navigation';
import { PricingItemPage } from '@/components/PricingItemPage';
import { formatMoney } from '@/lib/food-cost';
import { BASE_CURRENCY, getCurrency } from '@/lib/currency';
import { PRICING_ITEMS, computePricingExample, getPricingItem, pricingMetaTitle } from '@/lib/pricing-items';
import { buildPageMetadata } from '@/lib/seo';

export const dynamicParams = false;

export function generateStaticParams() {
  return PRICING_ITEMS.map((item) => ({ item: item.slug }));
}

export async function generateMetadata({ params }) {
  const { item: slug } = await params;
  const item = getPricingItem(slug);
  if (!item) return {};
  // Search snippets are in USD: example numbers are converted from the item's recipe currency,
  // and visitors still see their own currency on the page.
  const example = computePricingExample(item, BASE_CURRENCY);
  const money = (value) => formatMoney(value, getCurrency(BASE_CURRENCY).symbol);
  const unit = item.recipe.unitWord;
  return buildPageMetadata({
    title: pricingMetaTitle(item, money(example.costPerUnit)),
    description: `Making ${item.name} costs about ${money(example.costPerUnit)} per ${unit} in ingredients. See the full cost breakdown and what to charge: at least ${money(example.suggestedPrice)} at ${example.target}% food cost.`,
    pathname: `/pricing/${slug}`,
  });
}

export default async function PricingItemRoute({ params }) {
  const { item: slug } = await params;
  const item = getPricingItem(slug);
  if (!item) notFound();
  return <PricingItemPage item={item} />;
}
