'use client';

import { useId } from 'react';
import { NameCombobox } from '@/components/NameCombobox';
import { matching } from '@/components/IngredientNameInput';
import { inputClass, labelClass } from '@/components/ToolKit';
import { formatMoney } from '@/lib/food-cost';
import { nameKey } from '@/lib/library-match';
import { PACKAGING_NAME_MAX, packagingState } from '@/lib/packaging';

const costText = (item) => String(Number(item.cost));

/** Name box of a packaging row that suggests saved packaging; picking one fills in its cost. saved: rows of web_packaging, or null without an account. */
export function PackagingName({ label, row, onChange, saved, currency, placeholder, className = '' }) {
  const id = useId();
  const items = matching((saved ?? []), nameKey(row.name)).slice(0, 6).map((item) => ({ key: item.id, label: item.name, detail: `${formatMoney(Number(item.cost), currency)} each`, item }));
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <NameCombobox
        id={id}
        label={label}
        value={row.name}
        onChange={(name) => onChange({ name })}
        onPick={({ item }) => onChange({ name: item.name, cost: costText(item) })}
        groups={[{ title: 'Your packaging', items }]}
        className={inputClass}
        placeholder={placeholder}
        maxLength={PACKAGING_NAME_MAX}
      />
    </div>
  );
}

/** Under a packaging row: whether it follows the saved price. */
export function PackagingNote({ row, onChange, saved, currency, className = '' }) {
  if (!saved) return null;
  const { state, item } = packagingState(row, saved);
  if (state === 'none') return null;
  if (state === 'same') return <p className={`text-xs font-semibold text-primary ${className}`}>✓ From your packaging</p>;
  if (state === 'new') return <p className={`text-xs text-text-secondary ${className}`}>New: we’ll keep it, so you can pick it for your next recipe.</p>;
  return (
    <p className={`text-xs text-amber-700 ${className}`}>
      You saved it at {formatMoney(Number(item.cost), currency)}. Only this recipe uses your new cost.{' '}
      <button type="button" onClick={() => onChange({ cost: costText(item) })} className="inline-flex min-h-11 items-center font-semibold underline">Use {formatMoney(Number(item.cost), currency)}</button>
    </p>
  );
}
