'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { signOut } from '@/lib/web-auth';

const iconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

function HomeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
    </svg>
  );
}

function CalculatorIcon() {
  return (
    <svg {...iconProps}>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M8 6.5h8M8 11h.01M12 11h.01M16 11h.01M8 14.5h.01M12 14.5h.01M16 14.5h.01M8 18h.01M12 18h.01M16 18h.01" />
    </svg>
  );
}

function DishesIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 21V3c-2 1-3.5 3.5-3.5 7s1.5 4 3.5 4" />
    </svg>
  );
}

function LibraryIcon() {
  return (
    <svg {...iconProps}>
      <path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15" />
      <path d="M5 19 12 12" />
    </svg>
  );
}

function StockIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 8.5 12 4l8 4.5v8L12 21l-8-4.5z" />
      <path d="m4 8.5 8 4.5 8-4.5M12 13v8" />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg {...iconProps}>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M14 3v5h5M9 12h7M9 16h4" />
    </svg>
  );
}

function LabelIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 11V4h7l10 10-7 7z" />
      <path d="M7.5 8h.01" />
    </svg>
  );
}

function NutritionIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 7c-2-2-7-1.5-7 4 0 4.5 3 9 5 9 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-4.5 5-9 0-5.5-5-6-7-4z" />
      <path d="M12 7c0-2 1-4 3-4" />
    </svg>
  );
}

function BatchIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6V4M15 6V4M12 6V3" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg {...iconProps}>
      <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" />
    </svg>
  );
}

function BusinessIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  );
}

function HelpIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg {...iconProps}>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
    </svg>
  );
}

// `also`: pages of the feature that live under another address
const HOME = { href: '/dashboard', label: 'Home', Icon: HomeIcon };
const DISHES = { href: '/dashboard/dishes', label: 'Recipes', Icon: DishesIcon };
const CALCULATE = { href: '/dashboard/calculate', label: 'New recipe', Icon: CalculatorIcon };
const QUOTES = { href: '/dashboard/quotes', label: 'Quotes & invoices', short: 'Quotes', Icon: QuoteIcon };
const LABELS = { href: '/dashboard/labels', label: 'Labels', Icon: LabelIcon, also: '/dashboard/dishes/label' };
const NUTRITION = { href: '/dashboard/nutrition', label: 'Nutrition', Icon: NutritionIcon, also: '/dashboard/dishes/nutrition' };
const BATCH = { href: '/dashboard/batch', label: 'Scale & shopping list', Icon: BatchIcon, also: '/dashboard/dishes/batch' };
const INVENTORY = { href: '/dashboard/stock', label: 'Inventory', Icon: StockIcon };
const LIBRARY = { href: '/dashboard/library', label: 'Ingredients', Icon: LibraryIcon };
const BUSINESS = { href: '/dashboard/business', label: 'My business', Icon: BusinessIcon };
const SETTINGS = { href: '/dashboard/settings', label: 'Settings', Icon: SettingsIcon };

const GROUPS = [
  { items: [HOME, CALCULATE, DISHES] },
  { title: 'Make', items: [QUOTES, LABELS, NUTRITION, BATCH] },
  { title: 'Kitchen', items: [LIBRARY, INVENTORY] },
  { items: [BUSINESS, SETTINGS] },
];
/** On a phone the rest is one tap away under More. */
const TABS = [HOME, CALCULATE, DISHES, QUOTES];
const MORE = [LIBRARY, INVENTORY, LABELS, NUTRITION, BATCH, BUSINESS, SETTINGS];
const ALL = GROUPS.flatMap(({ items }) => items);

/** A small plain link: the website is the main place, the phone app is an extra. /get opens the phone's app store. */
function GetAppLink({ className, ...props }) {
  // eslint-disable-next-line @next/next/no-html-link-for-pages -- /get redirects outside the dashboard
  return <a href="/get?c=dashboard-menu" className={`block px-3 py-2 text-xs text-text-secondary underline transition hover:text-text ${className ?? ''}`} {...props}>Get the phone app</a>;
}

const under = (pathname, href) => Boolean(href) && (pathname === href || pathname.startsWith(`${href}/`));

/** The menu item of the page that is open. */
function activeHref(pathname) {
  if (pathname === '/dashboard') return pathname;
  return (ALL.find(({ also }) => under(pathname, also)) ?? ALL.find(({ href }) => href !== '/dashboard' && under(pathname, href)))?.href;
}

function displayName(user) {
  return (user.user_metadata?.full_name ?? '').trim() || user.email;
}

