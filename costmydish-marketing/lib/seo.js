import { siteConfig } from '@/lib/site';

const DEFAULT_OG = `${siteConfig.url}/og-image.png`;

/** One Organization entity, referenced by @id from WebSite, Article and app schema. */
export const ORG_ID = `${siteConfig.url}/#organization`;
export const WEBSITE_ID = `${siteConfig.url}/#website`;

/** The person behind CostMyDish, shown as the author of guides and pricing pages. */
export const FOUNDER = {
  name: 'Darsh',
  role: 'Founder of CostMyDish',
  path: '/about',
};
export const FOUNDER_ID = `${siteConfig.url}/about#founder`;

export function founderJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': FOUNDER_ID,
    name: FOUNDER.name,
    jobTitle: 'Founder',
    description:
      'Software engineer who grew up around his father’s restaurant and his mother’s bakery, and built CostMyDish to make food costing simple.',
    url: `${siteConfig.url}${FOUNDER.path}`,
    worksFor: { '@id': ORG_ID },
  };
}

export function organizationRef() {
  return { '@id': ORG_ID };
}

/**
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.description
 * @param {string} [options.pathname='/']
 * @param {string} [options.ogImage]
 * @param {boolean} [options.noIndex=false]
 */
export function buildPageMetadata({
  title,
  description,
  pathname = '/',
  ogImage = DEFAULT_OG,
  noIndex = false,
}) {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const url = `${siteConfig.url}${path === '/' ? '' : path}`;

  return {
    title,
    description,
    // No hreflang: every locale would point at this same URL, which tells Google nothing.
    alternates: {
      canonical: url,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: { index: true, follow: true } },
    openGraph: {
      title,
      description,
      url,
      siteName: 'CostMyDish',
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID,
    name: 'CostMyDish',
    url: siteConfig.url,
    founder: { '@id': FOUNDER_ID },
    logo: { '@type': 'ImageObject', url: `${siteConfig.url}/logo.png`, width: 500, height: 500 },
    email: siteConfig.supportEmail,
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: 'CostMyDish',
    url: siteConfig.url,
    description:
      'Recipe costing software and free food cost calculators for restaurants, bakeries, cafés, caterers and food trucks.',
    publisher: organizationRef(),
  };
}

/** CostMyDish itself, for the homepage: the website first, and the phone app with the same account. */
export function appJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': ['WebApplication', 'MobileApplication'],
    name: 'CostMyDish',
    publisher: organizationRef(),
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web browser, iOS, Android',
    url: siteConfig.url,
    downloadUrl: [siteConfig.appStoreUrl, siteConfig.playStoreUrl],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    description: 'Recipe costing software for home bakers, caterers and restaurants: cost per serving, food cost %, selling price, labels, nutrition and inventory.',
  };
}

/**
 * Free online calculator (no install): WebApplication with a free offer. Used on calculator pages
 * instead of the app itself, which belongs on the homepage only.
 */
export function webAppJsonLd({ name, description, path, datePublished, dateModified }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url: `${siteConfig.url}${path}`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any (web browser)',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    provider: organizationRef(),
    isPartOf: { '@id': WEBSITE_ID },
    // Pages that show the author line also name the author here
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified, author: { '@type': 'Person', '@id': FOUNDER_ID, name: FOUNDER.name, url: `${siteConfig.url}${FOUNDER.path}` } } : {}),
  };
}

/** Article schema for guides and pricing pages; author and publisher point at the one Organization. */
export function articleJsonLd({ headline, description, path, datePublished, dateModified }) {
  const url = `${siteConfig.url}${path}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    url,
    mainEntityOfPage: url,
    image: `${siteConfig.url}/og-image.png`,
    author: { '@type': 'Person', '@id': FOUNDER_ID, name: FOUNDER.name, url: `${siteConfig.url}${FOUNDER.path}` },
    publisher: organizationRef(),
    isPartOf: { '@id': WEBSITE_ID },
    datePublished,
    dateModified,
  };
}

/** The tools of a comparison, in the order of the table. items: [{ name, url }] */
export function itemListJsonLd({ name, items }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, url: item.url })),
  };
}

export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.href.startsWith('http') ? item.href : `${siteConfig.url}${item.href}`,
    })),
  };
}

export function faqJsonLd(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
