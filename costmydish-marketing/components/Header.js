import Image from 'next/image';
import Link from 'next/link';
import { HeaderPrimaryCta, HeaderSignInLink } from '@/components/HeaderAccountLink';

const NAV = [
  { href: '/food-cost-calculator', label: 'Free calculators' },
  { href: '/how-to-calculate-food-cost', label: 'Food cost guide' },
  { href: '/recipe-costing-software', label: 'Compare' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/contact', label: 'Support' },
];

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3" aria-label="CostMyDish home">
          <Image src="/logo.png" alt="" width={40} height={40} className="rounded-full" />
          {/* On small phones the name collided with "Sign in"; the logo alone carries the brand there */}
          <span className="hidden text-lg font-bold text-text min-[400px]:inline">CostMyDish</span>
        </Link>

        <nav className="hidden items-center gap-5 xl:gap-6 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-sm font-medium text-text-secondary transition hover:text-primary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <HeaderSignInLink />
          <a
            href="#download"
            className="hidden whitespace-nowrap text-sm font-semibold text-text-secondary transition hover:text-primary md:inline"
          >
            Get the app
          </a>
          <HeaderPrimaryCta />
          <details className="group relative lg:hidden">
            <summary
              className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full border border-border text-text marker:hidden [&::-webkit-details-marker]:hidden"
              aria-label="Menu"
            >
              <span aria-hidden="true" className="text-xl leading-none group-open:hidden">☰</span>
              <span aria-hidden="true" className="hidden text-xl leading-none group-open:inline">✕</span>
            </summary>
            <nav className="absolute right-0 top-14 w-56 rounded-2xl border border-border bg-surface p-2 shadow-lg">
              {[
                ...NAV,
                { href: '/profit-margin-calculator', label: 'Profit margin calculator' },
                { href: '/menu-engineering', label: 'Menu engineering' },
                { href: '/pricing', label: 'Pricing guides' },
                { href: '#download', label: 'Get the app' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="block rounded-xl px-4 py-3 text-sm font-medium text-text transition hover:bg-surface-alt hover:text-primary"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
