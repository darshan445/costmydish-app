import Link from 'next/link';
import { relatedTools } from '@/lib/related-tools';

/** A short row of the pages people need next, right under the tool. The full list stays at the bottom of the page. */
export function RelatedTools({ path }) {
  const links = relatedTools(path);
  if (links.length === 0) return null;
  return (
    <nav aria-label="Related tools" className="mt-6 max-w-5xl">
      <p className="text-sm font-bold text-text">Related tools</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/5">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
