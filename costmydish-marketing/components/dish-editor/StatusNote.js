'use client';

/** Autosave state of the new-dish draft. */
export function StatusNote({ status }) {
  if (!status) return null;
  const label = status === 'saving' ? 'Saving draft…' : status === 'saved' ? '✓ Draft saved' : 'Couldn’t save the draft in this browser';
  return <span role="status" aria-live="polite" className={`text-xs ${status === 'failed' ? 'text-amber-800' : 'text-text-secondary'}`}>{label}</span>;
}
