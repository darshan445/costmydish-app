import { notFound } from 'next/navigation';
import { PricingItemPage } from '@/components/PricingItemPage';
import { PRICING_ITEMS, getPricingItem, pricingMetaDescription, pricingMetaTitle } from '@/lib/pricing-items';
import { buildPageMetadata } from '@/lib/seo';

export const dynamicParams = false;

export function generateStaticParams() {
  return PRICING_ITEMS.map((item) => ({ item: item.slug }));
}

export async function generateMetadata({ params }) {
  const { item: slug } = await params;
  const item = getPricingItem(slug);
  if (!item) return {};
  return buildPageMetadata({
    title: pricingMetaTitle(item),
    description: pricingMetaDescription(item),
    pathname: `/pricing/${slug}`,
  });
}

export default async function PricingItemRoute({ params }) {
  const { item: slug } = await params;
  const item = getPricingItem(slug);
  if (!item) notFound();
  return <PricingItemPage item={item} />;
}
