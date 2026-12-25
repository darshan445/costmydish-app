import Link from 'next/link';
import { FOUNDER } from '@/lib/seo';

function formatDate(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** "By Darsh, founder of CostMyDish · Published October 28, 2026 · Updated December 22, 2026" under the H1. */
export function Byline({ updated, published }) {
  return (
    <p className="mt-3 text-sm text-text-secondary sm:mt-4">
      By{' '}
      <Link href={FOUNDER.path} rel="author" className="font-semibold text-text underline decoration-border underline-offset-2 hover:text-primary">
        {FOUNDER.name}
      </Link>
      , founder of CostMyDish
      {published && published !== updated ? (
        <>
          {' · '}Published <time dateTime={published}>{formatDate(published)}</time>
        </>
      ) : null}
      {updated ? (
        <>
          {' · '}{published === updated ? 'Published and updated' : 'Updated'} <time dateTime={updated}>{formatDate(updated)}</time>
        </>
      ) : null}
    </p>
  );
}
