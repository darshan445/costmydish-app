'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { CheckField } from '@/components/ToolKit';
import { Dialog, primaryButtonClass, secondaryButtonClass } from '@/app/dashboard/ui';
import { track } from '@/lib/analytics';
import { sureLibraryMatch, usedText } from '@/lib/dish-rows';
import { MAX_PASTE, bestReading, needsAi, onlyAName, readAiRecipes, readLine, readPasted } from '@/lib/paste-recipe';
import { UNREAD_REASONS } from '@/lib/recipe-text';
import { stepsIn } from '@/lib/steps';
import { askAiForRecipe } from '@/lib/read-recipe';
import { keepWritten } from '@/lib/written-recipe';

const EXAMPLE = 'Brown sugar cookies, makes 24\n3 cups bread flour\n1 cup butter\n\nor just tell us:\nI mix two cups of flour with a stick of butter and 3 eggs…';
const NOT_A_RECIPE = 'This doesn’t look like a recipe. Tell us what goes in, like “2 cups flour, a stick of butter and 3 eggs”.';
const NOT_READ = 'We couldn’t read this one right now. Put each ingredient on its own line, like “2 cups flour”, and try again.';
const NEEDS_ACCOUNT = 'Text like this is read by our AI reader, which comes with a free account. Or put each ingredient on its own line, like “2 cups flour”, and we read it right here.';
const SCAN = '/dashboard/library/scan';
const noAmount = (line) => line.reason === UNREAD_REASONS.no_amount;

function ReadLineItem({ line, inLibrary, prices, onSkip }) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-border/70 py-2.5 last:border-0" data-testid="paste-line">
      <div className="min-w-0">
        <p className="text-sm text-text"><strong>{line.unit === 'each' ? usedText(line.quantity, line.unit).replace(/ each$/, '') : usedText(line.quantity, line.unit)}</strong> {line.name}</p>
        <p className="mt-0.5 text-xs text-text-secondary [overflow-wrap:anywhere]">“{line.words}”{line.note ? ` · ${line.note}` : ''}</p>
        {prices ? <p className={`mt-0.5 text-xs ${inLibrary ? 'font-semibold text-primary' : 'text-text-secondary'}`}>{inLibrary ? '✓ Your saved price' : 'New: you add its price next'}</p> : null}
      </div>
      <button type="button" onClick={onSkip} aria-label={`Leave out ${line.name}`} className="flex h-11 w-9 shrink-0 items-center justify-center text-lg text-text-secondary hover:text-red-600">×</button>
    </li>
  );
}

