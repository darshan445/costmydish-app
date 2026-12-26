'use client';

import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { DownloadIcon, LockIcon, secondaryButtonClass, yieldText } from '../ui';

const FILES = [
  ['xlsx', 'Everything in one Excel file', 'Recipes, amounts, steps, ingredients, packaging, inventory and quotes, each on its own sheet'],
  ['csv', 'All recipes as CSV', 'One row per recipe with its costs, price and profit. Opens in Google Sheets and Excel'],
  ['costs', 'All cost sheets as PDF', 'A page for each recipe: costs, price and profit'],
  ['book', 'Recipe book as PDF', 'A page for each recipe: amounts, steps and photo. No prices, so you can share it'],
];

/** "Download" on the recipes page. A free account sees what it is and goes to onUpgrade. */
export function DownloadMenu({ canExport, onUpgrade, userId, dishes, symbol, code }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const away = (event) => { if (!box.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', escape); };
  }, [open]);

  async function download(kind) {
    setBusy(kind);
    setFailed(false);
    track('export_all_tapped', { kind, recipe_count: dishes.length });
    try {
      const { downloadAll } = await import('@/lib/export-all-store');
      await downloadAll(kind, { userId, dishes, symbol, code, yields: ({ cost: { main } }) => yieldText(main.quantity, main.unitName, main.unitLabel) });
      track('export_all_completed', { kind, recipe_count: dishes.length });
      setOpen(false);
    } catch (error) {
      track('export_all_failed', { kind, message: error?.message ?? 'unknown' });
      setFailed(true);
    } finally {
      setBusy('');
    }
  }

  if (!canExport) return <button type="button" onClick={onUpgrade} className={secondaryButtonClass}><LockIcon />Download · Upgrade</button>;
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)} className={secondaryButtonClass}><DownloadIcon />Download all</button>
      {open ? (
        <div className="absolute left-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-2 shadow-xl sm:left-auto sm:right-0" data-testid="download-menu">
          {FILES.map(([kind, title, text]) => (
            <button key={kind} type="button" disabled={Boolean(busy)} onClick={() => download(kind)} className="block w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-surface-alt disabled:opacity-60">
              <span className="block text-sm font-bold text-text">{busy === kind ? 'Making the file…' : title}</span>
              <span className="block text-xs leading-relaxed text-text-secondary">{text}</span>
            </button>
          ))}
          {failed ? <p role="alert" className="px-3 pb-2 pt-1 text-xs font-semibold text-red-600">Couldn’t make the file. Check your connection and try again.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
