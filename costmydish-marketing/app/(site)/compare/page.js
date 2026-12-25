import Link from 'next/link';
import { Byline } from '@/components/Byline';
import { CtaSection } from '@/components/CtaSection';
import { FREE_PLAN_LIMITS } from '@/lib/plans';
import { JsonLd, breadcrumbJsonLd, buildPageMetadata, faqJsonLd } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

const UPDATED = '2026-12-23';

export const metadata = buildPageMetadata({
  title: 'CostMyDish vs Spreadsheets, meez and Other Costing Tools',
  description:
    'Which costing tool fits your business? Spreadsheets, platforms such as meez, MarketMan and xtraCHEF, bakery tools and CostMyDish, compared by business type.',
  pathname: '/compare',
});

/** Who each option suits. Competitor details are kept general: check their sites for current plans and prices. */
const OPTIONS = [
  {
    name: 'Excel or Google Sheets',
    bestFor: 'A one-off calculation, or if you enjoy building formulas',
    good: ['Free and flexible', 'You control every formula', 'Easy to share a file'],
    watchOut: [
      'Unit mix-ups (kg vs g, cups vs ml) quietly break formulas',
      'Every supplier price change means editing every recipe by hand',
      'Awkward on a phone in the kitchen',
    ],
    vsCostMyDish:
      'CostMyDish converts units for you, keeps each ingredient price in one Library and recalculates every dish when a price changes.',
    link: { href: '/recipe-costing-template', label: 'Prefer a spreadsheet? Get our free template →' },
  },
  {
    name: 'Enterprise kitchen platforms (meez, MarketMan, Apicbase, xtraCHEF)',
    bestFor: 'Restaurant groups and multi-site kitchens that need inventory, ordering, invoices or POS integration',
    good: ['Inventory, purchasing and invoice processing', 'Integrations with POS and accounting tools', 'Team roles and multi-location reporting'],
    watchOut: [
      'Usually a monthly subscription and a setup process',
      'More than a single kitchen, café or home baker needs if the goal is just costing and pricing',
    ],
    vsCostMyDish:
      'CostMyDish focuses on the core job, costing recipes and setting prices, with a free plan and no setup. On the website it also has quotes, an inventory count, a receipt scan and nutrition labels. For supplier orders, a register (POS) link or several sites, an enterprise platform is the better fit.',
  },
  {
    name: 'Bakery and maker tools (for example Stocksmith, formerly Craftybase)',
    bestFor: 'Bakers and makers who also want inventory and batch tracking',
    good: ['Made for batch production', 'Material and inventory tracking'],
    watchOut: ['Built around making products more than menu dishes', 'Check the plan you need before you commit'],
    vsCostMyDish:
      'CostMyDish covers baked goods and menu dishes in one place, including selling one recipe several ways (whole cake and by the slice).',
    link: { href: '/bakery-pricing-calculator', label: 'Try the free bakery pricing calculator →' },
  },
  {
    name: 'Online food cost calculators',
    bestFor: 'A quick check of a single recipe',
    good: ['Free, nothing to install'],
    watchOut: ['Nothing is saved, so you start again next time', 'Prices don’t update across your recipes'],
    vsCostMyDish:
      'Our own calculators are free to use without an account, and a free account keeps your dishes and prices when you want to save them.',
    link: { href: '/food-cost-calculator', label: 'Use the free food cost calculator →' },
  },
];

const BY_BUSINESS = [
  ['Home baker or cake maker', 'CostMyDish, or a spreadsheet if you only price a few items'],
  ['Café, food truck or single restaurant', 'CostMyDish'],
  ['Caterer quoting per guest', 'CostMyDish (cost the menu, divide by guests)'],
  ['Restaurant group with inventory and invoices to manage', 'An enterprise platform such as meez, MarketMan or Apicbase'],
  ['Restaurant already using Toast POS with heavy invoice volume', 'xtraCHEF by Toast'],
];

const FAQS = [
  {
    q: 'What is the best food cost calculator for restaurants?',
    a: 'It depends on what you need. For a single restaurant, café or food truck that wants to cost recipes, see food cost % and set prices quickly, CostMyDish is free to start and works in any browser. For restaurant groups that also need inventory, purchasing and invoice automation, an enterprise platform such as meez, MarketMan or Apicbase is a better fit.',
  },
  {
    q: 'Is CostMyDish free?',
    a: `Yes. The free plan includes ${FREE_PLAN_LIMITS}, with no credit card. The online calculators on this site are free without an account.`,
  },
  {
    q: 'Can I move from a spreadsheet to CostMyDish?',
    a: 'Yes. If you use our costing template, choose the file on the template page and the recipe opens in your account. From other sheets, type each ingredient once with what you paid. It is saved to your Library for the next dish.',
  },
  {
    q: 'Does CostMyDish do inventory or ordering?',
    a: 'It has an inventory count and a receipt scan that updates your prices, both on the website. It does not send orders to suppliers, connect to a register or handle several locations. For those, look at an enterprise kitchen platform.',
  },
];

