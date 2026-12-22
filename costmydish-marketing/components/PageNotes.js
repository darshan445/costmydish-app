import { ArticleLinks, ArticleSources } from '@/components/ArticleBlocks';
import { pageNote, sectionId } from '@/lib/page-notes';

/** Contents list for pages with several sections. headings: string[] */
export function OnThisPage({ headings, className = 'max-w-3xl' }) {
  if (headings.length < 5) return null;
  return (
    <nav aria-label="On this page" className={`mt-10 rounded-2xl border border-border bg-surface-alt p-5 ${className}`}>
      <p className="font-bold text-text">On this page</p>
      <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {headings.map((h2) => (
          <li key={h2}>
            <a href={`#${sectionId(h2)}`} className="inline-block py-1 text-sm text-primary underline">{h2}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** What the page's tool counts, what it leaves out and where its numbers come from. */
export function MethodNote({ path }) {
  const note = pageNote(path);
  if (!note) return null;
  return (
    <section id={sectionId(note.h2)} className="mt-12 max-w-3xl scroll-mt-20">
      <h2 className="text-2xl font-extrabold text-text">{note.h2}</h2>
      {note.note.map((paragraph) => (
        <p key={paragraph} className="mt-4 leading-relaxed text-text-secondary">{paragraph}</p>
      ))}
      <ArticleSources sources={note.sources} />
      <ArticleLinks links={note.links} />
    </section>
  );
}
