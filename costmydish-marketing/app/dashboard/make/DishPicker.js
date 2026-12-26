'use client';

import Link from 'next/link';
import { useState } from 'react';
import { UPGRADE_PATH, WEB_BILLING_ENABLED, planLimits, recipesFull, recipesUsed } from '@/lib/plans';
import { formatTitle } from '@/lib/sizes';
import { SearchInput, primaryButtonClass, secondaryButtonClass, yieldText } from '../ui';

const rowClass = 'flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-primary/5';
const Arrow = () => <span aria-hidden="true" className="shrink-0 text-lg text-text-secondary">›</span>;

/** One thing to pick: a link, or a button when onPick is given. */
function PickRow({ name, detail, href, onPick }) {
  const inside = (
    <>
      <span className="min-w-0">
        <span className="block font-bold text-text [overflow-wrap:anywhere]">{name}</span>
        <span className="block text-xs text-text-secondary">{detail}</span>
      </span>
      <Arrow />
    </>
  );
  return <li>{onPick ? <button type="button" onClick={onPick} className={rowClass}>{inside}</button> : <Link href={href} className={rowClass}>{inside}</Link>}</li>;
}

/** One row, or one for each size she sells it in when that can be picked. */
const choices = (dish, money) => (money && dish.cost.formats.length > 1 ? dish.cost.formats : [null]).map((format) => ({
  format, name: format && !format.isDefault ? `${dish.name}, ${formatTitle(format, dish.cost.main).toLowerCase()}` : dish.name,
  detail: format && !format.isDefault ? [money(format.price ?? format.suggestedPrice), format.price == null ? 'suggested' : null].filter(Boolean).join(' ') : makes(dish),
}));
const makes = ({ cost: { main } }) => `Makes ${yieldText(main.quantity, main.unitName, main.unitLabel)}`;

/**
 * "Which dish?": the saved dishes, searchable, and the ways to start with a new one. Every feature that needs a dish uses it.
 * dishes: from loadDishes · recipes: recipes without prices that can be used too
 * dishHref/recipeHref: id → address, or onPick(dish, format) to stay on the page · money: how a price reads, to pick a size too
 * newHref: the Add a dish form, coming back here · typed: { href, title, text } to go on without prices
 */
export function DishPicker({ dishes, recipes = [], dishHref, recipeHref, onPick, money = null, newHref, onNew, typed, tier }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const fits = ({ name }) => !query || name.toLowerCase().includes(query);
  const [shownDishes, shownRecipes] = [dishes.filter(fits), recipes.filter(fits)];
  const total = dishes.length + recipes.length;
  const newClass = `${total || typed ? secondaryButtonClass : primaryButtonClass} w-full`;
  const plan = planLimits(tier);
  const counts = { dishes: dishes.length, unpriced: recipes.length };
  const full = recipesFull(tier, counts);
  return (
    <div className="space-y-4">
      {typed ? (
        <Link href={typed.href} className="flex items-center justify-between gap-3 rounded-2xl border-[1.5px] border-primary bg-primary/5 p-4 transition hover:bg-primary/10">
          <span className="min-w-0"><span className="block font-bold text-primary-dark">{typed.title}</span><span className="mt-0.5 block text-sm text-text-secondary">{typed.text}</span></span>
          <Arrow />
        </Link>
      ) : null}
      {total ? (
        <section className="rounded-2xl border border-border bg-surface" aria-label="Your recipes">
          <div className="p-4">
            <h2 className="font-bold text-text">{typed ? 'Or use one you saved' : 'Pick a saved recipe'}</h2>
            {total > 5 ? <div className="mt-3 flex"><SearchInput value={search} onChange={setSearch} placeholder="Search recipes…" /></div> : null}
          </div>
          {shownDishes.length + shownRecipes.length ? (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto border-t border-border">
              {shownDishes.flatMap((dish) => choices(dish, money).map(({ format, name, detail }, index) => <PickRow key={`${dish.id}-${index}`} name={name} detail={detail} href={onPick ? undefined : dishHref(dish.id)} onPick={onPick ? () => onPick(dish, format) : undefined} />))}
              {shownRecipes.map((recipe) => <PickRow key={recipe.id} name={recipe.name} detail="No prices yet" href={recipeHref(recipe.id)} />)}
            </ul>
          ) : <p className="border-t border-border p-4 text-sm text-text-secondary">No recipe matches “{search.trim()}”.</p>}
        </section>
      ) : null}
      {full ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="dish-limit">
          Your {plan.name} plan holds {plan.dishes} recipes, and you have {recipesUsed(tier, counts)}.{' '}
          {WEB_BILLING_ENABLED ? <Link href={UPGRADE_PATH} className="inline-flex min-h-11 items-center font-semibold underline">Choose a plan to add more</Link> : 'Upgrade in the app to add more.'}
        </p>
      ) : onNew ? <button type="button" onClick={onNew} className={newClass}>+ New recipe</button>
        : <Link href={newHref} className={newClass}>+ New recipe{typed ? ' with prices' : ''}</Link>}
    </div>
  );
}
