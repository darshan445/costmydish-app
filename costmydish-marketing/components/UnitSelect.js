import { UNIT_OPTIONS } from '@/lib/food-cost';

const base = 'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';

/** Unit picker of the calculators. An empty value waits for a choice. */
export function UnitSelect({ value, onChange, label, options = UNIT_OPTIONS, className = base }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={className}>
      {value ? null : <option value="" disabled>Choose unit</option>}
      {options.map((group) => (
        <optgroup key={group.group} label={group.group}>
          {group.units.map(([unitValue, unitLabel]) => <option key={unitValue} value={unitValue}>{unitLabel}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
