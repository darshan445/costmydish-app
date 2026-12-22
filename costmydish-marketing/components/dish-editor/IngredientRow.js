'use client';

import { IngredientNameInput } from '@/components/IngredientNameInput';
import { rowNeeds, useUnitOptions as unitsForUse } from '@/lib/dish-rows';
import { NAME_MAX_LENGTH, UNIT_OPTIONS, formatMoney, positiveNumberError, priceError, typedError, wastePercentError } from '@/lib/food-cost';
import { sameAsLibrary } from '@/lib/library-match';
import { Field, RemoveButton, UnitSelect, inputClass, labelClass } from './fields';

const UNIT_LABELS = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));
const NEEDS_LABEL = { name: 'Needs a name', amount: 'Needs an amount', weight: 'Needs a weight', price: 'Needs a price', fix: 'Check the numbers' };

const quantityError = (value) => typedError((text) => positiveNumberError(text, 'quantity'), value);

/** "each" and "piece" read better left out: "3 used", not "3 each used". */
export function amountText(quantity, unit) {
  if (['each', 'piece'].includes(unit)) return String(quantity);
  return `${quantity} ${UNIT_LABELS[unit] ?? unit}${unit === 'cup' && Number(quantity) > 1 ? 's' : ''}`;
}

function Summary({ row, currency, fromLibrary }) {
  const bits = [];
  if (row.useQty.trim() && row.useUnit) bits.push(`Uses ${amountText(row.useQty, row.useUnit)}`);
  if (row.buyPrice.trim() && !typedError(priceError, row.buyPrice)) bits.push(`${formatMoney(Number(row.buyPrice), currency)} for ${amountText(row.buyQty, row.buyUnit)}`);
  if (Number(row.wastePercent) > 0) bits.push(`${row.wastePercent}% waste`);
  return (
    <>
      <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
        {bits.join(' · ')}
        {fromLibrary ? <span className="font-semibold text-primary">{bits.length ? ' · ' : ''}From your Library</span> : null}
      </p>
      {row.said ? <p className="text-xs leading-relaxed text-text-secondary [overflow-wrap:anywhere]">Recipe says “{row.said}”</p> : null}
    </>
  );
}

/**
 * One ingredient. row.mode: 'closed' (one line), 'price' (asks what was paid), 'use' (also asks how much is used),
 * 'edit' (every field). A finished row stays open until the user closes it, so nothing jumps while they type.
 */
