import Image from 'next/image';
import Link from 'next/link';
import { AppLinks } from '@/components/AppLinks';
import { SEO_LANDING_PAGES } from '@/lib/landing-pages';
import { popularPricingItems, pricingSellerTitle } from '@/lib/pricing-items';
import { TOOL_GROUPS, toolPages } from '@/lib/tool-pages';

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-3">
              <Image src="/logo.png" alt="CostMyDish" width={36} height={36} className="rounded-full" />
              <span className="text-lg font-bold">CostMyDish</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              Recipe costing app and free food cost calculators for chefs, home bakers, caterers and food truck owners. Know your food cost %. Price with confidence.
            </p>
            {/* /get sends computers to /#download */}
            <p id="download" className="mt-3 scroll-mt-24 text-sm text-text-secondary">
              Also on your phone: <AppLinks campaign="footer" />
            </p>
          </div>

          <div className="flex flex-wrap gap-16 md:gap-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Product</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link href="/#features" className="text-text-secondary hover:text-primary">Features</Link></li>
                <li><Link href="/#how-it-works" className="text-text-secondary hover:text-primary">How it works</Link></li>
                <li><Link href="/#pricing" className="text-text-secondary hover:text-primary">Pricing</Link></li>
                <li><Link href="/signup" className="font-semibold text-primary hover:text-primary-dark">Start free</Link></li>
                <li><Link href="/recipe-costing-software" className="text-text-secondary hover:text-primary">Best food costing software</Link></li>
                <li><Link href="/meez-alternative" className="text-text-secondary hover:text-primary">meez alternative</Link></li>
                <li><Link href="/recipal-alternative" className="text-text-secondary hover:text-primary">ReciPal alternative</Link></li>
                <li><Link href="/compare" className="text-text-secondary hover:text-primary">Compare</Link></li>
                <li><Link href="/about" className="text-text-secondary hover:text-primary">About us</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Free calculators</p>
              <ul className="mt-3 space-y-2 text-sm">
                {SEO_LANDING_PAGES.filter((page) => page.kind === 'tool').map((page) => (
                  <li key={page.slug}>
                    <Link href={`/${page.slug}`} className="text-text-secondary hover:text-primary">{page.navLabel}</Link>
                  </li>
                ))}
                <li><Link href="/profit-margin-calculator" className="text-text-secondary hover:text-primary">Profit margin calculator</Link></li>
                <li><Link href="/product-pricing-calculator" className="text-text-secondary hover:text-primary">Product pricing calculator</Link></li>
              </ul>
            </div>
            {TOOL_GROUPS.filter(([group]) => toolPages(group).length > 0).map(([group, title]) => (
              <div key={group}>
                <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">{title}</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {toolPages(group).map((page) => (
                    <li key={page.slug}>
                      <Link href={`/${page.slug}`} className="text-text-secondary hover:text-primary">{page.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Guides</p>
              <ul className="mt-3 space-y-2 text-sm">
                {SEO_LANDING_PAGES.filter((page) => page.kind === 'guide').map((page) => (
                  <li key={page.slug}>
                    <Link href={`/${page.slug}`} className="text-text-secondary hover:text-primary">{page.navLabel}</Link>
                  </li>
                ))}
                <li><Link href="/menu-engineering" className="text-text-secondary hover:text-primary">Menu engineering</Link></li>
                <li><Link href="/bakery-ingredient-prices" className="text-text-secondary hover:text-primary">Bakery ingredient prices 2026</Link></li>
                <li><Link href="/cups-to-grams" className="text-text-secondary hover:text-primary">Cups to grams for baking</Link></li>
                <li><Link href="/pricing" className="font-semibold text-text-secondary hover:text-primary">Pricing guides (cupcakes, pizza, lattes…)</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Cost to make</p>
              <ul className="mt-3 space-y-2 text-sm">
                {popularPricingItems().map((item) => (
                  <li key={item.slug}>
                    <Link href={`/pricing/${item.slug}`} className="text-text-secondary hover:text-primary">{pricingSellerTitle(item)}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Support</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link href="/contact" className="text-text-secondary hover:text-primary">Contact & Support</Link></li>
                <li><Link href="/terms" className="text-text-secondary hover:text-primary">Terms & Conditions</Link></li>
                <li><Link href="/privacy" className="text-text-secondary hover:text-primary">Privacy Policy</Link></li>
                <li><Link href="/refund-policy" className="text-text-secondary hover:text-primary">Refund Policy</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-border pt-6 text-center text-xs text-text-secondary">
          © {new Date().getFullYear()} CostMyDish. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
