'use client';

import { useState } from 'react';
import { Dialog, SearchInput, secondaryButtonClass } from '@/app/dashboard/ui';
import { matching } from '@/components/IngredientNameInput';
import { formatMoney } from '@/lib/food-cost';
import { nameKey } from '@/lib/library-match';

/** One of the person's own recipes as an ingredient: buttercream, a filling, cookies for a gift box. recipes: from recipeChoices. */
export function RecipePickerDialog({ recipes, currency, onPick, onClose }) {
  const [search, setSearch] = useState('');
  const shown = matching(recipes, nameKey(search));
  return (
    <Dialog title="Use one of my recipes" onClose={onClose} footer={<button type="button" onClick={onClose} className={secondaryButtonClass}>Cancel</button>}>
      <p className="mb-3 text-sm text-text-secondary">Pick a frosting, filling or dough you cost already. When its price changes, this recipe changes too.</p>
      {recipes.length > 6 ? <SearchInput value={search} onChange={setSearch} placeholder="Search your recipes…" /> : null}
      {shown.length === 0 ? <p className="py-4 text-sm text-text-secondary">No recipe with that name.</p> : null}
      <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
        {shown.map((recipe) => (
          <li key={recipe.id}>
            <button type="button" disabled={recipe.missing > 0} onClick={() => onPick(recipe)} className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60">
              <span className="min-w-0 font-semibold text-text [overflow-wrap:anywhere]">{recipe.name}</span>
              <span className="shrink-0 text-xs text-text-secondary">{recipe.missing ? 'Needs prices first' : `${formatMoney(recipe.cost, currency)} a batch`}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