export function IngredientRow({ row, cost, error, currency, library, libraryItem, usedKeys, onChange, onMode, onPick, onRemove, onNext }) {
  const needs = rowNeeds(row);
  const done = needs === 'done';
  const editing = row.mode === 'edit';
  const asking = row.mode === 'price' || row.mode === 'use';
  const showUse = editing || row.mode === 'use';
  const closed = !editing && !asking;
  const label = row.name.trim() || 'New ingredient';
  const fromLibrary = Boolean(libraryItem) && sameAsLibrary(libraryItem, row);
  const onEnter = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    onNext(event.currentTarget);
  };
  const empty = (value) => !String(value).trim();

  return (
    <li data-row={row.id} data-testid="ingredient-row" data-needs={needs} className={`rounded-xl border p-3 sm:p-4 ${done ? 'border-border' : 'border-amber-300 bg-amber-50/40'}`}>
      <div className="flex items-start gap-1 sm:gap-2">
        <div className={`min-w-0 flex-1 ${editing ? '' : 'self-center'}`}>
          {editing ? (
            <div>
              <span className={labelClass}>Ingredient</span>
              <IngredientNameInput
                value={row.name}
                onChange={(value) => onChange(row.id, 'name', value)}
                onPick={(item) => onPick(row.id, item)}
                library={library}
                usedKeys={usedKeys}
                currency={currency}
                className={`${inputClass} font-semibold`}
                maxLength={NAME_MAX_LENGTH}
              />
            </div>
          ) : (
            <p className="text-sm font-bold leading-snug text-text [overflow-wrap:anywhere]">{label}</p>
          )}
        </div>
        <div className={`flex shrink-0 items-center ${editing ? 'pt-5' : '-my-1.5 -mr-1.5'}`}>
          <div className="text-right">
            {done
              ? <p className="text-sm font-bold text-text">{formatMoney(cost, currency)}</p>
              : <p className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-1 text-xs font-bold leading-tight text-amber-900">{NEEDS_LABEL[needs]}</p>}
          </div>
          {closed ? (
            <button type="button" onClick={() => onMode(row.id, 'edit')} aria-label={`Edit ${label}`} className="ml-1 min-h-11 min-w-11 rounded-lg px-2 text-sm font-semibold text-primary hover:underline">Edit</button>
          ) : null}
          <RemoveButton label={`Remove ${label}`} onClick={() => onRemove(row.id)} />
        </div>
      </div>

      {editing ? null : <Summary row={row} currency={currency} fromLibrary={fromLibrary} />}

      {showUse || asking ? (
        <div className="mt-3 grid grid-cols-6 items-start gap-2 sm:gap-3">
          {showUse ? (
            <>
              <Field
                className="col-span-3"
                label={needs === 'weight' ? 'How much is that?' : 'Amount used'}
                value={row.useQty}
                onChange={(value) => onChange(row.id, 'useQty', value)}
                error={quantityError(row.useQty)}
                missing={empty(row.useQty)}
                placeholder="e.g. 200"
                aria-label={`Amount of ${label} used`}
                data-amount
                enterKeyHint="next"
                onKeyDown={onEnter}
              />
              <UnitSelect className="col-span-3" label="Unit" value={row.useUnit} onChange={(value) => onChange(row.id, 'useUnit', value)} options={unitsForUse(row)} />
              {needs === 'weight' ? (
                <p className="col-span-6 text-xs font-semibold leading-relaxed text-amber-800">
                  You buy this by {UNIT_LABELS[row.buyUnit]} but the recipe uses {amountText(row.useQty, row.useUnit)}. Enter the amount in g, oz or ml, or change what you buy it in.
                </p>
              ) : null}
            </>
          ) : null}
          <Field
            className="col-span-2"
            label="You paid"
            prefix={currency}
            value={row.buyPrice}
            onChange={(value) => onChange(row.id, 'buyPrice', value)}
            error={typedError(priceError, row.buyPrice)}
            missing={empty(row.buyPrice)}
            placeholder="0.00"
            aria-label={`Price you paid for ${label}`}
            enterKeyHint="next"
            onKeyDown={onEnter}
          />
          <Field
            className="col-span-2"
            label="For (pack)"
            value={row.buyQty}
            onChange={(value) => onChange(row.id, 'buyQty', value)}
            error={quantityError(row.buyQty)}
            missing={empty(row.buyQty)}
            placeholder="Size"
            aria-label={`Pack size of ${label}`}
            enterKeyHint="next"
            onKeyDown={onEnter}
          />
          <UnitSelect className="col-span-2" label="Pack unit" value={row.buyUnit} onChange={(value) => onChange(row.id, 'buyUnit', value)} />
          {editing ? (
            <Field
              className="col-span-6 sm:col-span-3"
              label="Waste or trim (optional)"
              suffix="%"
              value={row.wastePercent}
              onChange={(value) => onChange(row.id, 'wastePercent', value)}
              error={typedError(wastePercentError, row.wastePercent)}
              hint="Peel, bones or trim you throw away."
              placeholder="0"
            />
          ) : null}
        </div>
      ) : null}

      {error && needs !== 'weight' ? <p className="mt-2 text-xs font-semibold text-red-600">{error}</p> : null}
      {libraryItem && !fromLibrary && row.buyPrice.trim() ? (
        <p className="mt-2 text-xs leading-relaxed text-amber-800">
          Your Library has {formatMoney(Number(libraryItem.purchase_price), currency)} for {amountText(Number(libraryItem.purchase_quantity), libraryItem.purchase_unit)}. You can choose which price to keep when you save.{' '}
          <button type="button" onClick={() => onPick(row.id, libraryItem)} className="font-semibold underline">Use the Library price</button>
        </p>
      ) : null}
      {closed ? null : <button
        type="button"
        onClick={() => onMode(row.id, editing || (asking && done) ? 'closed' : 'edit')}
        aria-label={`${editing || (asking && done) ? 'Close' : 'Edit'} ${label}`}
        className="-mb-2 mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:underline"
      >
        {editing || (asking && done) ? 'Done' : 'Edit name, amount or waste'}
      </button>}
    </li>
  );
}
