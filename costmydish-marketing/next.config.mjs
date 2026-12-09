// PostHog reverse proxy: the browser sends events to /ingest on our own domain, so ad blockers
// that block *.posthog.com don't drop them. Region follows NEXT_PUBLIC_POSTHOG_HOST (US or EU).
const POSTHOG_HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/+$/, '');
const POSTHOG_ASSETS_HOST = POSTHOG_HOST.replace('://us.', '://us-assets.').replace('://eu.', '://eu-assets.');

/** @type {import('next').NextConfig} */
const nextConfig = {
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
  async redirects() {
    return [
      { source: '/restaurant-menu-costing', destination: '/menu-pricing-calculator', permanent: true },
    ];
  },
};

export default nextConfig;
