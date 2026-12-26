// PostHog reverse proxy: the browser sends events to /ingest on our own domain, so ad blockers
// that block *.posthog.com don't drop them. Region follows NEXT_PUBLIC_POSTHOG_HOST (US or EU).
const POSTHOG_HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/+$/, '');
const POSTHOG_ASSETS_HOST = POSTHOG_HOST.replace('://us.', '://us-assets.').replace('://eu.', '://eu-assets.');

// Other addresses the dev server answers fully, e.g. DEV_ALLOWED_ORIGINS=192.168.1.20 to test from a phone. Comma-separated; dev only.
const DEV_ORIGINS = (process.env.DEV_ALLOWED_ORIGINS || '').split(',').map((host) => host.trim()).filter(Boolean);

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  ...(DEV_ORIGINS.length ? { allowedDevOrigins: DEV_ORIGINS } : {}),
  turbopack: {
    root: import.meta.dirname,
  },
  // PostHog's API paths end in a slash; Next must not redirect them
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: '/ingest/static/:path*', destination: `${POSTHOG_ASSETS_HOST}/static/:path*` },
      { source: '/ingest/array/:path*', destination: `${POSTHOG_ASSETS_HOST}/array/:path*` },
      { source: '/ingest/:path*', destination: `${POSTHOG_HOST}/:path*` },
    ];
  },
  // Share images and the manifest were showing up in Search Console as "crawled, not indexed".
  // A noindex header keeps them out of the index while social crawlers (which honour robots.txt) can still fetch them.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      { source: '/og/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { source: '/manifest.webmanifest', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      // The letters in downloaded PDFs. They never change, so a browser gets them once.
      { source: '/fonts/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
  async redirects() {
    return [
      { source: '/restaurant-menu-costing', destination: '/menu-pricing-calculator', permanent: true },
      // Merged into one guide (Dec 2026): the formula, food cost % and how-to now live on one page
      { source: '/food-cost-percentage', destination: '/how-to-calculate-food-cost', permanent: true },
      { source: '/food-cost-percentage-calculator', destination: '/how-to-calculate-food-cost', permanent: true },
      { source: '/portion-cost-calculator', destination: '/food-cost-calculator', permanent: true },
    ];
  },
};

export default nextConfig;
