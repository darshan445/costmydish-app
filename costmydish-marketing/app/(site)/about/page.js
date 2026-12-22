import Link from 'next/link';
import { CtaSection } from '@/components/CtaSection';
import { JsonLd, breadcrumbJsonLd, buildPageMetadata, founderJsonLd } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

export const metadata = buildPageMetadata({
  title: 'About CostMyDish: Built From a Restaurant and Bakery Family',
  description:
    'CostMyDish was built by Darsh, a software engineer whose father runs a restaurant and mother runs a bakery, to make food costing simple for small businesses.',
  pathname: '/about',
});

export default function AboutPage() {
  return (
    <>
      <section className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <nav className="text-sm text-text-secondary" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-text">About</span>
          </nav>

          <p className="mt-6 text-sm font-bold uppercase tracking-wider text-primary">About CostMyDish</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight text-text sm:text-4xl">
            Built by a restaurant and bakery family
          </h1>

          <div className="mt-8 space-y-5 text-lg leading-relaxed text-text-secondary">
            <p id="founder">
              Hi, I’m <strong className="text-text">Darsh</strong>, the founder of CostMyDish. I’m a software engineer, but I grew up
              around food businesses: my father runs a restaurant and my mother runs a bakery.
            </p>
            <p>
              I saw the same problem in both. Ingredient prices kept moving, and working out what a dish or a cake really cost meant a
              notebook, a calculator or a spreadsheet that broke whenever the units didn’t match. Most of the time, prices were set by
              feel, and margins disappeared without anyone noticing.
            </p>
            <p>
              The software that did solve it was built for restaurant groups, with monthly fees and onboarding to match. Small kitchens,
              home bakers, cafés and food trucks needed something simpler: type in what you paid, see what each dish costs and what to
              charge.
            </p>
            <p>
              So I built CostMyDish. It does the food cost maths the way a kitchen needs it: unit conversions, waste, cost per serving,
              food cost % and a selling price, on your phone or on the web, in any currency.
            </p>
            <p>
              I also write the guides and build the free calculators on this site. The formulas are standard kitchen
              maths, and figures from other people link to where they came from. If you find a mistake, tell me and I’ll fix it.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <Link href="/food-cost-calculator" className="rounded-2xl border border-border bg-surface p-5 transition hover:border-primary/30 hover:shadow-md">
              <p className="font-bold text-text">Try the free calculator</p>
              <p className="mt-1 text-sm text-text-secondary">Cost a dish right now, no sign-up.</p>
            </Link>
            <Link href="/pricing" className="rounded-2xl border border-border bg-surface p-5 transition hover:border-primary/30 hover:shadow-md">
              <p className="font-bold text-text">Read the pricing guides</p>
              <p className="mt-1 text-sm text-text-secondary">What cupcakes, pizza, lattes and more cost to make.</p>
            </Link>
          </div>

          <p className="mt-10 text-sm text-text-secondary">
            Questions or ideas? Write to{' '}
            <Link href="/contact" className="font-semibold text-primary underline">our support team</Link>.
          </p>
        </div>
      </section>

      <CtaSection campaign="about" />

      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', href: '/' }, { name: 'About', href: '/about' }])} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About CostMyDish',
          url: `${siteConfig.url}/about`,
          mainEntity: { '@id': `${siteConfig.url}/#organization` },
        }}
      />
      <JsonLd data={founderJsonLd()} />
    </>
  );
}
