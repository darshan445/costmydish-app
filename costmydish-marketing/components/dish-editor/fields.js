'use client';

import { useId } from 'react';
import { SELLING_UNITS, UNIT_OPTIONS } from '@/lib/food-cost';

// 16px text on phones: iOS zooms the page when a smaller field gets focus
export const inputClass =
  'min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm';
export const labelClass = 'mb-1 block text-xs font-semibold text-text-secondary';
export const linkButtonClass = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-2 hover:underline';
export const cardClass = 'rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5';

/** Labelled input with its error or hint underneath. missing: the field the "next" button should go to. */
export function Field({ label, value, onChange, error, hint, placeholder, numeric = 'decimal', prefix, suffix, maxLength, className = '', missing = false, inputRef, ...rest }) {
  const noteId = useId();
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={labelClass}>{label}</span>
      <span className={`flex min-h-11 items-center rounded-lg border bg-surface transition focus-within:ring-2 ${error ? 'border-red-500 focus-within:ring-red-500/15' : missing ? 'border-amber-400 focus-within:border-primary focus-within:ring-primary/15' : 'border-border focus-within:border-primary focus-within:ring-primary/15'}`}>
        {prefix ? <span aria-hidden="true" className="shrink-0 pl-3 text-sm font-medium text-text">{prefix}</span> : null}
        <input
          ref={inputRef}
          inputMode={numeric === 'integer' ? 'numeric' : numeric === 'decimal' ? 'decimal' : 'text'}
          autoComplete="off"
          className={`h-[42px] w-full min-w-0 rounded-lg bg-transparent text-base text-text outline-none sm:text-sm ${prefix ? 'pl-1.5 pr-2' : 'px-3'}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? noteId : undefined}
          data-missing={missing || Boolean(error) || undefined}
          {...rest}
        />
        {suffix ? <span className="shrink-0 pr-3 text-sm text-text-secondary">{suffix}</span> : null}
      </span>
      {error ? (
        <span id={noteId} className="mt-1 block text-xs font-semibold text-red-600">{error}</span>
      ) : hint ? (
        <span id={noteId} className="mt-1 block text-xs text-text-secondary">{hint}</span>
      ) : null}
    </label>
  );
}

const selectClass = `${inputClass} pr-1`;

/** name: a fuller name for screen readers when several rows show the same label. */
export function UnitSelect({ label, name, value, onChange, options = UNIT_OPTIONS, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={labelClass}>{label}</span>
      <select aria-label={name} value={value} onChange={(event) => onChange(event.target.value)} className={selectClass} data-missing={value ? undefined : true}>
        {value ? null : <option value="" disabled>Choose</option>}
        {options.map((group) => (
          <optgroup key={group.group} label={group.group}>
            {group.units.map(([unit, name]) => <option key={unit} value={unit}>{name}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function SelectField({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={labelClass}>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={selectClass}>
        {options.map(([option, name]) => <option key={option} value={option}>{name}</option>)}
      </select>
    </label>
  );
}

export const SELLING_UNIT_OPTIONS = SELLING_UNITS;

export function RemoveButton({ label, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition hover:bg-red-50 hover:text-red-600">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  );
}
