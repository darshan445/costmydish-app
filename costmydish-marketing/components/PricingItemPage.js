import Link from 'next/link';
import { Byline } from '@/components/Byline';
import { CostYourOwnCta } from '@/components/CostYourOwnCta';
import { CtaSection } from '@/components/CtaSection';
import { FoodCostCalculator } from '@/components/FoodCostCalculator';
import { PricingAnswer, PricingFaqList, PricingStats, PricingWorkedExample } from '@/components/PricingItemExample';
import {
  PRICING_CATEGORIES,
  computePricingExample,
  crossCategoryPricingItems,
  pricingItemFaqs,
  pricingItemHeading,
  pricingQuestion,
  pricingSellerTitle,
  relatedPricingItems,
} from '@/lib/pricing-items';
import { JsonLd, articleJsonLd, breadcrumbJsonLd, faqJsonLd } from '@/lib/seo';

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function shortName(item) {
  return item.name.replace(/^an? /, '');
}

/** Link text for a pricing guide, phrased the way people search. */
export function pricingItemTitle(item) {
  return pricingSellerTitle(item);
}

const UPDATED = '2026-12-09';

/** Keyword anchors to the calculators and the food cost guide, on every pricing guide. */
const CORE_LINKS = [
  { href: '/food-cost-calculator', label: 'Food cost calculator' },
  { href: '/recipe-cost-calculator', label: 'Recipe cost calculator' },
  { href: '/menu-pricing-calculator', label: 'Menu pricing calculator' },
  { href: '/profit-margin-calculator', label: 'Profit margin calculator' },
  { href: '/how-to-calculate-food-cost', label: 'Food cost formula and food cost percentage' },
  { href: '/catering-pricing-calculator', label: 'Catering calculator' },
];

/** Bakery guides link to each other and to the cake and bakery calculators. */
const BAKERY_LINKS = [
  { href: '/bakery-pricing-calculator', label: 'Bakery pricing calculator' },
  { href: '/cake-pricing-calculator', label: 'Cake pricing calculator' },
  { href: '/how-to-price-cakes', label: 'How to price cakes' },
  { href: '/pricing/cupcakes', label: 'How much to charge for cupcakes' },
  { href: '/pricing/cookies', label: 'How to price cookies' },
  { href: '/recipe-cost-calculator', label: 'Recipe cost calculator' },
  { href: '/how-to-calculate-food-cost', label: 'Food cost formula and food cost percentage' },
];

