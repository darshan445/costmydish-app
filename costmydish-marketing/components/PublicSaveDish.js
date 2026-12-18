'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { AUTH_CHANGE_EVENT, hasSavedSession } from '@/components/HeaderAccountLink';
import { pageKey, track } from '@/lib/analytics';
import { saveDishDraft } from '@/lib/dish-draft';
import { costedIngredients, hasSaveableStart } from '@/lib/pending-dish';
import { appStoreLink, playStoreLink } from '@/lib/site';

const storeClass =
  'flex items-center justify-center gap-2 rounded-xl bg-text px-4 py-2.5 text-white shadow-sm transition hover:opacity-90';

/** App Store / Google Play buttons under a calculation, tagged with the page so installs are attributed. */
function StoreButtons({ campaign }) {
  return (
    <div className="mt-4 border-t border-primary/15 pt-4">
      <p className="text-xs font-bold text-text">Prefer your phone? CostMyDish is free on iPhone and Android</p>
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

function subscribeAuth(onChange) {
  window.addEventListener('storage', onChange);
  window.addEventListener(AUTH_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(AUTH_CHANGE_EVENT, onChange);
  };
}

/**
 * Save panel under every public calculator result. Signed in: saves to the account right here.
 * Signed out: "Save this dish (free)" keeps the dish in this browser and sends them to sign-up;
 * /dashboard/calculate then opens the dish for them to check and save (nothing is saved for them).
 */
export function PublicSaveDish({ canSave, dish, currencyCode }) {
  const pathname = usePathname();
  const signedIn = useSyncExternalStore(subscribeAuth, hasSavedSession, () => false);
  const [mode, setMode] = useState('idle');
  const next = encodeURIComponent(AFTER_AUTH_PATH);
  const campaign = `calc-${pageKey(pathname)}`;
  const offerSave = hasSaveableStart(dish);
  const dishName = dish.name.trim();

  function keepDraft(via) {
    if (!offerSave) return;
    saveDishDraft(dish, currencyCode, pathname);
    track('save_dish_cta_clicked', {
      page: pathname,
      ingredient_count: dish.ingredients.filter((row) => row.name.trim()).length,
      costed_count: costedIngredients(dish).length,
      via,
    });
  }

  if (mode === 'account') {
    return (
      <SaveDishPanel
        canSave={canSave}
        dish={dish}
        currencyCode={currencyCode}
        autoStart
        onSignedOut={() => setMode('idle')}
        onReset={() => setMode('idle')}
        resetLabel="Done"
      />
    );
  }

  if (signedIn) {
    return (
      <div className="mt-5 rounded-xl bg-primary/5 p-4">
        <button type="button" onClick={() => setMode('account')} disabled={!canSave} className={buttonClass}>
          Save this dish
        </button>
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">
          {canSave
            ? 'Saves to your account: it shows on the web and in the app. When butter goes up, every dish that uses it updates.'
            : 'Fill in the yield and every ingredient’s name, price, quantities and units to save.'}
        </p>
        <StoreButtons campaign={campaign} />
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4" data-cta-location="calculator-save">
      <p className="text-sm font-bold text-primary-dark">
        {offerSave ? `Keep ${dishName ? `“${dishName}”` : 'this dish'} and track price changes` : 'Save your dishes and track price changes'}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        {offerSave
          ? 'We’ll bring this dish into a free account so you don’t type it again. When an ingredient price changes, every dish that uses it updates. Works on the web, iPhone and Android.'
          : 'Add a dish name or one ingredient with its price and quantities, then save it to a free account.'}
      </p>
      <div className="mt-4 space-y-2">
        {offerSave ? (
          <Link href={`/signup?next=${next}&from=calculator`} onClick={() => keepDraft('signup')} className={buttonClass}>
            Save this dish (free)
          </Link>
        ) : (
          <Link href={`/signup?next=${next}&from=calculator`} className={buttonClass}>
            Create a free account
          </Link>
        )}
        <Link
          href={`/login?next=${next}`}
          onClick={() => keepDraft('login')}
          className="block py-1 text-center text-xs font-semibold text-text-secondary underline hover:text-primary"
        >
          I have an account: sign in and save
        </Link>
      </div>
      <StoreButtons campaign={campaign} />
    </div>
  );
}
