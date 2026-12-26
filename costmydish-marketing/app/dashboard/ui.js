'use client';

import Link from 'next/link';
import { useEffect, useId, useRef } from 'react';
import { track } from '@/lib/analytics';
import { dishStatus, NOT_COUNTED } from '@/lib/dish-status';
import { MARGIN_LABELS, SELLING_UNITS, UNIT_OPTIONS } from '@/lib/food-cost';

export const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50';
export const secondaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-bold text-text transition hover:border-primary/30 disabled:opacity-50';
export const dangerButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-red-600 px-5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50';

const UNIT_LABELS = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));

export function unitLabel(unit) {
  return UNIT_LABELS[unit] ?? unit;
}

/** "24 pieces", "1 whole dish" for a selling format. */
export function yieldText(quantity, unitName, unitLabelText) {
  const label = (unitLabelText ?? SELLING_UNITS.find(([value]) => value === unitName)?.[1] ?? 'serving').toLowerCase();
  const word = label === 'whole' ? 'whole dish' : label;
  const q = Number(quantity) || 1;
  if (q === 1 || ['dozen', 'whole dish'].includes(word)) return `${q} ${word}`;
  if (/(s|x|z|ch|sh)$/.test(word)) return `${q} ${word}es`;
  return `${q} ${word}s`;
}

export function unitWord(unitName, unitLabelText) {
  const label = (unitLabelText ?? SELLING_UNITS.find(([value]) => value === unitName)?.[1] ?? 'serving').toLowerCase();
  return label === 'whole' ? 'whole dish' : label;
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-text sm:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-text-secondary">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageBody({ children }) {
  return (
    <div className="px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">{children}</div>
    </div>
  );
}

const STATUS_STYLES = {
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  loss: 'bg-red-50 text-red-700 border-red-200',
  none: 'bg-surface-alt text-text-secondary border-border',
};

const pillClass = 'inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold';

/** One way a dish is sold. counted: labor and packaging are in its cost, so "On target" may be said. */
/** missing: what isn't counted yet, when `counted` is false. */
export function StatusPill({ status, counted = true, missing = NOT_COUNTED }) {
  if (!status) return null;
  const partial = status === 'good' && !counted;
  return <span className={`${pillClass} ${STATUS_STYLES[partial ? 'none' : status]}`}>{partial ? missing : MARGIN_LABELS[status]}</span>;
}

/** The dish as a whole, the same on every screen. */
export function DishStatus({ dish }) {
  const { tone, label } = dishStatus(dish);
  return <span className={`${pillClass} ${STATUS_STYLES[tone]}`} data-testid="dish-status">{label}</span>;
}

/** A select next to a search box: what it is for is only read out, its options say it. options: [[value, label]]. */
export function SmallSelect({ label, value, onChange, options }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 min-w-0 max-w-full flex-1 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-text outline-none transition hover:border-primary/30 focus:border-primary focus:ring-2 focus:ring-primary/15 sm:flex-none">
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  );
}

export function SearchInput({ value, onChange, placeholder }) {
  return (
    <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-text-secondary" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span className="sr-only">{placeholder}</span>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent py-2 text-sm text-text outline-none"
      />
    </label>
  );
}

export function EmptyState({ title, description, actionLabel, actionHref, onAction, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      <p className="text-base font-bold text-text">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-md text-sm text-text-secondary">{description}</p> : null}
      {actionLabel && actionHref ? (
        <Link href={actionHref} className={`${primaryButtonClass} mt-5`}>{actionLabel}</Link>
      ) : actionLabel && onAction ? (
        <button type="button" onClick={onAction} className={`${primaryButtonClass} mt-5`}>{actionLabel}</button>
      ) : null}
      {children}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
      {message}{' '}
      {onRetry ? (
        <button type="button" onClick={onRetry} className="font-semibold underline">Try again</button>
      ) : null}
    </div>
  );
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-2xl border border-border bg-surface" />
      ))}
    </div>
  );
}

/** Centered dialog; Escape and the backdrop close it unless `busy`. */
export function Dialog({ title, onClose, busy = false, children, footer }) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Close" onClick={busy ? undefined : onClose} className="absolute inset-0 cursor-default bg-black/40" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-surface p-6 shadow-2xl sm:max-w-lg sm:rounded-3xl"
      >
        <h2 id={titleId} className="text-lg font-extrabold text-text">{title}</h2>
        <div className="mt-4">{children}</div>
        {footer ? <div className="sticky -bottom-6 -mx-6 -mb-6 mt-3 flex flex-col-reverse gap-2 bg-surface px-6 pb-6 pt-3 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel, busy, error, onConfirm, onClose }) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      busy={busy}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryButtonClass}>Cancel</button>
          <button type="button" onClick={onConfirm} disabled={busy} className={dangerButtonClass}>
            {busy ? 'Deleting…' : confirmLabel}
          </button>
        </>
      )}
    >
      <p className="text-sm leading-relaxed text-text-secondary">{message}</p>
      {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
    </Dialog>
  );
}

export function DownloadIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

export function LockIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * Shown when a free account taps a paid feature (the web's version of the app's paywall).
 * upgradeHref opens the plan picker; without web billing, the store links do the job.
 */
/** reason, source: counts the message as shown, for prompts that no tap opens (a tap counts itself). */
export function UpgradePrompt({ title, message, upgradeHref, billingEnabled, appStoreHref, playStoreHref, onDismiss, reason, source }) {
  const counted = useRef(false);
  useEffect(() => {
    if (!reason || counted.current) return;
    counted.current = true;
    track('paywall_triggered', { reason, source });
  }, [reason, source]);
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4" role="alert">
      <p className="flex items-start gap-2 text-sm font-bold text-amber-800"><span className="mt-0.5 shrink-0"><LockIcon size={15} /></span>{title}</p>
      <p className="mt-1 text-xs text-amber-800/90">{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {billingEnabled ? (
          <Link href={upgradeHref} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-xs font-bold text-white shadow-sm">Choose a plan</Link>
        ) : null}
        {appStoreHref ? <a href={appStoreHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-xs font-bold text-text shadow-sm">App Store</a> : null}
        {playStoreHref ? <a href={playStoreHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-xs font-bold text-text shadow-sm">Google Play</a> : null}
        {onDismiss ? <button type="button" onClick={onDismiss} className="min-h-11 px-2 text-xs font-semibold text-amber-800 underline">Dismiss</button> : null}
      </div>
    </div>
  );
}
