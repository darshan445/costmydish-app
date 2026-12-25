'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { track } from '@/lib/analytics';
import { saveDishDraft } from '@/lib/dish-draft';
import { useCurrencyCode } from '@/lib/use-currency';

const PasteRecipeDialog = dynamic(() => import('@/components/PasteRecipeDialog').then((mod) => mod.PasteRecipeDialog), { ssr: false });

/** "Write or paste my recipe" for the tools that need no prices. onRecipe gets { name, yieldQty, yieldUnit, lines } as checked in the dialog. */
export function WriteRecipeButton({ onRecipe, children = 'Write or paste my recipe', className = '' }) {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  const currencyCode = useCurrencyCode();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button" onClick={() => { track('recipe_paste_opened', { page: pathname }); setOpen(true); }}
        className={`flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-primary/40 bg-surface px-5 py-2.5 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5 ${className}`}
      >
        {children}
      </button>
      {open ? (
        <PasteRecipeDialog
          library={[]} prices={false} onClose={() => setOpen(false)}
          onAdd={(recipe) => {
            track('recipe_paste_added', { row_count: recipe.lines.length, unread_count: recipe.lines.filter((line) => line.reason).length, page: pathname });
            onRecipe(recipe);
            setOpen(false);
          }}
          visitor={{ signedIn, keep: (name) => saveDishDraft({ name, yieldQty: '', yieldUnit: 'piece', ingredients: [] }, currencyCode, pathname) }}
        />
      ) : null}
    </>
  );
}
