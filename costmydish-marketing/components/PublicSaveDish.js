'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { track } from '@/lib/analytics';
import { saveDishDraft } from '@/lib/dish-draft';
import { costedIngredients, hasSaveableStart } from '@/lib/pending-dish';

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

/** "Save this dish" beside the warning that a price loses money: takes the dish along into the account, or to sign-up. */
export function SaveLosingDish({ dish, currencyCode }) {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  if (!hasSaveableStart(dish)) return null;
  const keep = () => {
    saveDishDraft(dish, currencyCode, pathname);
    track('save_dish_cta_clicked', { page: pathname, ingredient_count: dish.ingredients.length, costed_count: costedIngredients(dish).length, via: 'losing_money' });
  };
  return <Link href={signedIn ? AFTER_AUTH_PATH : `/signup?next=${encodeURIComponent(AFTER_AUTH_PATH)}&from=calculator`} onClick={keep} className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-dark">Save this recipe</Link>;
}

/**
 * Save panel under every public calculator result. Signed in: saves to the account right here.
 * Signed out: "Save this free" keeps the dish in this browser and sends them to sign-up;
 * /dashboard/calculate then opens the dish for them to check and save (nothing is saved for them).
 */
export function PublicSaveDish({ canSave, dish, currencyCode }) {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  const [mode, setMode] = useState('idle');
  const next = encodeURIComponent(AFTER_AUTH_PATH);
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

  if (signedIn && !canSave && offerSave) {
    return (
      <div className="mt-5 rounded-xl bg-primary/5 p-4">
        <Link href={AFTER_AUTH_PATH} onClick={() => keepDraft('account')} className={buttonClass}>Finish and save in my account</Link>
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">Opens this recipe in your account with everything you typed. Fill in what is missing there, such as prices.</p>
      </div>
    );
  }

  if (signedIn) {
    return (
      <div className="mt-5 rounded-xl bg-primary/5 p-4">
        <button type="button" onClick={() => setMode('account')} disabled={!canSave} className={buttonClass}>
          Save this recipe
        </button>
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">
          {canSave
            ? 'Saves to your account: it shows on the web and in the app. When butter goes up, every recipe that uses it updates.'
            : 'Fill in the yield and every ingredient’s name, price, quantities and units to save.'}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4" data-cta-location="calculator-save">
      <p className="text-sm font-bold text-primary-dark">
        {offerSave ? `Keep ${dishName ? `“${dishName}”` : 'this recipe'} and track price changes` : 'Save your recipes and track price changes'}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        {offerSave
          ? 'We’ll bring this recipe into a free account so you don’t type it again. When an ingredient price changes, every recipe that uses it updates.'
          : 'Add a recipe name or one ingredient with its price and quantities, then save it to a free account.'}
      </p>
      <div className="mt-4 space-y-2">
        {offerSave ? (
          <Link href={`/signup?next=${next}&from=calculator`} onClick={() => keepDraft('signup')} className={buttonClass}>
            Save this free
          </Link>
        ) : (
          <Link href={`/signup?next=${next}&from=calculator`} className={buttonClass}>
            Start free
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
    </div>
  );
}
