import Link from 'next/link';

/** One or more formulas in the site's highlighted box. */
export function FormulaBox({ formula }) {
  if (!formula) return null;
  const lines = Array.isArray(formula) ? formula : [formula];
  return (
    <div className="mt-4 space-y-2 rounded-xl border border-primary/20 bg-primary/5 px-5 py-4 font-semibold text-primary-dark">
      {lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

/**
 * table: { caption, head: string[], rows: string[][], links, wide }. The first cell of each row is its header; links: { first cell: address } makes it a link.
 * wide keeps columns readable on phones; the table then scrolls sideways.
 */
export function ArticleTable({ table }) {
  if (!table) return null;
  // The caption sits outside the scrolling part, so a wide table doesn't push it off the screen
  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-surface">
      <p className="px-4 pt-4 text-base font-bold text-text sm:px-5" aria-hidden="true">{table.caption}</p>
      <div className="overflow-x-auto" role="region" aria-label={table.caption} tabIndex={0}>
        <table className="w-full text-left text-sm" aria-label={table.caption}>
          <thead>
            <tr className="border-b border-border text-text-secondary">
              {table.head.map((cell) => <th key={cell} scope="col" className="px-4 py-3 font-semibold sm:px-5">{cell}</th>)}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[0]} className="border-b border-border align-top last:border-0">
                {row.map((cell, index) => (index === 0
                  ? <th key={table.head[index]} scope="row" className="px-4 py-3 font-semibold text-text sm:px-5">{table.links?.[cell] ? <a href={table.links[cell]} target="_blank" rel="noopener noreferrer" className="text-primary underline">{cell}</a> : cell}</th>
                  : <td key={table.head[index]} className={`px-4 py-3 text-text-secondary sm:px-5 ${table.wide ? 'min-w-[7.5rem]' : ''}`}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** items: [{ h3, body }] short sub-sections under a heading. */
export function ArticleItems({ items }) {
  if (!items) return null;
  return (
    <div className="mt-5 space-y-5">
      {items.map((item) => (
        <div key={item.h3}>
          <h3 className="text-lg font-bold text-text">{item.h3}</h3>
          <p className="mt-1.5 leading-relaxed text-text-secondary">{item.body}</p>
        </div>
      ))}
    </div>
  );
}

/** Pages the figures in a section come from: sources: [{ href, label }]. */
export function ArticleSources({ sources }) {
  if (!sources) return null;
  return (
    <p className="mt-4 text-sm text-text-secondary">
      {sources.length > 1 ? 'Sources: ' : 'Source: '}
      {sources.map((source, index) => (
        <span key={source.href}>
          {index > 0 ? '; ' : ''}
          <a href={source.href} target="_blank" rel="noopener" className="text-primary underline">{source.label}</a>
        </span>
      ))}
      .
    </p>
  );
}

/** One `link` or several `links`: [{ href, label }] to other pages of the site. */
export function ArticleLinks({ link, links }) {
  const all = links ?? (link ? [link] : []);
  if (all.length === 0) return null;
  return (
    <p className="mt-4 flex flex-col items-start gap-2">
      {all.map((item) => (
        <Link key={item.href} href={item.href} className="font-semibold text-primary underline">{item.label}</Link>
      ))}
    </p>
  );
}
