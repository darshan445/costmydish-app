import { appStoreLink, playStoreLink } from '@/lib/site';

/** Small text links to the phone app. The website comes first, so these only sit in the footer and on the pricing and support pages. */
export function AppLinks({ campaign = 'website', className = 'font-semibold text-primary underline' }) {
  return (
    <>
      <a href={appStoreLink(campaign)} target="_blank" rel="noopener noreferrer" className={className}>App Store</a>
      {' or '}
      <a href={playStoreLink(campaign)} target="_blank" rel="noopener noreferrer" className={className}>Google Play</a>
    </>
  );
}
