import Link from 'next/link';
import { Byline } from '@/components/Byline';
import { CateringPlanner } from '@/components/CateringPlanner';
import { MenuPriceList } from '@/components/MenuPriceList';
import { MethodNote, OnThisPage } from '@/components/PageNotes';
import { CtaSection } from '@/components/CtaSection';
import { FoodCostCalculator } from '@/components/FoodCostCalculator';
import { RelatedTools } from '@/components/RelatedTools';
import { TemplateDownloads } from '@/components/TemplateDownloads';
import { GuideSection, LandingFaqList, QuickAnswer } from '@/components/LandingCopy';
import { SEO_LANDING_PAGES, resolveFaqs } from '@/lib/landing-pages';
import { popularPricingItems, pricingSellerTitle } from '@/lib/pricing-items';
import { pageNote } from '@/lib/page-notes';
import { TOOL_PAGES } from '@/lib/tool-pages';
import { JsonLd, articleJsonLd, breadcrumbJsonLd, faqJsonLd, webAppJsonLd } from '@/lib/seo';

function RelatedLinks({ currentSlug }) {
  const others = SEO_LANDING_PAGES.filter((page) => page.slug !== currentSlug);
  const groups = [
    { title: 'Free calculators', pages: others.filter((page) => page.kind === 'tool') },
    { title: 'Food costing guides', pages: others.filter((page) => page.kind === 'guide') },
  ];

  return (
    <section className="px-4 py-12 sm:px-6">
      <div className="mx-auto grid max-w-5xl gap-8 rounded-2xl border border-border bg-surface p-8 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <div key={group.title}>
            <h2 className="text-lg font-bold text-text">{group.title}</h2>
            <ul className="mt-3 space-y-2">
              {group.pages.map((page) => (
                <li key={page.slug}>
                  <Link href={`/${page.slug}`} className="text-sm text-primary underline">{page.navLabel}</Link>
                </li>
              ))}
              {group.title === 'Free calculators' ? (
                <>
                  <li><Link href="/product-pricing-calculator" className="text-sm text-primary underline">Product pricing calculator</Link></li>
                  <li><Link href="/profit-margin-calculator" className="text-sm text-primary underline">Profit margin calculator</Link></li>
                  <li><Link href="/recipe-costing-software" className="text-sm text-primary underline">Best food costing software</Link></li>
                </>
              ) : (
                <>
                  <li><Link href="/menu-engineering" className="text-sm text-primary underline">Menu engineering</Link></li>
                  <li><Link href="/pricing" className="text-sm font-semibold text-primary underline">How to price cupcakes, pizza, lattes & more →</Link></li>
                </>
              )}
            </ul>
          </div>
        ))}
        <div>
          <h2 className="text-lg font-bold text-text">What does it cost to make?</h2>
          <ul className="mt-3 space-y-2">
            {popularPricingItems().map((item) => (
              <li key={item.slug}>
                <Link href={`/pricing/${item.slug}`} className="text-sm text-primary underline">{pricingSellerTitle(item)}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <h2 className="text-lg font-bold text-text">Kitchen tools and templates</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {TOOL_PAGES.map((page) => (
              <li key={page.slug}>
                <Link href={`/${page.slug}`} className="text-sm text-primary underline">{page.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function SeoLandingPage({ page }) {
  const path = `/${page.slug}`;
  const isGuide = page.kind === 'guide';
  const published = page.datePublished ?? pageNote(path)?.published ?? '2026-10-28';
  const sections = page.sections ?? [];
  const calculatorIndex = page.calculatorAfterSection;
  const calculatorAtTop = calculatorIndex == null;
  const calculator = page.calculator ? (
    <div className="mt-6 sm:mt-10">
      <FoodCostCalculator {...page.calculator} />
    </div>
  ) : null;

  // Calculators open with the tool, then the answer. answerFirst keeps the older order for a page that ranks well with it.
  const toolFirst = !isGuide && calculatorAtTop && !page.answerFirst;
  const intro = (
    <>
      <QuickAnswer slug={page.slug} />
      {/* compactIntro: the quick answer already says what the subtitle would */}
      {page.compactIntro ? null : <p className="mt-5 max-w-3xl text-lg leading-relaxed text-text-secondary">{page.subtitle}</p>}
    </>
  );

  return (
    <>
      <section className="px-4 pb-12 pt-6 sm:px-6 sm:pt-14">
        <div className={`mx-auto ${isGuide ? 'max-w-3xl' : 'max-w-6xl'}`}>
          <nav className="text-sm text-text-secondary" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-text">{page.navLabel}</span>
          </nav>

          <p className="mt-6 hidden rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary sm:inline-block">
            {page.eyebrow}
          </p>
          <h1 className="mt-4 text-2xl font-extrabold leading-tight text-text sm:text-4xl lg:text-5xl">
            {page.h1}
          </h1>
          {isGuide || page.dateModified ? <Byline updated={page.dateModified ?? '2026-12-04'} published={published} /> : null}
          {toolFirst ? null : intro}

          {page.downloads ? <TemplateDownloads downloads={page.downloads} /> : null}

          {page.planner === 'catering' ? (
            <div className="mt-6 sm:mt-10">
              <CateringPlanner />
            </div>
          ) : null}

          {calculatorAtTop ? calculator : null}
          {page.menuList ? <div className="mt-6"><MenuPriceList /></div> : null}
          {toolFirst ? intro : null}
          <RelatedTools path={path} />
          <OnThisPage headings={sections.map((section) => section.h2)} />

          {sections.map((section, index) => (
            <div key={section.h2}>
              <GuideSection slug={page.slug} index={index} />
              {index === calculatorIndex ? calculator : null}
              {(page.extraCalculators ?? []).filter((extra) => extra.afterSection === index).map(({ afterSection, ...extra }) => (
                <div key={`${afterSection}-${extra.mode}`} className="mt-8">
                  <FoodCostCalculator {...extra} />
                </div>
              ))}
            </div>
          ))}

          <MethodNote path={path} />

          {page.secondCalculator ? (
            <div className="mt-12">
              <FoodCostCalculator {...page.secondCalculator} />
            </div>
          ) : null}

          <div className={`mt-12 rounded-2xl border border-border bg-surface p-6 sm:p-8 ${isGuide ? '' : 'max-w-4xl'}`} data-cta-location="bullets">
            <h2 className="text-xl font-bold text-text">{page.bulletsTitle}</h2>
            <ul className="mt-5 space-y-3">
              {page.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-3 text-sm leading-relaxed text-text sm:text-base">
                  <span className="mt-0.5 text-primary">✓</span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                href="/signup"
                className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark"
              >
                Start free
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-alt px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold text-text">Common questions</h2>
          <LandingFaqList slug={page.slug} />
        </div>
      </section>

      <RelatedLinks currentSlug={page.slug} />

      <CtaSection campaign={page.slug} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', href: '/' },
          { name: page.navLabel, href: path },
        ])}
      />
      <JsonLd data={faqJsonLd(resolveFaqs(page.faqs))} />
      <JsonLd
        data={
          isGuide
            ? articleJsonLd({
                headline: page.h1,
                description: page.metaDescription,
                path,
                datePublished: published,
                dateModified: page.dateModified ?? '2026-12-04',
              })
            : webAppJsonLd({ name: page.h1, description: page.metaDescription, path, datePublished: page.dateModified ? published : undefined, dateModified: page.dateModified })
        }
      />
    </>
  );
}
