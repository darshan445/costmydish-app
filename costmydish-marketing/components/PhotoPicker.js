'use client';

import { useEffect, useRef, useState } from 'react';
import { primaryButtonClass, secondaryButtonClass } from '@/app/dashboard/ui';
import { qrMatrix } from '@/lib/qr';

const linkClass = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline';

function FileButton({ children, className, disabled, onPick, ...input }) {
  return (
    <label className={`${className} cursor-pointer focus-within:ring-2 focus-within:ring-primary/40 ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      {children}
      <input type="file" className="sr-only" disabled={disabled} onChange={(event) => { onPick([...event.target.files]); event.target.value = ''; }} {...input} />
    </label>
  );
}

/** The address of a page as a QR code. Made here in the browser, and it holds nothing but the address. */
function PhoneCode({ path }) {
  const { origin, hostname } = window.location;
  const address = `${origin}${path}`;
  const grid = qrMatrix(address);
  if (!grid) return null;
  const size = grid.length + 8;
  return (
    <div className="flex flex-wrap items-center gap-4 pb-1" data-testid="phone-code">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR code for ${address}`} data-address={address} className="h-36 w-36 shrink-0 rounded-lg border border-border bg-white" shapeRendering="crispEdges">
        <path d={grid.flatMap((row, r) => row.map((dark, c) => (dark ? `M${c + 4} ${r + 4}h1v1h-1z` : ''))).join('')} fill="#000" />
      </svg>
      <p className="min-w-40 flex-1 text-sm leading-relaxed text-text-secondary">
        Point your phone’s camera at this code and sign in there. What you save on your phone is in this account too.
        {['localhost', '127.0.0.1'].includes(hostname) ? <strong className="mt-1 block text-text">This is a test address on this computer, so a phone can’t open it.</strong> : null}
      </p>
    </div>
  );
}

/**
 * Choosing photos or a PDF, for receipts and recipes. On a phone: camera or files. With a mouse: a file, dropping it, or
 * pasting a screenshot, and a code to go on with the phone. onPick(files). first: nothing chosen yet. path: this page.
 */
export function PhotoPicker({ onPick, disabled = false, first = true, pdf = true, path }) {
  const [over, setOver] = useState(false);
  const [phone, setPhone] = useState(false);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = disabled ? null : onPick; }, [onPick, disabled]);
  useEffect(() => {
    // Text pasted into a field stays text; only a picture or a file is taken here
    const paste = (event) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (!files.length || !pick.current) return;
      event.preventDefault();
      pick.current(files);
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, []);

  const drag = (event) => {
    if (![...event.dataTransfer.types].includes('Files')) return;
    event.preventDefault();
    setOver(!disabled);
  };
  const drop = (event) => {
    event.preventDefault();
    setOver(false);
    if (!disabled && event.dataTransfer.files.length) onPick([...event.dataTransfer.files]);
  };
  const accept = pdf ? 'image/*,application/pdf' : 'image/*';
  return (
    <div>
      <div
        onDragEnter={drag}
        onDragOver={drag}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOver(false); }}
        onDrop={drop}
        data-testid="drop-zone"
        className={`flex flex-wrap items-center gap-2 pointer-fine:rounded-xl pointer-fine:border-2 pointer-fine:border-dashed pointer-fine:p-4 ${over ? 'border-primary bg-primary/5' : 'border-border'}`}
      >
        <FileButton className={`${first ? primaryButtonClass : secondaryButtonClass} pointer-fine:hidden`} disabled={disabled} onPick={onPick} accept="image/*" capture="environment">{first ? 'Take a photo' : 'Take another photo'}</FileButton>
        <FileButton className={`${secondaryButtonClass} ${first ? 'pointer-fine:border-primary pointer-fine:bg-primary pointer-fine:text-white' : ''}`} disabled={disabled} onPick={onPick} accept={accept} multiple>
          <span className="pointer-fine:hidden">{pdf ? 'Choose a photo or PDF' : 'Choose another photo'}</span>
          <span className="hidden pointer-fine:inline">{first ? 'Choose a file' : 'Choose another file'}</span>
        </FileButton>
        <p className="hidden text-sm text-text-secondary pointer-fine:block">{over ? 'Let go to add it' : 'or drop it here, or paste a screenshot (Ctrl or ⌘ + V)'}</p>
      </div>
      {path ? (
        <div className="hidden pointer-fine:block">
          <button type="button" onClick={() => setPhone(!phone)} aria-expanded={phone} className={linkClass}>{phone ? 'Hide the code' : 'Use your phone’s camera instead'}</button>
          {phone ? <PhoneCode path={path} /> : null}
        </div>
      ) : null}
    </div>
  );
}
