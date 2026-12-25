'use client';

import { useRef, useState } from 'react';
import { Dialog, primaryButtonClass, secondaryButtonClass } from '@/app/dashboard/ui';
import { track } from '@/lib/analytics';
import { sureLibraryMatch, usedText } from '@/lib/dish-rows';
import { MAX_PASTE, needsAi, readAiAnswer, readLine, readPasted } from '@/lib/paste-recipe';
import { askAiForRecipe } from '@/lib/read-recipe';

const EXAMPLE = 'Brown sugar cookies, makes 24\n\n3 cups bread flour\n1 cup butter\n1 ½ cups brown sugar\n2 eggs\n2 tsp vanilla';
const NOTHING = 'We couldn’t find ingredients with amounts in this text. Put each one on its own line, like “2 cups flour”, and try again.';

function ReadLineItem({ line, inLibrary, onSkip }) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-border/70 py-2.5 last:border-0" data-testid="paste-line">
      <div className="min-w-0">
        <p className="text-sm text-text"><strong>{line.unit === 'each' ? usedText(line.quantity, line.unit).replace(/ each$/, '') : usedText(line.quantity, line.unit)}</strong> {line.name}</p>
        <p className="mt-0.5 text-xs text-text-secondary [overflow-wrap:anywhere]">“{line.words}”{line.note ? ` · ${line.note}` : ''}</p>
        <p className={`mt-0.5 text-xs ${inLibrary ? 'font-semibold text-primary' : 'text-text-secondary'}`}>{inLibrary ? '✓ Price from your Library' : 'New: you add its price next'}</p>
      </div>
      <button type="button" onClick={onSkip} aria-label={`Leave out ${line.name}`} className="flex h-11 w-9 shrink-0 items-center justify-center text-lg text-text-secondary hover:text-red-600">×</button>
    </li>
  );
}

/** A line that couldn't be read keeps its own words, and can be put right here or left for the dish form. */
function OpenLineItem({ line, onFix, onSkip }) {
  const [text, setText] = useState(line.words);
  return (
    <li className="border-b border-amber-200/70 py-2.5 last:border-0" data-testid="paste-open">
      <p className="text-xs text-amber-900 [overflow-wrap:anywhere]">“{line.words}”</p>
      <p className="mt-0.5 text-xs font-semibold text-amber-900">{line.reason}</p>
      <div className="mt-1.5 flex gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onFix(text); } }}
          aria-label={`Write this line again: ${line.words}`}
          maxLength={200}
          className="ph-no-capture min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-base text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
        />
        <button type="button" onClick={() => onFix(text)} disabled={text.trim() === line.words.trim()} className="min-h-11 shrink-0 rounded-lg border border-border bg-surface px-3 text-sm font-bold text-text disabled:opacity-50">Read</button>
        <button type="button" onClick={onSkip} className="min-h-11 shrink-0 px-1 text-sm font-semibold text-text-secondary underline" aria-label={`Skip ${line.words}`}>Skip</button>
      </div>
    </li>
  );
}

/**
 * Paste a recipe in, check what was read, add it to the dish. onAdd gets { name, yieldQty, yieldUnit, lines }; lines without an amount
 * come along, so nothing from the recipe gets lost. The AI is only asked when the normal reading finds nothing useful.
 */
