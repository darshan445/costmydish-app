'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { hasSavedSession } from '@/components/HeaderAccountLink';
import { saveDishDraft } from '@/lib/dish-draft';
import { appStoreLink, playStoreLink } from '@/lib/site';

const storeClass =
  'flex items-center justify-center gap-2 rounded-xl bg-text px-4 py-2.5 text-white shadow-sm transition hover:opacity-90';

/** App Store / Google Play buttons under a calculation, tagged with the page so installs are attributed. */
function StoreButtons({ campaign }) {
  return (
    <div className="mt-4 border-t border-primary/15 pt-4">
      <p className="text-xs font-bold text-text">Keep this dish on your phone: CostMyDish is free on iPhone and Android</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={appStoreLink(campaign)} target="_blank" rel="noopener noreferrer" className={storeClass}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
            <path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.83.86-3.59 2.17-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.85.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.3-.88-2.32-3.5zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.49 2.56-1.23z" />
          </svg>
          <span className="text-left leading-tight">
            <span className="block text-[10px]">Download on the</span>
            <span className="block text-sm font-bold">App Store</span>
          </span>
        </a>
        <a href={playStoreLink(campaign)} target="_blank" rel="noopener noreferrer" className={storeClass}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
            <path d="M3.6 2.3c-.2.2-.3.6-.3 1v17.4c0 .4.1.8.3 1l9.7-9.7L3.6 2.3zm10.8 10.8 2.6 2.6-11.8 6.7 9.2-9.3zm3.9-3.9 3 1.7c.9.5.9 1.3 0 1.8l-3 1.7-2.8-2.6 2.8-2.6zM5.2 1.6 17 8.3l-2.6 2.6-9.2-9.3z" />
          </svg>
          <span className="text-left leading-tight">
            <span className="block text-[10px]">Get it on</span>
            <span className="block text-sm font-bold">Google Play</span>
          </span>
        </a>
      </div>
    </div>
  );
}

const buttonClass =
  'block w-full rounded-full bg-primary px-5 py-3 text-center text-sm font-bold text-white shadow-md transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50';
const secondaryClass =
  'block w-full rounded-full border border-border bg-surface px-5 py-3 text-center text-sm font-bold text-text transition hover:border-primary/30';

const AFTER_AUTH_PATH = '/dashboard/calculate';

// Supabase only downloads once a signed-in visitor taps Save, so public pages stay as light as before
const SaveDishPanel = dynamic(() => import('@/components/SaveDishPanel').then((mod) => mod.SaveDishPanel), {
  ssr: false,
  loading: () => (
    <div className="mt-5 rounded-xl bg-primary/5 p-4">
      <button type="button" disabled className={buttonClass}>Checking…</button>
    </div>
  ),
});

/**
 * Save button for the public calculators. Signed in: saves to the account right here.
 * Signed out: keeps the dish in this browser and asks them to create an account or sign in;
 * /dashboard/calculate then opens the dish and saves it.
 */
export function PublicSaveDish({ canSave, dish, currencyCode }) {
  const pathname = usePathname();
  const [mode, setMode] = useState('idle');
  const [promptName, setPromptName] = useState('');

  function askToSignIn() {
    saveDishDraft(dish, currencyCode, pathname);
    setPromptName(dish.name.trim());
    setMode('prompt');
  }

  function handleSave() {
    if (hasSavedSession()) setMode('account');
    else askToSignIn();
  }

  if (mode === 'account') {
    return (
      <SaveDishPanel
        canSave={canSave}
        dish={dish}
        currencyCode={currencyCode}
        autoStart
        onSignedOut={askToSignIn}
        onReset={() => setMode('idle')}
        resetLabel="Done"
      />
    );
  }

  if (mode === 'prompt') {
    const next = encodeURIComponent(AFTER_AUTH_PATH);
    return (
      <div className="mt-5 rounded-xl border border-primary/20 bg-surface p-4 shadow-sm" role="dialog" aria-labelledby="save-dish-title">
        <p id="save-dish-title" className="text-sm font-bold text-text">
          {promptName ? `Save “${promptName}” to a free account` : 'Save this dish to a free account'}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          We’ll keep this dish on this device while you sign up, then save it for you. One account works on the web,
          iPhone and Android.
        </p>
        <div className="mt-4 space-y-2">
          <Link href={`/signup?next=${next}`} className={buttonClass}>
            Create free account
          </Link>
          <Link href={`/login?next=${next}`} className={secondaryClass}>
            I have an account — sign in
          </Link>
        </div>
        <button type="button" onClick={() => setMode('idle')} className="mt-3 text-xs font-semibold text-text-secondary underline">
          Not now
        </button>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl bg-primary/5 p-4">
      <button type="button" onClick={handleSave} disabled={!canSave} className={buttonClass}>
        Save this dish
      </button>
      <p className="mt-3 text-xs leading-relaxed text-text-secondary">
        {canSave
          ? 'Free account — your dishes are on the web and in the app. When butter goes up, every dish that uses it updates.'
          : 'Fill in the yield and every ingredient’s name, price, quantities and units to save.'}
      </p>
      <StoreButtons campaign={`calc-${(pathname || '/').replace(/^\/+/, '').replace(/\//g, '-') || 'home'}`} />
    </div>
  );
}
