'use client';

import { useRouter } from 'next/navigation';
import { hasSavedSession } from '@/components/HeaderAccountLink';
import { track } from '@/lib/analytics';
import { BASE_CURRENCY, localizeRows } from '@/lib/currency';
import { toSellingUnit } from '@/lib/food-cost';
import { saveDishDraft } from '@/lib/dish-draft';
import { useCurrencyCode } from '@/lib/use-currency';

const AFTER_AUTH_PATH = '/dashboard/calculate';

/**
 * "Cost your own <dish> recipe in 2 minutes, free": opens the web app with this page's example
 * recipe preloaded (in the visitor's currency), through sign-up when they have no account yet.
 * The draft is marked preload-only, so it opens for editing instead of saving straight away.
 */
export function CostYourOwnCta({ recipe, recipeCurrency = BASE_CURRENCY, dishLabel, target, location = 'dish-hero', variant = 'primary' }) {
  const router = useRouter();
  const code = useCurrencyCode();

  function open(event) {
    event.preventDefault();
    const rows = localizeRows(recipe.rows, code, recipeCurrency);
    saveDishDraft(
      {
        name: recipe.dishName,
        yieldQty: String(recipe.makes),
        yieldUnit: toSellingUnit(recipe.unitWord),
        targetPercent: String(target ?? 30),
        sellingPrice: '',
        ingredients: rows.map(([name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent = '']) => ({
          name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent,
        })),
      },
      code,
      window.location.pathname,
      { autoSave: false, source: 'example' },
    );
    const signedIn = hasSavedSession();
    track('signup_cta_clicked', { location, page: window.location.pathname, label: 'cost-your-own', signed_in: signedIn });
    router.push(signedIn ? AFTER_AUTH_PATH : `/signup?next=${encodeURIComponent(AFTER_AUTH_PATH)}`);
  }

  const href = `/signup?next=${encodeURIComponent(AFTER_AUTH_PATH)}`;
  if (variant === 'banner') {
    return (
      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-lg font-extrabold text-primary-dark">Cost your own {dishLabel} recipe in 2 minutes, free</p>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">
            We’ll open this recipe in the free web app. Swap in your prices and amounts, save it, and it updates when prices change.
          </p>
        </div>
        <a href={href} onClick={open} className="shrink-0 rounded-full bg-primary px-6 py-3 text-center text-sm font-bold text-white shadow-md transition hover:bg-primary-dark">
          Start free on web
        </a>
      </div>
    );
  }
  return (
    <a href={href} onClick={open} className="inline-block rounded-full bg-primary px-6 py-3 text-center text-sm font-bold text-white shadow-md transition hover:bg-primary-dark">
      Cost your own {dishLabel} recipe in 2 minutes, free
    </a>
  );
}
