'use client';

import { linkButtonClass } from './fields';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** What was just filled in, with an undo. summary: see fill() in DishEditor. needs: how many of those ingredients still miss something. */
export function ReadSummary({ summary, needs, onUndo, onDismiss, summaryRef }) {
  const { added, matched, estimates, keptName, leftOut, ignoredColumns, source, note } = summary;
  const title = source === 'example' ? 'This is an example with example prices' : added === 0 ? 'No ingredients added yet' : `${plural(added, 'ingredient')} added`;
  const text = [
    note,
    source === 'example' ? 'Change anything to see the cost move.' : '',
    summary.suggested ? 'The amounts are suggestions. Change them to match your recipe.' : '',
    matched ? `${plural(matched, 'price')} came from your Library.` : '',
    estimates && source !== 'example' ? `${plural(estimates, 'price')} ${estimates === 1 ? 'is an estimate' : 'are estimates'}. Tap one to put in what you pay.` : '',
    needs ? `${needs === 1 ? '1 needs' : `${needs} need`} something from you.` : '',
    summary.truncated ? 'The recipe was very long, so check that the last ingredients are here.' : '',
    keptName ? `We kept your dish name and left out “${keptName}”.` : '',
    ignoredColumns.length ? `Not used from your sheet: ${ignoredColumns.join(', ')}.` : '',
  ].filter(Boolean).join(' ');
  return (
    <div ref={summaryRef} tabIndex={-1} role="status" className="rounded-xl bg-primary/5 px-3 pt-2.5 text-sm outline-none sm:px-4" data-testid="read-summary">
      <p className="font-bold text-primary-dark">{title}</p>
      {text ? <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{text}</p> : null}
      {leftOut.length ? (
        <details className="text-xs text-text-secondary">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{plural(leftOut.length, 'line')} not used (titles, method and notes)</summary>
          <ul className="max-h-48 space-y-1 overflow-y-auto pb-2 pl-4">
            {leftOut.map((line, index) => <li key={index} className="list-disc [overflow-wrap:anywhere]">{line.text}</li>)}
          </ul>
        </details>
      ) : null}
      <div className="flex gap-5">
        <button type="button" onClick={onUndo} className={linkButtonClass}>Undo</button>
        <button type="button" onClick={onDismiss} className={linkButtonClass}>OK</button>
      </div>
    </div>
  );
}
