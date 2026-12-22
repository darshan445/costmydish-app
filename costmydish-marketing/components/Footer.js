import Image from 'next/image';
import Link from 'next/link';
import { AppLinks } from '@/components/AppLinks';
import { popularPricingItems, pricingSellerTitle } from '@/lib/pricing-items';
import { GUIDE_MENU, TEMPLATE_LINKS, TOOL_MENU } from '@/lib/site-menu';

const GROUPS = [
  {
    title: 'Product',
    links: [
      { href: '/#features', label: 'Features' },
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#pricing', label: 'Pricing' },
      { href: '/signup', label: 'Start free' },
      { href: '/about', label: 'About us' },
    ],
  },
  ...TOOL_MENU,
  { title: 'Templates', links: TEMPLATE_LINKS },
  ...GUIDE_MENU,
  { title: 'Cost to make', links: popularPricingItems().map((item) => ({ href: `/pricing/${item.slug}`, label: pricingSellerTitle(item) })) },
  {
    title: 'Support',
    links: [
      { href: '/contact', label: 'Contact & support' },
      { href: '/terms', label: 'Terms & conditions' },
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/refund-policy', label: 'Refund policy' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="max-w-xl">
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

        {/* Columns instead of a grid: the lists are of very different length */}
        <div className="mt-10 columns-2 gap-6 md:columns-3 lg:columns-5">
          {GROUPS.map((group) => (
            <div key={group.title} className="mb-8 break-inside-avoid">
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">{group.title}</p>
              <ul className="mt-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.href}><Link href={link.href} className="block py-1.5 text-text-secondary hover:text-primary">{link.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-border pt-6 text-center text-xs text-text-secondary">
          © {new Date().getFullYear()} CostMyDish. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
