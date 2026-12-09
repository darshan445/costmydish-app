import { OG_PAGES, ogImage } from '@/lib/og';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(OG_PAGES).map((page) => ({ page }));
}

/** /og/<page>: share image for the newer pages, built at build time. */
export async function GET(_request, { params }) {
  const { page } = await params;
  return ogImage(OG_PAGES[page]);
}
