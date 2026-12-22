'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { GUIDE_MENU, TEMPLATE_LINKS, TOOL_MENU } from '@/lib/site-menu';

const topLink = 'flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-text transition hover:text-primary lg:px-2.5 lg:text-sm lg:font-medium lg:text-text-secondary';

/** A menu button and its panel. The links are in the page for everyone; only their visibility changes. */
function Group({ label, open, onToggle, columns, groups }) {
  const id = useId();
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className={`${topLink} w-full justify-between gap-1.5 ${open ? 'lg:text-primary' : ''}`}>
        {label}
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={`transition ${open ? 'rotate-180' : ''}`}><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
      </button>
      <div id={id} hidden={!open} className="lg:absolute lg:inset-x-0 lg:top-full lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-b lg:border-border lg:bg-surface lg:shadow-lg">
        <div className={`grid gap-x-8 gap-y-4 px-3 pb-4 lg:mx-auto lg:max-w-6xl lg:px-6 lg:py-8 ${columns}`}>
          {groups.map((group) => (
            <div key={group.title}>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">{group.title}</p>
              <ul className="mt-1">
                {group.links.map((link) => <li key={link.href}><Link prefetch={false} href={link.href} className="flex min-h-11 items-center py-1 text-sm font-medium leading-snug text-text transition hover:text-primary lg:min-h-9">{link.label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </li>
  );
}

/** Top menu: a row on computers, a panel behind the menu button on phones and tablets. */
export function SiteNav() {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(null);
  const [page, setPage] = useState(pathname);
  const root = useRef(null);
  const menuButton = useRef(null);
  if (page !== pathname) {
    setPage(pathname);
    setOpen(false);
    setGroup(null);
  }

  useEffect(() => {
    if (!open && !group) return undefined;
    const close = () => { setOpen(false); setGroup(null); };
    const outside = (event) => { if (!root.current?.contains(event.target)) close(); };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      // Back to the button that opened it, so the keyboard doesn't lose its place
      const opener = group ? root.current?.querySelector('li > [aria-expanded="true"]') : null;
      if (group) setGroup(null); else setOpen(false);
      (opener ?? menuButton.current)?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, group]);

  const toggle = (name) => () => setGroup(group === name ? null : name);
  const onLink = (event) => { if (event.target.closest('a')) { setOpen(false); setGroup(null); } };

  return (
    <div ref={root} className="order-last lg:order-none">
      <button ref={menuButton} type="button" aria-expanded={open} aria-controls="site-nav" aria-label="Menu" onClick={() => { setOpen(!open); setGroup(null); }} className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-xl leading-none text-text lg:hidden">
        <span aria-hidden="true">{open ? '✕' : '☰'}</span>
      </button>
      <nav id="site-nav" aria-label="Main" onClick={onLink} className={`max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:max-h-[calc(100dvh-4rem)] max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:border-b max-lg:border-border max-lg:bg-surface max-lg:px-3 max-lg:py-3 max-lg:shadow-lg ${open ? '' : 'max-lg:hidden'}`}>
        <ul className="lg:flex lg:items-center lg:gap-1 xl:gap-2">
          <Group label="Tools" open={group === 'tools'} onToggle={toggle('tools')} groups={TOOL_MENU} columns="sm:grid-cols-2 lg:grid-cols-5" />
          <li><Link prefetch={false} href="/#features" className={topLink}>Features</Link></li>
          <Group label="Templates" open={group === 'templates'} onToggle={toggle('templates')} groups={[{ title: 'Free to download, fill in or print', links: TEMPLATE_LINKS }]} columns="" />
          <Group label="Guides" open={group === 'guides'} onToggle={toggle('guides')} groups={GUIDE_MENU} columns="sm:grid-cols-2 lg:grid-cols-3" />
          <li><Link prefetch={false} href="/#pricing" className={topLink}>Pricing</Link></li>
          <li className="mt-1 border-t border-border pt-1 lg:hidden">{signedIn ? <Link prefetch={false} href="/dashboard" className={topLink}>Dashboard</Link> : <Link prefetch={false} href="/login" className={topLink}>Sign in</Link>}</li>
        </ul>
      </nav>
    </div>
  );
}