export function PricingItemPage({ item }) {
  const category = PRICING_CATEGORIES[item.category];
  const example = computePricingExample(item);
  const { recipe } = item;
  const path = `/pricing/${item.slug}`;
  // Static HTML and structured data use the item's own currency; the visible copy follows the visitor's
  const faqs = pricingItemFaqs(item);

  // Rotating siblings, so every guide in a category gets linked (a fixed first-8 list left five guides with one inlink)
  const related = relatedPricingItems(item, 6);
  const crossLinks = crossCategoryPricingItems(item);

  return (
    <>
      <section className="px-4 pb-12 pt-10 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-3xl">
          <nav className="text-sm text-text-secondary" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <Link href="/pricing" className="hover:text-primary">Pricing guides</Link>
            <span className="mx-2">/</span>
            <span className="text-text">{capitalize(shortName(item))}</span>
          </nav>

          <p className="mt-6 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
            Pricing guide · {category.label}
          </p>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight text-text sm:text-4xl lg:text-5xl">
            {pricingItemHeading(item)}
          </h1>
          <Byline updated={UPDATED} />
          <PricingAnswer item={item} question={pricingQuestion(item)} />
          <p className="mt-5 text-lg leading-relaxed text-text-secondary">{item.intro}</p>

          <PricingStats item={item} />

          <CostYourOwnCta
            recipe={recipe}
            recipeCurrency={item.currency}
            dishLabel={shortName(item)}
            target={example.target}
            variant="banner"
          />

          <div className="mt-10">
            <FoodCostCalculator
              recipe={recipe}
              recipeCurrency={item.currency}
              defaultTarget={example.target}
              title={`${capitalize(shortName(item))} cost calculator`}
            />
          </div>

          <p className="mt-4 text-sm leading-relaxed text-text-secondary">
            Costing a different recipe? Use the free{' '}
            {item.category === 'bakery' ? (
              <Link href="/bakery-pricing-calculator" className="font-semibold text-primary underline">bakery pricing calculator</Link>
            ) : (
              <Link href="/food-cost-calculator" className="font-semibold text-primary underline">food cost calculator</Link>
            )}{' '}
            or the{' '}
            <Link href="/recipe-cost-calculator" className="font-semibold text-primary underline">recipe cost calculator</Link>.
          </p>

          <PricingWorkedExample item={item} />

          <section className="mt-12">
            <h2 className="text-2xl font-extrabold text-text">What drives the cost of {item.name}</h2>
            <ul className="mt-4 space-y-2">
              {item.drivers.map((driver) => (
                <li key={driver} className="flex gap-3 leading-relaxed text-text-secondary">
                  <span className="mt-0.5 text-primary">•</span>
                  <span>{driver}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-12">
            <h2 className="text-2xl font-extrabold text-text">Tips for pricing {item.name}</h2>
            <ul className="mt-4 space-y-2">
              {item.tips.map((tip) => (
                <li key={tip} className="flex gap-3 leading-relaxed text-text-secondary">
                  <span className="mt-0.5 text-primary">✓</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 leading-relaxed text-text-secondary">{item.sellWays}</p>
          </section>

          <section className="mt-12 rounded-2xl border border-primary/20 bg-primary/5 p-6">
            <h2 className="text-xl font-bold text-primary-dark">Don’t forget your time and overheads</h2>
            <p className="mt-3 leading-relaxed text-text-secondary">{category.timeNote}</p>
            {item.category === 'bakery' ? (
              <p className="mt-3 text-sm">
                <Link href="/how-to-price-cakes" className="font-semibold text-primary underline">
                  See how to add labour and overheads to a bakery price →
                </Link>
              </p>
            ) : null}
          </section>

          <div className="mt-12 rounded-2xl border border-border bg-surface p-6 sm:p-8">
            <h2 className="text-xl font-bold text-text">Keep your {shortName(item)} prices up to date</h2>
            <p className="mt-3 leading-relaxed text-text-secondary">
              Save this recipe in your free CostMyDish account (web, iPhone and Android). Your ingredient prices live in one Library — when {example.lines[0]?.name.toLowerCase()} goes up,
              every recipe that uses it recalculates, and you see which items need a new price.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <CostYourOwnCta recipe={recipe} recipeCurrency={item.currency} dishLabel={shortName(item)} target={example.target} location="dish-bottom" />
              <a href="#download" className="text-sm font-semibold text-primary underline">
                or get the free app
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-alt px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold text-text">Common questions about pricing {item.name}</h2>
          <PricingFaqList item={item} />
        </div>
      </section>

      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto grid max-w-4xl gap-8 rounded-2xl border border-border bg-surface p-8 sm:grid-cols-2">
          <div>
            <h2 className="text-lg font-bold text-text">More {category.label.toLowerCase()} pricing guides</h2>
            <ul className="mt-3 space-y-2">
              {[...related, ...crossLinks].map((other) => (
                <li key={other.slug}>
                  <Link href={`/pricing/${other.slug}`} className="text-sm text-primary underline">{pricingItemTitle(other)}</Link>
                </li>
              ))}
              <li><Link href="/pricing" className="text-sm font-semibold text-primary underline">All pricing guides →</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-lg font-bold text-text">Free food cost calculators</h2>
            <ul className="mt-3 space-y-2">
              {(item.category === 'bakery' ? BAKERY_LINKS : CORE_LINKS).filter((link) => link.href !== `/pricing/${item.slug}`).map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-primary underline">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <CtaSection campaign={`pricing-${item.slug}`} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', href: '/' },
          { name: 'Pricing guides', href: '/pricing' },
          { name: capitalize(shortName(item)), href: path },
        ])}
      />
      <JsonLd data={faqJsonLd(faqs)} />
      <JsonLd
        data={articleJsonLd({
          headline: pricingItemHeading(item),
          description: item.intro,
          path,
          datePublished: '2026-10-28',
          dateModified: UPDATED,
        })}
      />
    </>
  );
}
