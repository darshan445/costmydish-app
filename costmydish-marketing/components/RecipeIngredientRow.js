'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IngredientRow, nameInput } from '@/components/IngredientRow';
import { UnitSelect } from '@/components/UnitSelect';
import { UNIT_OPTIONS, formatMoney, typedError } from '@/lib/food-cost';
import { changeSizeUnit } from '@/lib/made-recipes';
import { quantityError } from '@/lib/recipe-scale';

const UNIT_LABELS = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));
const linkClass = 'inline-flex min-h-8 items-center font-semibold underline @lg:min-h-0';

/**
 * One of the person's own recipes as an ingredient, on one line like the others. Its cost comes from the recipe, so only the amount is typed,
 * and what a batch makes when we don't know it. choice: from recipeChoices, or null when the recipes couldn't be loaded.
 */
export function RecipeIngredientRow({ row, line, choice, currency, onChange, onRemove, onEnter }) {
  // The size a batch usually gives is filled in; when we don't know it, she has to say it
  const [guessed] = useState(() => Boolean(choice && !choice.itemId && row.buyQty));
  const [open, setOpen] = useState(() => !row.buyQty.trim() || guessed);
  const setUnit = (unit) => onChange({ buyUnit: unit, buyQty: changeSizeUnit(row, unit, choice) });
  const byWeight = ['g', 'kg', 'oz', 'lb'].includes(row.buyUnit);
  const hint = !row.buyQty.trim()
    ? 'Weigh or measure one batch.'
    : guessed && byWeight ? 'What its ingredients weigh. Change it if you bake or cook it first, or scrape less out.' : choice?.usedIn ? 'Changing this changes every recipe that uses this one.' : '';
  const error = typedError(quantityError, row.buyQty);
  const show = open || Boolean(line?.error);
  return (
    <IngredientRow
      row={row} line={line} currency={currency} tint testId="recipe-card" onRemove={onRemove} onEnter={onEnter}
      onAmount={(useQty) => onChange({ useQty })} onUnit={(useUnit) => onChange({ useUnit })}
      name={<p className="px-0.5 text-sm font-semibold text-text [overflow-wrap:anywhere]">{row.name}</p>}
      status={(
        <>
          <span>
            <span className="font-semibold text-primary">Your recipe</span> · {formatMoney(Number(row.buyPrice), currency)} a batch{row.buyQty.trim() && !show ? ` of ${row.buyQty} ${UNIT_LABELS[row.buyUnit] ?? row.buyUnit}` : ''} ·{' '}
            {show ? null : <><button type="button" onClick={() => setOpen(true)} className={linkClass}>Change</button> · </>}
            <Link href={`/dashboard/dishes/view?id=${row.recipeId}`} target="_blank" className={linkClass}>Open</Link>
          </span>
          {row.buyQty.trim() && !row.useQty.trim() ? <button type="button" onClick={() => onChange({ useQty: row.buyQty, useUnit: row.buyUnit })} className={`${linkClass} text-primary`}>Use a whole batch</button> : null}
        </>
      )}
    >
      {show ? (
        <div className="mt-2 border-t border-border/60 pt-2">
          <div className="grid max-w-xs grid-cols-2 gap-2">
            <label className="block"><span className="mb-1 block text-[11px] font-semibold text-text-secondary">One batch makes</span>
              <input aria-label="Batch amount" inputMode="decimal" value={row.buyQty} onChange={(event) => onChange({ buyQty: event.target.value })} placeholder="0" className={`${nameInput} ${error ? 'border-red-500' : ''}`} />
            </label>
            <label className="block"><span className="mb-1 block text-[11px] font-semibold text-text-secondary">Unit</span><UnitSelect label="Batch unit" value={row.buyUnit} onChange={setUnit} className={nameInput} /></label>
          </div>
          {error ? <p className="mt-1 text-xs font-semibold text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-text-secondary">{hint}</p> : null}
        </div>
      ) : null}
      {choice?.hasExtras ? <p className="mt-1 text-xs text-text-secondary">Only its ingredients are counted here. Add the time and packaging to this recipe.</p> : null}
    </IngredientRow>
  );
}
