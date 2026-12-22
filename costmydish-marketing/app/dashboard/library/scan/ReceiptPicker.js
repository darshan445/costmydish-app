'use client';

import { useEffect, useRef, useState } from 'react';
import { FORMATS_TEXT, MAX_PHOTOS, ReceiptFileError, addReceiptFiles } from '@/lib/receipt-files';
import { allowanceText } from '@/lib/receipt';
import { primaryButtonClass, secondaryButtonClass } from '../../ui';

function FileButton({ label, className, disabled, onPick, ...input }) {
  return (
    <label className={`${className} cursor-pointer focus-within:ring-2 focus-within:ring-primary/40 ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      {label}
      <input type="file" className="sr-only" disabled={disabled} onChange={(event) => { onPick([...event.target.files]); event.target.value = ''; }} {...input} />
    </label>
  );
}

/** Says what is going on while the receipt is read, which can take a minute. */
function Reading({ onCancel }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const step = seconds < 4 ? 'Sending your receipt…' : seconds < 25 ? 'Reading the lines…' : 'Still reading. A long receipt can take up to a minute.';
  return (
    <div className="mt-5 rounded-xl bg-surface-alt p-5 text-center" data-testid="scan-progress">
      <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-[3px] border-primary border-t-transparent" aria-hidden />
      <p role="status" className="mt-3 font-bold text-text">{step}</p>
      <p className="mt-1 text-xs text-text-secondary">{seconds} s · Keep this page open.</p>
      <button type="button" onClick={onCancel} className={`${secondaryButtonClass} mt-4`}>Cancel</button>
    </div>
  );
}

/** Picking the photos or the PDF, and reading them. files and onFiles live in the parent, so a failed read keeps them. */
export function ReceiptPicker({ files, onFiles, allowance, reading, error, onScan, onCancel }) {
  const [problem, setProblem] = useState('');
  const [preparing, setPreparing] = useState(false);
  const latest = useRef(files);
  useEffect(() => { latest.current = files; }, [files]);
  // Pictures are freed when the page is left
  useEffect(() => () => latest.current.forEach((file) => file.preview && URL.revokeObjectURL(file.preview)), []);

  async function pick(picked) {
    setProblem('');
    setPreparing(true);
    try {
      onFiles(await addReceiptFiles(files, picked));
    } catch (caught) {
      setProblem(caught instanceof ReceiptFileError ? caught.message : 'That file couldn’t be opened. Try another one.');
    } finally {
      setPreparing(false);
    }
  }
  function remove(file) {
    if (file.preview) URL.revokeObjectURL(file.preview);
    setProblem('');
    onFiles(files.filter((entry) => entry.id !== file.id));
  }

  const isPdf = files[0]?.type === 'application/pdf';
  const canAdd = !isPdf && files.length < MAX_PHOTOS;
  const first = files.length === 0;
  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-6" data-testid="receipt-picker">
      <h2 className="text-lg font-bold text-text">{first ? 'Add your receipt or invoice' : isPdf ? 'Your PDF' : files.length === 1 ? 'Your photo' : `Your ${files.length} photos`}</h2>
      <p className="mt-1 text-sm text-text-secondary">{first ? `Lay it flat in good light. A long receipt can be up to ${MAX_PHOTOS} photos.` : isPdf ? 'Ready to read.' : 'Is every line sharp enough to read? Then we can read it too.'}</p>

      {files.length ? (
        <ul className="ph-no-capture mt-4 flex flex-wrap gap-3">
          {files.map((file, index) => (
            <li key={file.id} className="relative">
              {file.preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- a picture that only exists in this tab
                <img src={file.preview} alt={`Receipt photo ${index + 1}`} className="h-44 w-32 rounded-xl border border-border bg-surface-alt object-cover object-top" />
              ) : <span className="flex h-44 w-32 items-center justify-center rounded-xl border border-border bg-surface-alt text-lg font-extrabold text-text-secondary">PDF</span>}
              {reading ? null : <button type="button" onClick={() => remove(file)} aria-label={isPdf ? 'Remove the PDF' : `Remove photo ${index + 1}`} className="absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-text text-sm font-bold text-white">×</span></button>}
            </li>
          ))}
        </ul>
      ) : null}

      {reading ? <Reading onCancel={onCancel} /> : (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            {files.length ? <button type="button" onClick={onScan} disabled={preparing} className={primaryButtonClass}>{error ? 'Try again' : 'Read this receipt'}</button> : null}
            {canAdd ? (
              <>
                <FileButton label={first ? 'Take a photo' : 'Take another photo'} className={`${first ? primaryButtonClass : secondaryButtonClass} pointer-fine:hidden`} disabled={preparing} onPick={pick} accept="image/*" capture="environment" />
                <FileButton label={first ? 'Upload a photo or PDF' : 'Add another photo'} className={first ? `${secondaryButtonClass} pointer-fine:border-primary pointer-fine:bg-primary pointer-fine:text-white` : secondaryButtonClass} disabled={preparing} onPick={pick} accept={first ? 'image/*,application/pdf' : 'image/*'} multiple />
              </>
            ) : null}
          </div>
          {preparing ? <p role="status" className="mt-3 text-sm text-text-secondary">Preparing your file…</p> : null}
          {problem || error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{problem || error}</p> : null}
        </>
      )}

      <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-text-secondary">
        {allowance ? <strong className="mb-1 block text-text">{allowanceText(allowance)}</strong> : null}
        We don’t keep the picture. It is sent to OpenAI to be read, and you check every line before anything is saved. Cover card details if they show. Works with {FORMATS_TEXT}.
      </p>
    </section>
  );
}
