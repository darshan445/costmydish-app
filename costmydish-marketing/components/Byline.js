import Link from 'next/link';
import { FOUNDER } from '@/lib/seo';

function formatDate(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** "By Darshan, founder of CostMyDish · Updated 4 December 2026" under a guide's H1. */
export function Byline({ updated }) {
  return (
    <p className="mt-4 text-sm text-text-secondary">
      By{' '}
      <Link href={FOUNDER.path} className="font-semibold text-text underline decoration-border underline-offset-2 hover:text-primary">
        {FOUNDER.name}
      </Link>
      , founder of CostMyDish
      {updated ? (
        <>
          {' · '}Updated <time dateTime={updated}>{formatDate(updated)}</time>
        </>
      ) : null}
    </p>
  );
}
