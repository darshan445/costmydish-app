import Link from 'next/link';
import { ArticleItems, ArticleLinks, ArticleSources, ArticleTable, FormulaBox } from '@/components/ArticleBlocks';
import { Byline } from '@/components/Byline';
import { MethodNote, OnThisPage } from '@/components/PageNotes';
import { RelatedTools } from '@/components/RelatedTools';
import { CtaSection } from '@/components/CtaSection';
import { JsonLd, articleJsonLd, breadcrumbJsonLd, faqJsonLd, webAppJsonLd } from '@/lib/seo';
import { FREE_PLAN_LIMITS } from '@/lib/plans';
import { pageNote, sectionId } from '@/lib/page-notes';
import { TOOL_PAGES } from '@/lib/tool-pages';

const RELATED = [
  { href: '/food-cost-calculator', label: 'Food cost calculator' },
  { href: '/recipe-cost-calculator', label: 'Recipe cost calculator' },
  { href: '/menu-pricing-calculator', label: 'Menu pricing calculator' },
  { href: '/product-pricing-calculator', label: 'Product pricing calculator' },
  { href: '/profit-margin-calculator', label: 'Profit margin calculator' },
  { href: '/menu-engineering', label: 'Menu engineering matrix' },
  { href: '/catering-pricing-calculator', label: 'Catering calculator' },
  { href: '/how-to-calculate-food-cost', label: 'Food cost formula guide' },
  { href: '/recipe-costing-software', label: 'Best food costing software' },
  ...TOOL_PAGES.map((page) => ({ href: `/${page.slug}`, label: page.label })),
];

function Section({ section }) {
  return (
    <section id={sectionId(section.h2)} className="mt-12 scroll-mt-20">
      <h2 className="text-2xl font-extrabold text-text">{section.h2}</h2>
      <FormulaBox formula={section.formula} />
      {section.body?.map((paragraph) => (
        <p key={paragraph} className="mt-4 leading-relaxed text-text-secondary">{paragraph}</p>
      ))}
      {section.list ? (
        <ul className="mt-4 space-y-2">
          {section.list.map((item) => (
            <li key={item} className="flex gap-3 leading-relaxed text-text-secondary">
              <span className="mt-0.5 text-primary">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <ArticleTable table={section.table} />
      <ArticleItems items={section.items} />
      {section.node ? <div className="mt-5">{section.node}</div> : null}
      <ArticleSources sources={section.sources} />
      <ArticleLinks link={section.link} links={section.links} />
    </section>
  );
}

/**
 * Page shell for the new calculators and guides, in the same style as the /[slug] landing pages:
 * breadcrumb, eyebrow, H1, the tool, the short answer, related tools, sections, sign-up panel, FAQ, all tools, sign-up box.
 * answerFirst puts the short answer above the tool (guides, and pages whose answer is a number people came for);
 * toolLast puts the tool after the sections.
 * kind 'tool' → WebApplication schema; 'guide' → Article schema. Both get FAQPage and BreadcrumbList.
 * published defaults to updated; pass it when a guide has been revised.
 * updated (ISO date) shows the author line and goes into the schema.
 */
export function ToolArticle({ kind, path, crumb, eyebrow, h1, quickAnswer, intro, tool, toolLast = false, answerFirst = kind === 'guide' || toolLast, sections, faqs, metaDescription, updated, published = pageNote(path)?.published ?? updated, campaign }) {
  const toolBlock = <div className="mt-5 sm:mt-8">{tool}</div>;
  const answer = (
    <div className="mt-4 max-w-3xl rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:mt-6 sm:p-6">
      <h2 className="text-lg font-bold text-primary-dark">{quickAnswer.q}</h2>
      <p className="mt-1.5 text-[15px] leading-normal text-text sm:mt-2 sm:text-base sm:leading-relaxed">{quickAnswer.a}</p>
    </div>
  );
  return (
    <>
      <section className="px-4 pb-12 pt-6 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-5xl">
          <nav className="text-sm text-text-secondary" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-text">{crumb}</span>
          </nav>
          <p className="mt-6 hidden rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary sm:inline-block">{eyebrow}</p>
          <h1 className="mt-4 text-2xl font-extrabold leading-tight text-text sm:text-4xl lg:text-5xl">{h1}</h1>
          {updated ? <Byline updated={updated} published={published} /> : null}
          {answerFirst ? answer : null}
          {toolLast ? null : toolBlock}
          {answerFirst ? null : answer}
          {intro ? <p className="mt-5 max-w-3xl text-lg leading-relaxed text-text-secondary">{intro}</p> : null}
          <RelatedTools path={path} />

          <OnThisPage headings={sections.map((section) => section.h2)} />
          <div className="max-w-3xl">
            {sections.map((section) => (
              <Section key={section.h2} section={section} />
            ))}
          </div>
          {toolLast ? toolBlock : null}
          <MethodNote path={path} />

          <div className="mt-12 max-w-3xl rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-8" data-cta-location="article-signup">
            <h2 className="text-xl font-bold text-primary-dark">Know these numbers for every dish</h2>
            <p className="mt-3 leading-relaxed text-text-secondary">
              CostMyDish costs each recipe from what you paid and keeps every dish’s food cost %, margin and price up to date when
              ingredient prices change.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Link href="/signup" className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark">
                Start free
              </Link>
              <span className="text-sm text-text-secondary">Free plan: {FREE_PLAN_LIMITS}. No card.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-alt px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold text-text">Common questions</h2>
          <div className="mt-8 space-y-4">
            {faqs.map((faq) => (
              <details key={faq.q} className="group rounded-xl border border-border bg-surface px-5 py-4">
                <summary className="cursor-pointer list-none font-semibold text-text marker:hidden [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {faq.q}
                    <span className="shrink-0 text-primary transition group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-surface p-8">
          <h2 className="text-lg font-bold text-text">More free tools and guides</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {RELATED.filter((link) => link.href !== path).map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-primary underline">{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaSection campaign={campaign} />

      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', href: '/' }, { name: crumb, href: path }])} />
      <JsonLd data={faqJsonLd(faqs)} />
      <JsonLd
        data={
          kind === 'guide'
            ? articleJsonLd({ headline: h1, description: metaDescription, path, datePublished: published, dateModified: updated })
            : webAppJsonLd({ name: h1, description: metaDescription, path, datePublished: published, dateModified: updated })
        }
      />
    </>
  );
}