export function PasteRecipeDialog({ library, onAdd, onClose }) {
  const [text, setText] = useState('');
  const [recipe, setRecipe] = useState(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const closed = useRef(false);
  const close = () => { closed.current = true; onClose(); };

  async function read() {
    setError('');
    const normal = readPasted(text);
    let result = normal;
    let ai = 'no';
    if (needsAi(normal) && text.trim().length >= 10) {
      setReading(true);
      const { answer, error: failed } = await askAiForRecipe(text.trim().slice(0, MAX_PASTE));
      if (closed.current) return;
      setReading(false);
      const better = answer ? readAiAnswer(answer, text) : null;
      ai = better?.lines.length ? 'used' : 'failed';
      if (better?.lines.length) result = { ...better, name: better.name || normal.name, yieldQty: better.yieldQty || normal.yieldQty, yieldUnit: better.yieldUnit ?? normal.yieldUnit };
      else if (failed && failed !== 'failed') setError(failed);
    }
    const open = result.lines.filter((line) => line.reason).length;
    track('recipe_pasted', { read_count: result.lines.length - open, unread_count: open, ai });
    if (result.lines.length === 0) {
      setError((current) => current || NOTHING);
      return;
    }
    setRecipe({ ...result, lines: result.lines.map((line, index) => ({ ...line, id: index })) });
  }

  const change = (id, next) => setRecipe((current) => ({ ...current, lines: current.lines.flatMap((line) => (line.id !== id ? [line] : next ? [{ ...next, id }] : [])) }));

  if (!recipe) {
    return (
      <Dialog
        title="Paste your recipe"
        onClose={close}
        footer={(
          <>
            <button type="button" onClick={close} className={secondaryButtonClass}>Cancel</button>
            <button type="button" onClick={read} disabled={reading || !text.trim()} className={primaryButtonClass}>{reading ? 'Reading…' : 'Read my recipe'}</button>
          </>
        )}
      >
        <label className="block">
          <span className="text-sm leading-relaxed text-text-secondary">From a website, your notes or a document. We take the ingredients and amounts, and leave the steps out.</span>
          <textarea
            value={text}
            onChange={(event) => { setText(event.target.value); setError(''); }}
            disabled={reading}
            rows={9}
            placeholder={EXAMPLE}
            aria-label="Your recipe"
            autoFocus
            className="ph-no-capture mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base leading-relaxed text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
          />
        </label>
        {text.length > MAX_PASTE ? <p className="mt-2 text-xs font-semibold text-amber-700">That is a long text. We only read the start, so paste just the recipe.</p> : null}
        {reading ? <p role="status" className="mt-2 text-sm text-text-secondary">This one is harder to read. Give us a few seconds.</p> : null}
        {error ? <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p> : null}
      </Dialog>
    );
  }

  const open = recipe.lines.filter((line) => line.reason);
  const done = recipe.lines.filter((line) => !line.reason);
  const count = recipe.lines.length;
  return (
    <Dialog
      title="Check your recipe"
      onClose={close}
      footer={(
        <>
          <button type="button" onClick={() => setRecipe(null)} className={secondaryButtonClass}>Back to the text</button>
          <button type="button" onClick={() => onAdd(recipe)} disabled={count === 0} className={primaryButtonClass}>{count === 1 ? 'Add 1 ingredient' : `Add ${count} ingredients`}</button>
        </>
      )}
    >
      <p className="text-sm text-text">
        {recipe.name ? <strong>{recipe.name}</strong> : 'No dish name found'}{recipe.yieldQty ? ` · makes ${recipe.yieldQty}` : ' · you fill in how many it makes'}
      </p>
      {recipe.tooLong ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">This text is very long. Check that nothing is missing at the end.</p> : null}
      {open.length ? (
        <section className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 pb-1 pt-3">
          <h3 className="text-sm font-bold text-amber-900">{open.length === 1 ? 'We couldn’t read 1 line' : `We couldn’t read ${open.length} lines`}</h3>
          <p className="mt-0.5 text-xs text-amber-900/90">Write it again here, or add it as it is and fill in the amount on the next screen.</p>
          <ul className="mt-1">{open.map((line) => <OpenLineItem key={line.id} line={line} onSkip={() => change(line.id, null)} onFix={(words) => change(line.id, { ...readLine(words) })} />)}</ul>
        </section>
      ) : null}
      <ul className="mt-2">{done.map((line) => <ReadLineItem key={line.id} line={line} inLibrary={Boolean(sureLibraryMatch(line.name, library))} onSkip={() => change(line.id, null)} />)}</ul>
      {recipe.leftOut ? <p className="mt-1 text-xs text-text-secondary">We left out {recipe.leftOut === 1 ? '1 other line' : `${recipe.leftOut} other lines`}, like steps and headings.</p> : null}
    </Dialog>
  );
}
