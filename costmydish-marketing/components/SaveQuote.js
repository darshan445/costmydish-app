'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { track } from '@/lib/analytics';
import { FREE_QUOTES } from '@/lib/plans';
import { keepPendingQuote, PENDING_QUOTE_PATH } from '@/lib/pending-quote';

/** Takes what was typed on a public quote or invoice form into an account. build(): from lib/quote.js, made when it is tapped. */
export function SaveQuote({ build }) {
  const page = usePathname();
  const signedIn = useSignedIn();
  const next = encodeURIComponent(PENDING_QUOTE_PATH);
  const keep = (via) => {
    keepPendingQuote(build());
    track('save_quote_cta_clicked', { page, via });
  };
  return (
    <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4" data-cta-location="quote-save">
      <p className="text-sm font-bold text-primary-dark">Save this in your account</p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">Keep every quote in one place, add recipes you have costed, and see your profit next to the price. {FREE_QUOTES} quotes are free.</p>
      <Link href={signedIn ? PENDING_QUOTE_PATH : `/signup?next=${next}&from=calculator`} onClick={() => keep(signedIn ? 'account' : 'signup')} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-white hover:bg-primary-dark">{signedIn ? 'Save in my account' : 'Save this free'}</Link>
      {signedIn ? null : <Link href={`/login?next=${next}`} onClick={() => keep('login')} className="ml-3 inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline hover:text-primary">I have an account</Link>}
    </div>
  );
}
