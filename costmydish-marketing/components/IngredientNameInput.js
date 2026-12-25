'use client';

import { useMemo } from 'react';
import { NameCombobox } from '@/components/NameCombobox';
import { usedText } from '@/lib/dish-rows';
import { formatMoney } from '@/lib/food-cost';
import { nameKey } from '@/lib/library-match';

const MAX_SUGGESTIONS = 6;
const MAX_RECIPES = 4;

/** The ones with the typed words in their name, those that start with them first. */
export function matching(items, query) {
  return items.filter((item) => nameKey(item.name).includes(query))
    .sort((a, b) => Number(!nameKey(a.name).startsWith(query)) - Number(!nameKey(b.name).startsWith(query)) || a.name.localeCompare(b.name));
}

/**
 * Ingredient name box that suggests Library items and the person's own recipes as you type. Picking one fills the row
 * with its saved price; typing a name that isn't listed simply adds a new ingredient.
 * onLeave: she is done with the name · usedKeys: names already on other rows, left out of the suggestions · recipes: from recipeChoices (lib/made-recipes.js), or null while they load.
 */
export function IngredientNameInput({ value, onChange, onPick, onPickRecipe, onLeave, library, recipes, usedKeys, currency, className, maxLength }) {
  const query = nameKey(value);
  const groups = useMemo(() => {
    const free = (item) => !usedKeys.has(nameKey(item.name)) || nameKey(item.name) === query;
    // A recipe that is in the Library already is listed as a recipe
    const bought = matching(library.filter((item) => !item.made && free(item)), query).slice(0, MAX_SUGGESTIONS);
    const own = matching((recipes ?? []).filter(free), query).slice(0, MAX_RECIPES);
    return [
      { title: 'Your ingredients', items: bought.map((item) => ({ key: item.id, label: item.name, detail: `${formatMoney(Number(item.purchase_price), currency)} for ${usedText(item.purchase_quantity, item.purchase_unit)}`, item })) },
      { title: 'Your recipes', items: own.map((recipe) => ({ key: recipe.id, label: recipe.name, detail: recipe.missing ? 'Needs prices first' : `${formatMoney(recipe.cost, currency)} a batch`, disabled: recipe.missing > 0, recipe })) },
    ];
  }, [library, recipes, usedKeys, query, currency]);
  const found = groups.flatMap((group) => group.items);
  const exact = found.some((item) => nameKey(item.label) === query);
  // Nothing to pick, because the one she means is on another row
  const inUse = query && !found.length ? library.find((item) => usedKeys.has(nameKey(item.name)) && nameKey(item.name).includes(query))?.name : null;

  return (
    <NameCombobox
      value={value}
      onChange={onChange}
      onLeave={onLeave}
      onPick={(picked) => (picked.recipe ? onPickRecipe(picked.recipe) : onPick(picked.item))}
      groups={groups}
      footer={value.trim() && !exact ? <>{inUse ? `${inUse} is already in this recipe. ` : found.length ? 'Not listed? ' : 'Not in your ingredients. '}“{value.trim()}” is new. You add its price below.</> : null}
      className={className}
      placeholder="Type or pick from your ingredients"
      maxLength={maxLength}
    />
  );
}