/** An ingredient she named without an amount. What she types here is read with it when the recipe is added. */
function AmountItem({ line, onType, onSkip }) {
  const typed = line.typed ?? '';
  const read = typed.trim() ? readLine(`${typed} ${line.name}`) : null;
  return (
    <li className="flex items-center gap-2 border-b border-border/70 py-2 last:border-0" data-testid="paste-amount">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-text [overflow-wrap:anywhere]">{line.name}</p>
        {read?.reason ? <p className="text-xs font-semibold text-amber-800">Like “2 cups” or “½ tsp”</p> : null}
      </div>
      <input
        value={typed} onChange={(event) => onType(event.target.value)} aria-label={`How much ${line.name}?`} placeholder="How much?" maxLength={40}
        className="ph-no-capture min-h-11 w-28 rounded-lg border border-border bg-surface px-3 text-base text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
      />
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

/** The text holds more than one dish: which one goes into this recipe? */
function ChooseRecipe({ recipes, onChoose, onClose, onBack }) {
  return (
    <Dialog title="Which recipe?" onClose={onClose} footer={<button type="button" onClick={onBack} className={secondaryButtonClass}>Back to the text</button>}>
      <p className="text-sm text-text-secondary">We found {recipes.length} recipes in your text. Each one is saved on its own, so pick the one to add now.</p>
      <ul className="mt-3 space-y-2">
        {recipes.map((recipe, index) => (
          <li key={index}>
            <button type="button" onClick={() => onChoose(recipe)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2 text-left transition hover:border-primary">
              <span className="min-w-0"><span className="block font-bold text-text [overflow-wrap:anywhere]">{recipe.name || `Recipe ${index + 1}`}</span><span className="block truncate text-xs text-text-secondary">{recipe.lines.map((line) => line.name).join(', ')}</span></span>
              <span aria-hidden="true" className="text-lg text-text-secondary">›</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChoose({ ...recipes[0], name: '', yieldQty: '', yieldUnit: null, lines: recipes.flatMap((recipe) => recipe.lines) })} className="mt-3 min-h-11 text-sm font-semibold text-primary underline">They belong together: add them all</button>
    </Dialog>
  );
}

/**
 * Write or paste a recipe, any way she likes, check what was read, add it to the dish. onAdd gets { name, yieldQty, yieldUnit, lines }; lines
 * without an amount come along, so nothing from the recipe gets lost. steps comes with it when withSteps is set and she keeps them. onSuggest(name): the text was only the name of a dish.
 * The AI is only asked when the normal reading can't read all of it. startText: what is in the box already · prices: false for a tool without prices.
 * visitor: on the public calculators, { signedIn, keep(name) }. What needs an account gets a link there, and nothing she wrote is lost.
 */
export function PasteRecipeDialog({ library, onAdd, onSuggest, onClose, startText = '', visitor = null, prices = true, withSteps = false }) {
  const [text, setText] = useState(startText);
  const guest = Boolean(visitor && !visitor.signedIn);
  const toAccount = (path) => (guest ? `/signup?next=${encodeURIComponent(path)}&from=calculator` : path);
  const [recipe, setRecipe] = useState(null);
  const [choices, setChoices] = useState(null);
  // { error }, { dish } or { receipt } when there was nothing to read
  const [notice, setNotice] = useState(null);
  const [reading, setReading] = useState(false);
  const steps = useMemo(() => (withSteps ? stepsIn(text) : []), [withSteps, text]);
  const [keepSteps, setKeepSteps] = useState(true);
  const closed = useRef(false);
  const close = () => { closed.current = true; onClose(); };
  const check = (found, ai = false) => { setChoices(null); setRecipe({ ...found, ai, lines: found.lines.map((line, index) => ({ ...line, id: index })) }); };

  async function read() {
    setNotice(null);
    const written = text.trim();
    const normal = readPasted(written);
    const dish = onlyAName(normal, written);
    const report = (kind, ai, lines = []) => track('recipe_pasted', { kind, ai, read_count: lines.filter((line) => !line.reason).length, unread_count: lines.filter((line) => line.reason).length });
    if (dish) {
      report('dish_name', 'no');
      setNotice({ dish });
      return;
    }
    if (!needsAi(normal, written) || written.length < 10) {
      report('recipe', 'no', normal.lines);
      if (normal.lines.length) check(normal);
      else setNotice({ error: NOT_A_RECIPE });
      return;
    }
    setReading(true);
    const { answer, error } = await askAiForRecipe(written.slice(0, MAX_PASTE), { guest });
    if (closed.current) return;
    setReading(false);
    const found = answer ? readAiRecipes(answer, written) : null;
    if (found?.recipes.length > 1) {
      report('recipes', 'used', found.recipes.flatMap((item) => item.lines));
      setChoices(found.recipes);
      return;
    }
    const best = bestReading(normal, found?.recipes[0]);
    // Without the AI's help a line or two is still worth checking, unless the text is something else
    if (best.lines.some((line) => !line.reason) || found?.recipes.length || (!answer && best.lines.length > 1)) {
      report('recipe', found?.recipes.length ? 'used' : 'failed', best.lines);
      check(best, Boolean(found?.recipes.length));
      return;
    }
    report(found?.kind ?? 'unknown', answer ? 'used' : 'failed');
    if (found?.kind === 'dish_name') setNotice({ dish: found.dish });
    else if (found?.kind === 'receipt') setNotice({ receipt: true });
    else if (guest && !answer) setNotice({ account: error && error !== 'failed' ? error : NEEDS_ACCOUNT });
    else setNotice({ error: answer ? NOT_A_RECIPE : error && error !== 'failed' ? error : NOT_READ });
  }

  const change = (id, next) => setRecipe((current) => ({ ...current, lines: current.lines.flatMap((line) => (line.id !== id ? [line] : next ? [{ ...next, id }] : [])) }));
  /** With the amounts she typed here. One that can't be read goes along without an amount. */
  function add() {
    onAdd({ ...recipe, steps: keepSteps ? steps : [], lines: recipe.lines.map((line) => {
      const typed = noAmount(line) && line.typed?.trim() ? readLine(`${line.typed} ${line.name}`) : null;
      return typed && !typed.reason ? { ...typed, name: line.name, words: line.words } : line;
    }) });
  }

  if (choices) return <ChooseRecipe recipes={choices} onChoose={(chosen) => check(chosen, true)} onClose={close} onBack={() => setChoices(null)} />;

  if (!recipe) {
    return (
      <Dialog
        title="Write or paste your recipe"
        onClose={close}
        footer={(
          <>
            <button type="button" onClick={close} className={secondaryButtonClass}>Cancel</button>
            <button type="button" onClick={read} disabled={reading || !text.trim()} className={primaryButtonClass}>{reading ? 'Reading…' : 'Read my recipe'}</button>
          </>
        )}
      >
        <label className="block">
          <span className="text-sm leading-relaxed text-text-secondary">Any way you like: a list, a paragraph or quick notes. We find the ingredients and amounts, and you check them.{visitor ? ' We don’t keep your text.' : ''}</span>
          <textarea
            value={text}
            onChange={(event) => { setText(event.target.value); setNotice(null); }}
            disabled={reading}
            rows={9}
            placeholder={EXAMPLE}
            aria-label="Your recipe"
            autoFocus
            className="ph-no-capture mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base leading-relaxed text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
          />
        </label>
        {text.length > MAX_PASTE ? <p className="mt-2 text-xs font-semibold text-amber-700">That is a long text. We only read the start, so paste just the recipe.</p> : null}
        {reading ? <p role="status" className="mt-2 text-sm text-text-secondary">Working out your recipe. Give us a few seconds.</p> : null}
        {notice?.error ? <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{notice.error}</p> : null}
        {notice?.account ? (
          <div role="alert" className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3" data-testid="needs-account">
            <p className="text-sm text-text">{notice.account}</p>
            <Link href={toAccount('/dashboard/calculate')} onClick={() => { keepWritten(text); track('recipe_paste_to_account', { reason: 'ai' }); }} className={`${primaryButtonClass} mt-2 inline-block`}>Read it with a free account</Link>
          </div>
        ) : null}
        {notice?.receipt ? (
          <p role="alert" className="mt-2 text-sm font-semibold text-amber-800">
            This looks like a receipt, not a recipe. <Link href={toAccount(SCAN)} className="underline">{guest ? 'Scan it with a free account' : 'Scan it with your ingredients'}</Link> and your prices {guest ? 'fill in' : 'update'}.
          </p>
        ) : null}
        {notice?.dish ? (
          <div role="alert" className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3" data-testid="only-a-name">
            <p className="text-sm text-text"><strong>{notice.dish}</strong> is the name of a dish. Add what goes in, or let us suggest the ingredients{guest ? ' with a free account' : ''}.</p>
            {visitor
              ? <Link href={toAccount('/dashboard/calculate')} onClick={() => { visitor.keep(notice.dish); track('recipe_paste_to_account', { reason: 'suggest' }); }} className={`${primaryButtonClass} mt-2 inline-block`}>✨ Suggest ingredients</Link>
              : <button type="button" onClick={() => onSuggest(notice.dish)} className={`${primaryButtonClass} mt-2`}>✨ Suggest ingredients</button>}
          </div>
        ) : null}
      </Dialog>
    );
  }

  const amounts = recipe.lines.filter(noAmount);
  const open = recipe.lines.filter((line) => line.reason && !noAmount(line));
  const done = recipe.lines.filter((line) => !line.reason);
  const count = recipe.lines.length;
  return (
    <Dialog
      title="Check your recipe"
      onClose={close}
      footer={(
        <>
          <button type="button" onClick={() => setRecipe(null)} className={secondaryButtonClass}>Back to the text</button>
          <button type="button" onClick={add} disabled={count === 0} className={primaryButtonClass}>{count === 1 ? 'Add 1 ingredient' : `Add ${count} ingredients`}</button>
        </>
      )}
    >
      <p className="text-sm text-text">
        {recipe.name ? <strong>{recipe.name}</strong> : 'No recipe name found'}{recipe.yieldQty ? ` · makes ${recipe.yieldQty}` : ' · you fill in how many it makes'}
      </p>
      {recipe.ai ? <p className="mt-1 text-xs text-text-secondary">AI split your text. Every amount is copied from what you wrote, so check them once.</p> : null}
      {recipe.tooLong ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">This text is very long. Check that nothing is missing at the end.</p> : null}
      {open.length ? (
        <section className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 pb-1 pt-3">
          <h3 className="text-sm font-bold text-amber-900">{open.length === 1 ? 'We couldn’t read 1 line' : `We couldn’t read ${open.length} lines`}</h3>
          <p className="mt-0.5 text-xs text-amber-900/90">Write it again here, or add it as it is and fill in the amount on the next screen.</p>
          <ul className="mt-1">{open.map((line) => <OpenLineItem key={line.id} line={line} onSkip={() => change(line.id, null)} onFix={(words) => change(line.id, { ...readLine(words) })} />)}</ul>
        </section>
      ) : null}
      {amounts.length ? (
        <section className="mt-3 rounded-xl border border-border bg-surface-alt px-3 pb-1 pt-3" data-testid="paste-amounts">
          <h3 className="text-sm font-bold text-text">{amounts.length === 1 ? 'One has no amount in your text' : `${amounts.length} have no amount in your text`}</h3>
          <p className="mt-0.5 text-xs text-text-secondary">Add it here or on the next screen. We never guess an amount.</p>
          <ul className="mt-1">{amounts.map((line) => <AmountItem key={line.id} line={line} onType={(typed) => change(line.id, { ...line, typed })} onSkip={() => change(line.id, null)} />)}</ul>
        </section>
      ) : null}
      <ul className="mt-2">{done.map((line) => <ReadLineItem key={line.id} line={line} prices={prices} inLibrary={Boolean(sureLibraryMatch(line.name, library))} onSkip={() => change(line.id, null)} />)}</ul>
      {steps.length ? <CheckField label={`Keep the ${steps.length === 1 ? 'step' : `${steps.length} steps`} too`} checked={keepSteps} onChange={setKeepSteps} hint={steps[0].length > 90 ? `${steps[0].slice(0, 87)}…` : steps[0]} /> : recipe.leftOut ? <p className="mt-1 text-xs text-text-secondary">We left out {recipe.leftOut === 1 ? '1 other line' : `${recipe.leftOut} other lines`}, like steps and headings.</p> : null}
    </Dialog>
  );
}
