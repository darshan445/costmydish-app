import Image from 'next/image';
import Link from 'next/link';
import { HeaderPrimaryCta, HeaderSignInLink } from '@/components/HeaderAccountLink';
import { SiteNav } from '@/components/SiteNav';

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
        <Link href="/" className="mr-auto flex shrink-0 items-center gap-2 sm:gap-3" aria-label="CostMyDish home">
          <Image src="/logo.png" alt="" width={40} height={40} className="rounded-full" />
          {/* On small phones the name collided with "Sign in"; the logo alone carries the brand there */}
          <span className="hidden text-lg font-bold text-text min-[400px]:inline">CostMyDish</span>
        </Link>
        <SiteNav />
        <HeaderSignInLink className="lg:ml-auto" />
        <HeaderPrimaryCta />
      </div>
    </header>
  );
}
