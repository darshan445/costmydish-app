import Link from 'next/link';
import { Byline } from '@/components/Byline';
import { MethodNote, OnThisPage } from '@/components/PageNotes';
import { CtaSection } from '@/components/CtaSection';
import { CHECKED_ON_TEXT } from '@/lib/competitors';
import { BUSINESS_ANNUAL_PER_MONTH_PRICE, BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE } from '@/lib/plans';
import { pageNote, sectionId } from '@/lib/page-notes';
import { JsonLd, articleJsonLd, breadcrumbJsonLd, faqJsonLd, itemListJsonLd } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

function FaqList({ faqs }) {
  return (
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
  );
}

/** Side-by-side table; on phones each tool becomes a card so nothing needs sideways scrolling. */
export function ComparisonTable({ rows }) {
  const columns = [
    ['price', 'Price (as listed)'],
    ['platforms', 'Platforms'],
    ['bestFor', 'Best for'],
    ['inventory', 'Inventory, ordering, invoices'],
    ['labels', 'Nutrition labels'],
  ];
  return (
    <>
      <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-border md:block">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-surface-alt">
            <tr>
              <th className="px-4 py-3 font-bold text-text">Tool</th>
              {columns.map(([key, label]) => (
                <th key={key} className="px-4 py-3 font-bold text-text">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className={`border-t border-border align-top ${row.name === 'CostMyDish' ? 'bg-primary/5' : 'bg-surface'}`}>
                <td className="px-4 py-3 font-bold text-text">
                  {row.name}
                  {row.source ? (
                    <a href={row.source.href} target="_blank" rel="noopener nofollow" className="mt-1 block text-xs font-normal text-primary underline">
                      Source
                    </a>
                  ) : null}
                </td>
                {columns.map(([key]) => (
                  <td key={key} className="px-4 py-3 text-text-secondary">{row[key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 space-y-3 md:hidden">
        {rows.map((row) => (
          <div key={row.name} className={`rounded-2xl border border-border p-4 ${row.name === 'CostMyDish' ? 'bg-primary/5' : 'bg-surface'}`}>
            <p className="font-bold text-text">{row.name}</p>
            <dl className="mt-2 space-y-1.5 text-sm">
              {columns.map(([key, label]) => (
                <div key={key}>
                  <dt className="inline font-semibold text-text">{label}: </dt>
                  <dd className="inline text-text-secondary">{row[key]}</dd>
                </div>
              ))}
            </dl>
            {row.source ? (
              <a href={row.source.href} target="_blank" rel="noopener nofollow" className="mt-2 inline-block text-xs text-primary underline">
                Source: {row.source.label}
              </a>
            ) : null}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-text-secondary">
        Prices and features as shown on each vendor’s own pricing page on {CHECKED_ON_TEXT}, in US dollars. They change: check the
        linked page before you buy.
      </p>
    </>
  );
}

export function BusinessPlanPitch() {
  return (
    <section className="mt-12 rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-8" data-cta-location="business-pitch">
      <h2 className="text-2xl font-extrabold text-primary-dark">CostMyDish Business: {BUSINESS_MONTHLY_PRICE}/month</h2>
      <p className="mt-3 leading-relaxed text-text-secondary">
        Unlimited dishes, ingredients, quotes and invoices, nutrition labels for every dish, a wholesale price list and past
        inventory counts, all on the website. {BUSINESS_ANNUAL_PRICE} a year works out at {BUSINESS_ANNUAL_PER_MONTH_PRICE} a month. Start on the free plan
        and upgrade when your menu grows: no setup, no sales call.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Link href="/signup" className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark">
          Start free
        </Link>
        <Link href="/#pricing" className="text-sm font-semibold text-primary underline">See all plans</Link>
      </div>
    </section>
  );
}

/**
 * Comparison / alternative article: answer first, the table, sections, Business plan pitch, FAQ.
 * sections: [{ h2, body?: string[], list?: string[] }]
 */
export function ComparisonArticle({ path, crumb, h1, updated, published = pageNote(path)?.published ?? updated, shortAnswer, rows, sections, faqs, description, campaign }) {
  return (
    <>
      <div className="px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-5xl">
          <nav className="text-sm text-text-secondary" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-text">{crumb}</span>
          </nav>
          <h1 className="mt-6 text-3xl font-extrabold leading-tight text-text sm:text-4xl">{h1}</h1>
          <Byline updated={updated} published={published} />
          <div className="mt-6 max-w-3xl rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-primary-dark">The short answer</h2>
            <p className="mt-2 leading-relaxed text-text">{shortAnswer}</p>
          </div>

          <OnThisPage headings={['Side by side', ...sections.map((section) => section.h2)]} />

          <section id="side-by-side" className="mt-12 scroll-mt-20">
            <h2 className="text-2xl font-extrabold text-text">Side by side</h2>
            <ComparisonTable rows={rows} />
          </section>

          <div className="max-w-3xl">
            {sections.map((section) => (
              <section key={section.h2} id={sectionId(section.h2)} className="mt-12 scroll-mt-20">
                <h2 className="text-2xl font-extrabold text-text">{section.h2}</h2>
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
                {section.links ? (
                  <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                    {section.links.map((link) => (
                      <Link key={link.href} href={link.href} className="font-semibold text-primary underline">{link.label}</Link>
                    ))}
                  </p>
                ) : null}
              </section>
            ))}

            <MethodNote path={path} />
            <BusinessPlanPitch />
          </div>
        </div>
      </div>

      <section className="bg-surface-alt px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold text-text">Common questions</h2>
          <FaqList faqs={faqs} />
        </div>
      </section>

      <CtaSection campaign={campaign} />

      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', href: '/' }, { name: crumb, href: path }])} />
      <JsonLd data={faqJsonLd(faqs)} />
      <JsonLd data={itemListJsonLd({ name: h1, items: rows.map((row) => ({ name: row.name, url: row.source?.href ?? siteConfig.url })) })} />
      <JsonLd data={articleJsonLd({ headline: h1, description, path, datePublished: published, dateModified: updated })} />
    </>
  );
}
