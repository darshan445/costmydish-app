'use client';

import { useState } from 'react';
import { Dialog, primaryButtonClass, secondaryButtonClass } from '@/app/dashboard/ui';

/**
 * Checklist of AI-suggested ingredient names, same states and copy as the app's SuggestIngredientsModal:
 * loading | error (retry) | exhausted (nothing new) | checklist (preselected names ticked to start).
 */
export function SuggestIngredientsDialog({ mode = 'fill', loading, error, exhausted, names, preselected = names, onConfirm, onRetry, onClose }) {
  const [selected, setSelected] = useState(() => new Set(preselected));
  const isMore = mode === 'more';
  const allSelected = names.length > 0 && selected.size === names.length;

  const toggle = (name) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  let footer = null;
  if (!loading && exhausted) {
    footer = <button type="button" onClick={onClose} className={primaryButtonClass}>Done</button>;
  } else if (!loading && error) {
    footer = (
      <>
        <button type="button" onClick={onClose} className={secondaryButtonClass}>Cancel</button>
        <button type="button" onClick={onRetry} className={primaryButtonClass}>Try again</button>
      </>
    );
  } else if (!loading && names.length) {
    footer = (
      <>
        <button type="button" onClick={onClose} className={secondaryButtonClass}>Not now</button>
        <button type="button" onClick={() => onConfirm([...selected])} disabled={selected.size === 0} className={primaryButtonClass}>
          {selected.size === 1 ? 'Add 1 ingredient' : `Add ${selected.size} ingredients`}
        </button>
      </>
    );
  }

  return (
    <Dialog title={isMore ? 'Add from suggestions' : 'Suggest ingredients'} onClose={onClose} footer={footer}>
      {loading ? (
        <div className="flex flex-col items-center gap-3 py-8 text-sm text-text-secondary" role="status">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          {isMore ? 'Checking your saved list…' : 'Suggesting ingredients…'}
        </div>
      ) : exhausted ? (
        <div className="py-6 text-center">
          <p className="text-2xl text-primary" aria-hidden="true">✓</p>
          <p className="mt-2 font-bold text-text">You’re covered</p>
          <p className="mt-1 text-sm text-text-secondary">Nothing new to add for this dish. You can still add ingredients manually.</p>
        </div>
      ) : error ? (
        <p className="py-6 text-center text-sm font-semibold text-red-600" role="alert">{error}</p>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-text-secondary">
            {isMore
              ? 'These were on your first suggestion and aren’t on the dish now. Add any you still want.'
              : 'Tick what goes into your dish. Next you add how much you use and what you paid. Ingredients from your Library are already ticked.'}
          </p>
          <button
            type="button"
            onClick={() => setSelected(allSelected ? new Set() : new Set(names))}
            className="mt-3 text-sm font-semibold text-primary underline"
          >
            {allSelected ? 'Deselect all' : 'Select all'}
          </button>
          <ul className="mt-3 space-y-2">
            {names.map((name) => (
              <li key={name}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm text-text">
                  <input
                    type="checkbox"
                    checked={selected.has(name)}
                    onChange={() => toggle(name)}
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  {name}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
