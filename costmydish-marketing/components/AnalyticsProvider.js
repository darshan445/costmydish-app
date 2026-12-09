'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { analyticsEnabled, initAnalytics, track, trackPageview } from '@/lib/analytics';
import { rememberFirstTouch } from '@/lib/signup-source';

function storeFor(href) {
  if (href.includes('apps.apple.com')) return 'app_store';
  if (href.includes('play.google.com')) return 'google_play';
  if (/\/get(\?|$)/.test(href)) return 'smart_link';
  return null;
}

/** Where on the page a link sits: the nearest data-cta-location, else the section id, else header/footer. */
function locationOf(element) {
  const tagged = element.closest('[data-cta-location]');
  if (tagged) return tagged.getAttribute('data-cta-location');
  if (element.closest('header')) return 'header';
  if (element.closest('footer')) return 'footer';
  const section = element.closest('section[id]');
  return section ? section.id : 'body';
}

/**
 * Page views on every route change, first-touch attribution, and click events for links that
 * need no code of their own: app store badges, sign-up links and template downloads.
 */
export function AnalyticsProvider() {
  const pathname = usePathname();

  useEffect(() => {
    rememberFirstTouch();
    if (analyticsEnabled) trackPageview();
  }, [pathname]);

  useEffect(() => {
    if (!analyticsEnabled) return undefined;
    initAnalytics();

    function onClick(event) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!link) return;
      const href = link.getAttribute('href') ?? '';
      const page = window.location.pathname;
      const location = locationOf(link);

      const store = storeFor(href);
      if (store) {
        track('app_store_click', { store, page, location });
        return;
      }
      if (link.hasAttribute('download')) {
        track('template_download', { file: href.split('/').pop(), page });
        return;
      }
      if (/^\/signup(\?|$)/.test(href)) {
        track('signup_cta_clicked', { location, page, label: link.textContent?.trim().slice(0, 60) });
      }
    }

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}
