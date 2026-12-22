'use client';

import { useState } from 'react';
import { primaryButtonClass, secondaryButtonClass } from '@/app/dashboard/ui';
import { MAX_PASTE_CHARS, UNREAD_REASONS } from '@/lib/recipe-paste';
import { inputClass, labelClass, linkButtonClass } from './fields';

const EXAMPLE = '2 1/4 cups all-purpose flour\n1 cup butter\n2 eggs\n200 g dark chocolate';

/** The paste box. onRead returns an error message, or nothing when the ingredients were added. */
export function PasteRecipe({ text, onText, onRead, onCancel }) {
  const [error, setError] = useState('');
  return (
    <div className="rounded-xl bg-primary/5 p-3 sm:p-4">
      <label className="block">
        <span className="block text-sm font-bold text-text">Paste your recipe</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-text-secondary">One ingredient per line, or rows copied from Excel or Google Sheets.</span>
        <textarea
          rows={6}
          value={text}
          maxLength={MAX_PASTE_CHARS}
          onChange={(event) => { onText(event.target.value); setError(''); }}
          placeholder={EXAMPLE}
          aria-invalid={error ? true : undefined}
          className={`${inputClass} mt-2 block resize-y py-2.5 leading-relaxed`}
        />
      </label>
      {error ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">{error}</p> : null}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="button" disabled={!text.trim()} onClick={() => setError(onRead(text) ?? '')} className={primaryButtonClass}>Add these ingredients</button>
        {onCancel ? <button type="button" onClick={onCancel} className={secondaryButtonClass}>Cancel</button> : null}
      </div>
    </div>
  );
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** What happened to the pasted text, with an undo. needs: how many of those ingredients still miss something. */
export function PasteSummary({ summary, needs, onUndo, onDismiss, summaryRef }) {
  const { added, matched, name, yieldText, keptName, leftOut, ignoredColumns } = summary;
  return (
    <div ref={summaryRef} tabIndex={-1} role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm outline-none sm:p-4" data-testid="paste-summary">
      <p className="font-bold text-primary-dark">
        {added === 0 ? 'No ingredients added yet' : `${plural(added, 'ingredient')} added`}
        {name ? ` to ${name}` : ''}
      </p>
      <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
        {matched ? `${plural(matched, 'price')} came from your Library. ` : ''}
        {needs ? `${needs === 1 ? '1 needs' : `${needs} need`} a price or amount from you.` : added ? 'All have a price and amount.' : ''}
        {yieldText ? ` Makes ${yieldText}.` : ''}
        {keptName ? ` We kept your dish name and left out “${keptName}”.` : ''}
        {ignoredColumns.length ? ` Not used from your sheet: ${ignoredColumns.join(', ')}.` : ''}
      </p>
      {leftOut.length ? (
        <details className="mt-1 text-xs text-text-secondary">
          <summary className="min-h-8 cursor-pointer py-1.5 font-semibold">{plural(leftOut.length, 'line')} left out (titles, method and notes)</summary>
          <ul className="max-h-48 space-y-1 overflow-y-auto pb-1 pl-4">
            {leftOut.map((line, index) => <li key={index} className="list-disc [overflow-wrap:anywhere]">{line.text}</li>)}
          </ul>
        </details>
      ) : null}
      <div className="-mb-2 flex gap-5">
        <button type="button" onClick={onUndo} className={linkButtonClass}>Undo paste</button>
        <button type="button" onClick={onDismiss} className={linkButtonClass}>OK</button>
      </div>
    </div>
  );
}

/** Pasted lines that couldn't be read: fix and add, use as the dish name, or skip. */
export function UnreadLines({ lines, canName, onAdd, onName, onSkip, onSkipAll }) {
  const [edits, setEdits] = useState({});
  const [stillUnread, setStillUnread] = useState({});
  return (
    <section aria-label="Lines to check" className="rounded-xl border border-amber-300 bg-amber-50 p-3 sm:p-4" data-testid="unread-lines">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-amber-900">{lines.length === 1 ? '1 line needs a look' : `${lines.length} lines need a look`}</h3>
        {lines.length > 1 ? <button type="button" onClick={onSkipAll} className="min-h-11 text-xs font-semibold text-amber-900 underline">Skip all</button> : null}
      </div>
      <ul className="mt-2 space-y-3">
        {lines.map((line) => {
          const value = edits[line.id] ?? line.text;
          const reason = stillUnread[line.id] ?? line.reason;
          const add = () => {
            const problem = onAdd(line.id, value);
            if (problem) setStillUnread({ ...stillUnread, [line.id]: problem });
          };
          return (
            <li key={line.id}>
              <label className="block">
                <span className={`${labelClass} text-amber-900!`}>{UNREAD_REASONS[reason] ?? UNREAD_REASONS.check}</span>
                <input
                  value={value}
                  onChange={(event) => setEdits({ ...edits, [line.id]: event.target.value })}
                  onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }}
                  className={inputClass}
                />
              </label>
              <div className="flex flex-wrap gap-x-5">
                <button type="button" onClick={add} className={linkButtonClass}>Add ingredient</button>
                {line.reason === 'name' && canName ? <button type="button" onClick={() => onName(line.id, value)} className={linkButtonClass}>Use as dish name</button> : null}
                <button type="button" onClick={() => onSkip(line.id)} aria-label={`Skip ${line.text}`} className={`${linkButtonClass} text-text-secondary!`}>Skip</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