export default function ComparePage() {
  return (
    <>
      <div className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-4xl">
          <nav className="text-sm text-text-secondary" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-text">Compare</span>
          </nav>

          <h1 className="mt-6 text-3xl font-extrabold text-text sm:text-4xl">
            Which food cost tool is right for you?
          </h1>
          <Byline updated={UPDATED} />
          <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-primary-dark">The short answer</h2>
            <p className="mt-2 leading-relaxed text-text">
              If you run one kitchen, a café, a food truck or a home bakery and want to know what each dish costs and what to charge,
              CostMyDish does that in your browser, free to start. If you run several sites and need inventory, ordering and invoice
              automation, an enterprise platform is worth paying for. A spreadsheet is fine for a handful of recipes.
            </p>
          </div>

          <section className="mt-12">
            <h2 className="text-2xl font-extrabold text-text">Best option by type of business</h2>
            <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-surface-alt">
                  <tr>
                    <th className="px-5 py-3 font-bold text-text">Your business</th>
                    <th className="px-5 py-3 font-bold text-text">Good fit</th>
                  </tr>
                </thead>
                <tbody>
                  {BY_BUSINESS.map(([business, fit]) => (
                    <tr key={business} className="border-t border-border bg-surface">
                      <td className="px-5 py-3 font-semibold text-text">{business}</td>
                      <td className="px-5 py-3 text-text-secondary">{fit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-12">
            <h2 className="text-2xl font-extrabold text-text">CostMyDish compared with each option</h2>
            <div className="mt-6 space-y-6">
              {OPTIONS.map((item) => (
                <article key={item.name} className="rounded-2xl border border-border bg-surface p-6">
                  <h3 className="text-xl font-bold text-text">{item.name}</h3>
                  <p className="mt-2 text-sm text-text-secondary">
                    <strong className="text-text">Best for:</strong> {item.bestFor}
                  </p>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Strengths</p>
                      <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                        {item.good.map((point) => <li key={point}>• {point}</li>)}
                      </ul>
                      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-text-secondary">Watch out for</p>
                      <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                        {item.watchOut.map((point) => <li key={point}>• {point}</li>)}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-primary/5 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">CostMyDish</p>
                      <p className="mt-2 text-sm leading-relaxed text-text">{item.vsCostMyDish}</p>
                      {item.link ? (
                        <Link href={item.link.href} className="mt-3 inline-block text-sm font-semibold text-primary underline">
                          {item.link.label}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="mt-12">
            <h2 className="text-2xl font-extrabold text-text">What CostMyDish does</h2>
            <ul className="mt-4 space-y-2 text-text-secondary">
              {[
                'Costs any recipe from what you paid, with automatic unit conversion and waste %',
                'Shows cost per serving, food cost % and a suggested selling price',
                'Keeps every ingredient price in one Library: change it once, every dish updates',
                'Lets you sell one recipe several ways (whole and by the slice) with profit for each',
                'Scales a batch, makes US nutrition and ingredient labels, counts inventory and reads receipts (on the website)',
                'Works in any currency, in your browser, with iPhone and Android apps for the core costing',
              ].map((point) => (
                <li key={point} className="flex gap-3 leading-relaxed">
                  <span className="mt-0.5 text-primary">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm"><Link href="/recipe-costing-software" className="font-semibold text-primary underline">Prices and limits of eight tools side by side →</Link></p>
            <p className="mt-4 text-sm text-text-secondary">
              Competitor features and prices change. Check each vendor’s site for their current plans.
            </p>
          </section>
        </div>
      </div>

      <section className="bg-surface-alt px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold text-text">Common questions</h2>
          <div className="mt-8 space-y-4">
            {FAQS.map((faq) => (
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

      <CtaSection campaign="compare" />
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', href: '/' }, { name: 'Compare', href: '/compare' }])} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Which food cost tool is right for you?',
          url: `${siteConfig.url}/compare`,
          dateModified: UPDATED,
        }}
      />
    </>
  );
}
