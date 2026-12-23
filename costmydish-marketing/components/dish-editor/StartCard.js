'use client';

import { useEffect, useState } from 'react';
import { primaryButtonClass, secondaryButtonClass } from '@/app/dashboard/ui';
import { PhotoPicker } from '@/components/PhotoPicker';
import { UPGRADE_PATH, WEB_BILLING_ENABLED } from '@/lib/plans';
import { FORMATS_TEXT, MAX_PHOTOS, ReceiptFileError, addReceiptFiles } from '@/lib/receipt-files';
import { MAX_PASTE_CHARS } from '@/lib/recipe-paste';
import { readLink } from '@/lib/recipe-reader';
import { RECIPE_AI, loadReaderAllowance } from '@/lib/recipe-reader-store';
import { SpeakButton } from './SpeakButton';
import { cardClass, inputClass, linkButtonClass } from './fields';

const EXAMPLE = 'Banana bread\n\nor paste a recipe:\n2 cups flour\n3 bananas';
const BUSY_TEXT = { name: 'Writing down the ingredients…', text: 'Reading your recipe…', photo: 'Reading your photo…', link: 'Reading that page…' };

function Icon({ d }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d.map((path) => <path key={path} d={path} />)}</svg>;
}

function allowanceText({ limit, remaining, period }) {
  if (remaining === 0) return 'Your AI fills are used up. Pasting and typing still work.';
  return `${remaining} of ${limit} AI fills left${period === 'month' ? ' this month' : ''}.`;
}

/**
 * First step of a new dish: one box for a dish name or a whole recipe, or straight to an empty list.
 * onFill(source): { kind?, text } from the box · { kind: 'photo', files } · { kind: 'link', url }. busy: the kind being read, or ''.
 * problem: { message, upgrade } from the last try. onManual(text): the empty list, with what was typed here.
 */
export function StartCard({ text, onText, onFill, onManual, onExample, busy, onCancel, problem, allowance: latest }) {
  // '' | 'photo' | 'link': which other way in is open
  const [way, setWay] = useState('');
  const [link, setLink] = useState('');
  const [fileError, setFileError] = useState('');
  const [loaded, setLoaded] = useState(null);
  const allowance = latest ?? loaded;

  useEffect(() => {
    let current = true;
    loadReaderAllowance().then((value) => { if (current) setLoaded(value); }).catch(() => {});
    return () => { current = false; };
  }, []);

  async function pickFiles(picked) {
    if (!picked.length || busy) return;
    setFileError('');
    try {
      const files = await addReceiptFiles([], picked);
      files.forEach((file) => file.preview && URL.revokeObjectURL(file.preview));
      onFill({ kind: 'photo', files: files.map(({ type, data }) => ({ type, data })) });
    } catch (error) {
      setFileError(error instanceof ReceiptFileError ? error.message.replace('of one receipt', 'of one recipe') : `That file couldn’t be opened. Use ${FORMATS_TEXT}.`);
    }
  }
  function openLink() {
    const url = readLink(link);
    if (url) onFill({ kind: 'link', url });
    else setFileError('That doesn’t look like a web address. Copy it from the top of your browser.');
  }

  const message = fileError || problem?.message;
  return (
    <section aria-labelledby="start-heading" className={`${cardClass} mx-auto max-w-2xl`} data-testid="start-card" aria-busy={Boolean(busy)}>
      <form onSubmit={(event) => { event.preventDefault(); setFileError(''); if (text.trim() && !busy) onFill({ text }); }}>
        <label htmlFor="start-text">
          <span id="start-heading" role="heading" aria-level={2} className="block text-lg font-extrabold text-text">What are you making?</span>
          <span className="mt-0.5 block text-sm leading-relaxed text-text-secondary">Type a dish name, or a whole recipe.</span>
        </label>
        <textarea
          id="start-text"
          rows={4}
          value={text}
          maxLength={MAX_PASTE_CHARS}
          disabled={Boolean(busy)}
          onChange={(event) => { onText(event.target.value); setFileError(''); }}
          placeholder={EXAMPLE}
          className={`${inputClass} mt-3 block resize-y py-2.5 leading-relaxed disabled:opacity-60`}
        />
        <SpeakButton value={text} onChange={(next) => { onText(next.slice(0, MAX_PASTE_CHARS)); setFileError(''); }} disabled={Boolean(busy)} />
        {message ? (
          <p role="alert" className="mt-2 text-sm font-semibold leading-relaxed text-red-700">
            {message}{' '}
            {!fileError && problem?.upgrade && WEB_BILLING_ENABLED ? <a href={UPGRADE_PATH} target="_blank" rel="noopener" className="underline">See the plans</a> : null}
          </p>
        ) : null}
        {busy ? (
          <div className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-primary/5 px-4" role="status">
            <p className="flex items-center gap-2 text-sm font-semibold text-primary-dark">
              <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />{BUSY_TEXT[busy]}
            </p>
            <button type="button" onClick={onCancel} className={linkButtonClass}>Cancel</button>
          </div>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="submit" disabled={!text.trim()} className={primaryButtonClass}>Fill in my recipe</button>
            <button type="button" onClick={() => onManual(text)} className={`${secondaryButtonClass} border-primary! text-primary!`}>Type it myself</button>
          </div>
        )}
      </form>

      {busy ? null : (
        <div className="mt-2 flex flex-wrap items-center gap-x-5">
          {RECIPE_AI ? (
            <>
              <button type="button" onClick={() => setWay(way === 'photo' ? '' : 'photo')} aria-expanded={way === 'photo'} className={`${linkButtonClass} gap-1.5`}><Icon d={['M4 8h3l2-3h6l2 3h3v11H4z', 'M12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6']} />Photo</button>
              <button type="button" onClick={() => setWay(way === 'link' ? '' : 'link')} aria-expanded={way === 'link'} className={`${linkButtonClass} gap-1.5`}><Icon d={['M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1', 'M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1']} />Link</button>
            </>
          ) : null}
          <button type="button" onClick={onExample} className={linkButtonClass}>Try an example</button>
        </div>
      )}
      {way === 'photo' && !busy ? (
        <div className="mt-1">
          <PhotoPicker onPick={pickFiles} path="/dashboard/calculate" />
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">Up to {MAX_PHOTOS} photos of one recipe, or a PDF. We don’t keep them. They are sent to OpenAI to be read.</p>
        </div>
      ) : null}
      {way === 'link' && !busy ? (
        <form noValidate onSubmit={(event) => { event.preventDefault(); openLink(); }} className="mt-1 flex items-end gap-2">
          <label className="block min-w-0 flex-1">
            <span className="mb-1 block text-xs font-semibold text-text-secondary">Link to the recipe</span>
            <input autoFocus type="url" inputMode="url" value={link} onChange={(event) => { setLink(event.target.value); setFileError(''); }} placeholder="https://" className={inputClass} />
          </label>
          <button type="submit" disabled={!link.trim()} className={secondaryButtonClass}>Read it</button>
        </form>
      ) : null}
      {RECIPE_AI && allowance ? <p className="mt-2 text-xs text-text-secondary">{allowanceText(allowance)}</p> : null}
    </section>
  );
}
