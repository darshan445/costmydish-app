'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Field, SelectField } from '@/components/ToolKit';
import { compatibleUnitOptions, formatMoney, typedError, UNIT_OPTIONS } from '@/lib/food-cost';
import { usedUnitOptions } from '@/lib/dish-rows';
import { changeSizeUnit } from '@/lib/made-recipes';
import { quantityError } from '@/lib/recipe-scale';

const sectionLabel = 'mb-2 block text-[11px] font-bold uppercase tracking-wider text-primary';

/**
 * A card of the dish form for one of the person's own recipes. Its cost comes from the recipe, so only what a batch makes and the
 * amount used are typed. choice: from recipeChoices, or null when the recipes couldn't be loaded.
 */
export function RecipeIngredientCard({ row, line, choice, currency, onChange, onRemove, children }) {
  // The size a batch usually gives is filled in; when we don't know it, she has to say it
  const [guessed] = useState(() => Boolean(choice && !choice.itemId && row.buyQty));
  const setUnit = (unit) => onChange({ buyUnit: unit, buyQty: changeSizeUnit(row, unit, choice) });
  const byWeight = ['g', 'kg', 'oz', 'lb'].includes(row.buyUnit);
  const hint = !row.buyQty.trim()
    ? 'Weigh or measure one batch.'
    : guessed && byWeight ? 'What its ingredients weigh. Change it if you bake or cook it first, or scrape less out.' : choice?.usedIn ? 'Changing this changes every dish that uses this recipe.' : '';
  return (
    <div className="rounded-xl border border-primary/30 bg-surface p-4" data-testid="recipe-card">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text [overflow-wrap:anywhere]">{row.name}</p>
          <p className="mt-0.5 text-xs text-text-secondary">
            Your recipe · {formatMoney(Number(row.buyPrice), currency)} a batch · <Link href={`/dashboard/dishes/view?id=${row.recipeId}`} target="_blank" className="inline-flex min-h-8 items-center font-semibold text-primary underline">Open</Link>
          </p>
        </div>
        <span className="w-20 shrink-0 text-right text-sm font-bold text-text">{line?.cost != null ? formatMoney(line.cost, currency) : '—'}</span>
        <button type="button" onClick={onRemove} aria-label={`Remove ${row.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg text-text-secondary transition hover:bg-red-50 hover:text-red-600">×</button>
      </div>
      <div className="mt-3 grid gap-4 @2xl:grid-cols-2">
        <div>
          <span className={sectionLabel}>One batch makes</span>
          <div className="grid grid-cols-2 items-start gap-3">
            <Field label="Batch amount" value={row.buyQty} onChange={(buyQty) => onChange({ buyQty })} error={typedError(quantityError, row.buyQty)} placeholder="0" />
            <SelectField label="Batch unit" value={row.buyUnit} onChange={setUnit} options={UNIT_OPTIONS} />
          </div>
          {hint ? <p className="mt-1 text-xs text-text-secondary">{hint}</p> : null}
        </div>
        <div>
          <span className={sectionLabel}>Used in this dish</span>
          <div className="grid grid-cols-2 items-start gap-3">
            <Field label="Used quantity" value={row.useQty} onChange={(useQty) => onChange({ useQty })} error={typedError(quantityError, row.useQty)} placeholder="0" />
            <SelectField label="Used unit" value={row.useUnit} onChange={(useUnit) => onChange({ useUnit })} options={usedUnitOptions(row.buyUnit) ?? compatibleUnitOptions(row.buyUnit)} />
          </div>
          {children}
          {row.buyQty.trim() && (row.useQty !== row.buyQty || row.useUnit !== row.buyUnit) ? (
            <button type="button" onClick={() => onChange({ useQty: row.buyQty, useUnit: row.buyUnit })} className="inline-flex min-h-11 items-center text-xs font-semibold text-primary underline">Use a whole batch</button>
          ) : null}
        </div>
      </div>
      {choice?.hasExtras ? <p className="mt-2 text-xs text-text-secondary">Only its ingredients are counted here. Add the time and packaging to this dish.</p> : null}
      {line?.error ? <p className="mt-2 text-xs font-semibold text-red-600">{line.error}</p> : null}
    </div>
  );
}
