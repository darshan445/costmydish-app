'use client';

import { ArticleItems, ArticleLinks, ArticleSources, ArticleTable, FormulaBox } from '@/components/ArticleBlocks';
import { getLandingPage, resolveCopy, resolveFaqs } from '@/lib/landing-pages';
import { sectionId } from '@/lib/page-notes';
import { useCurrencyCode } from '@/lib/use-currency';

/** A guide section whose worked examples follow the visitor's currency. */
export function GuideSection({ slug, index }) {
  const code = useCurrencyCode();
  const section = getLandingPage(slug)?.sections?.[index];
  if (!section) return null;
  const body = resolveCopy(section.body, code);
  const list = resolveCopy(section.list, code);

  return (
    <section id={sectionId(section.h2)} className="mt-12 scroll-mt-20">
      <h2 className="text-2xl font-extrabold text-text">{section.h2}</h2>
      <FormulaBox formula={section.formula} />
      {body?.map((paragraph) => (
        <p key={paragraph} className="mt-4 leading-relaxed text-text-secondary">{paragraph}</p>
      ))}
      {list ? (
        <ul className="mt-4 space-y-2">
          {list.map((item) => (
            <li key={item} className="flex gap-3 leading-relaxed text-text-secondary">
              <span className="mt-0.5 text-primary">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <ArticleTable table={resolveCopy(section.table, code)} />
      <ArticleItems items={resolveCopy(section.items, code)} />
      <ArticleSources sources={section.sources} />
      <ArticleLinks link={section.link} links={section.links} />
    </section>
  );
}

/** Answer-first block under the H1: the page's main question answered in two sentences. */
export function QuickAnswer({ slug }) {
  const code = useCurrencyCode();
  const answer = getLandingPage(slug)?.quickAnswer;
  if (!answer) return null;
  return (
    <div className="mt-4 max-w-3xl rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:mt-6 sm:p-6">
      <h2 className="text-lg font-bold text-primary-dark">{answer.q}</h2>
      <p className="mt-1.5 text-[15px] leading-normal text-text sm:mt-2 sm:text-base sm:leading-relaxed">{resolveCopy(answer.a, code)}</p>
    </div>
  );
}

export function LandingFaqList({ slug }) {
  const code = useCurrencyCode();
  const faqs = resolveFaqs(getLandingPage(slug)?.faqs ?? [], code);

  return (
    <div className="mt-8 space-y-4">
      {faqs.map((item) => (
        <details key={item.q} className="group rounded-xl border border-border bg-surface px-5 py-4">
          <summary className="cursor-pointer list-none font-semibold text-text marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="flex items-center justify-between gap-4">
              {item.q}
              <span className="shrink-0 text-primary transition group-open:rotate-45">+</span>
            </span>
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