function Avatar({ user, size = 'h-9 w-9' }) {
  const initial = displayName(user).trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary`}>
      {initial}
    </span>
  );
}

function useSignOut() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      router.replace('/login');
    }
  }
  return { signingOut, handleSignOut };
}

const secondaryLinkClass =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-text-secondary transition hover:bg-surface-alt hover:text-text';

function Sidebar({ user, pathname }) {
  const { signingOut, handleSignOut } = useSignOut();
  const active = activeHref(pathname);
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-border bg-surface lg:flex">
      <Link href="/dashboard" className="flex h-16 shrink-0 items-center gap-3 px-5">
        <Image src="/logo.png" alt="" width={32} height={32} className="rounded-full" />
        <span className="text-base font-bold text-text">CostMyDish</span>
      </Link>

      <nav aria-label="Dashboard" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-2">
        {GROUPS.map(({ title, items }) => (
          <div key={title ?? items[0].href} role="group" aria-label={title} className="flex flex-col gap-0.5">
            {title ? <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-text-secondary" aria-hidden="true">{title}</p> : null}
            {items.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={active === href ? 'page' : undefined}
                className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition ${
                  active === href ? 'bg-primary/10 text-primary' : 'text-text-secondary hover:bg-surface-alt hover:text-text'
                }`}
              >
                <Icon />
                {label}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-1 px-3 py-1">
        <Link href="/contact" className={secondaryLinkClass}>
          <HelpIcon />
          Help &amp; support
        </Link>
      </div>

      <div className="border-t border-border p-3">
        <Link href="/dashboard/settings" className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-surface-alt">
          <Avatar user={user} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text">{displayName(user)}</p>
            <p className="truncate text-xs text-text-secondary">{user.email}</p>
          </div>
        </Link>
        <button type="button" onClick={handleSignOut} disabled={signingOut} className={`${secondaryLinkClass} w-full disabled:opacity-60`}>
          <SignOutIcon />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
        <GetAppLink />
      </div>
    </aside>
  );
}

function MobileTopBar({ user }) {
  const { signingOut, handleSignOut } = useSignOut();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menu after navigating
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="" width={30} height={30} className="rounded-full" />
          <span className="text-base font-bold text-text">CostMyDish</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="Account menu"
          className="flex min-h-11 min-w-11 items-center justify-center"
        >
          <Avatar user={user} size="h-8 w-8" />
        </button>
      </div>

      {open ? (
        <>
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 top-14 z-40 cursor-default bg-black/20" />
          <div role="menu" className="absolute right-3 top-14 z-50 w-64 rounded-2xl border border-border bg-surface p-2 shadow-xl">
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold text-text">{displayName(user)}</p>
              <p className="truncate text-xs text-text-secondary">{user.email}</p>
            </div>
            <div className="my-1 border-t border-border" />
            <Link role="menuitem" href="/contact" className={secondaryLinkClass}>
              <HelpIcon />
              Help &amp; support
            </Link>
            <button role="menuitem" type="button" onClick={handleSignOut} disabled={signingOut} className={`${secondaryLinkClass} w-full disabled:opacity-60`}>
              <SignOutIcon />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
            <GetAppLink role="menuitem" />
          </div>
        </>
      ) : null}
    </header>
  );
}

const tabClass = (active) => `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${active ? 'text-primary' : 'text-text-secondary'}`;

function MobileTabBar({ pathname }) {
  const [open, setOpen] = useState(false);
  const moreButton = useRef(null);
  const active = activeHref(pathname);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close the menu after navigating
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      moreButton.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      {open ? <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-40 cursor-default bg-black/20" /> : null}
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        {open ? (
          <div id="more-menu" className="absolute inset-x-0 bottom-full rounded-t-3xl border-t border-border bg-surface p-3 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]">
            <ul className="mx-auto grid max-w-lg grid-cols-3 gap-2">
              {MORE.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link href={href} onClick={() => setOpen(false)} aria-current={active === href ? 'page' : undefined} className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-xs font-semibold ${active === href ? 'bg-primary/10 text-primary' : 'bg-surface-alt text-text'}`}>
                    <Icon />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex">
          {TABS.map(({ href, label, Icon, short }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active === href ? 'page' : undefined} className={tabClass(active === href && !open)}>
              <Icon />
              {short ?? label}
            </Link>
          ))}
          <button ref={moreButton} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="more-menu" className={tabClass(open || MORE.some(({ href }) => href === active))}>
            <MoreIcon />
            More
          </button>
        </div>
      </nav>
    </div>
  );
}

/** App-style frame for signed-in pages: sidebar on desktop, top bar and bottom tabs on phones. */
export function DashboardShell({ user, children }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-background">
      <Sidebar user={user} pathname={pathname} />
      <div className="lg:pl-64">
        <MobileTopBar user={user} />
        <main className="pb-24 lg:pb-0">{children}</main>
      </div>
      <MobileTabBar pathname={pathname} />
    </div>
  );
}
