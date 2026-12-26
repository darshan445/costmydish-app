'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Field, PrintButton } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { kitchenSheetHtml } from '@/lib/kitchen-sheet';
import { loadMethod, saveMethod } from '@/lib/recipe-method';
import { PhotoError, smallPhoto } from '@/lib/recipe-photo';
import { stepsList } from '@/lib/steps';
import { numberError, readNumber } from '@/lib/tool-number';
import { secondaryButtonClass, yieldText } from '../../ui';

const RULE = { allowZero: false, max: 100000 };

/** How the recipe is made: photo, steps and a sheet for the kitchen without a single price. */
export function KitchenCard({ dish, user }) {
  const { main } = dish.cost;
  // null while loading, { failed } when it couldn't be loaded: the sheet still prints with the ingredients
  const [method, setMethod] = useState(null);
  const [makes, setMakes] = useState(String(Number(main.quantity)));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  useEffect(() => {
    let current = true;
    loadMethod(dish.id).then((loaded) => { if (current) setMethod(loaded); }, () => { if (current) setMethod({ steps: '', photo: null, failed: true }); });
    return () => { current = false; };
  }, [dish.id]);

  const steps = stepsList(method?.steps);
  const amount = readNumber(makes, RULE);
  const edit = `/dashboard/dishes/edit?id=${dish.id}&open=steps`;

  async function keepPhoto(photo, state) {
    setBusy(state);
    setError('');
    try {
      const small = photo ? await smallPhoto(photo) : null;
      await saveMethod(user.id, dish.id, { photo: small });
      setMethod((before) => ({ ...before, photo: small }));
      track(photo ? 'recipe_photo_added' : 'recipe_photo_removed');
    } catch (failure) {
      setError(failure instanceof PhotoError ? failure.message : `Couldn’t ${photo ? 'save' : 'remove'} the photo. Check your connection and try again.`);
    } finally {
      setBusy('');
    }
  }

  const link = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary underline disabled:opacity-60';
  return (
    <section id="kitchen" className="mt-6 scroll-mt-20 rounded-2xl border border-border bg-surface p-4 sm:p-5" data-testid="kitchen">
      <h2 className="font-bold text-text">Steps, photo and kitchen sheet</h2>
      {method === null ? <p className="mt-1 text-sm text-text-secondary">Loading…</p> : (
        <div className="mt-3 flex flex-col gap-4 sm:flex-row">
          {method.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL of her own photo, nothing to optimize
            <img src={method.photo} alt={dish.name} className="ph-no-capture h-44 w-full shrink-0 rounded-xl object-cover sm:w-44" />
          ) : null}
          <div className="min-w-0 flex-1">
            {method.failed ? <p role="alert" className="text-sm text-amber-800">Couldn’t load the steps and photo. Reload the page to try again.</p>
              : steps.length ? <ol className="ph-no-capture list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-text" data-testid="steps-list">{steps.map((step, index) => <li key={index} className="[overflow-wrap:anywhere]">{step}</li>)}</ol>
                : <p className="text-sm text-text-secondary">Write down how you make it, so you or a helper can make it the same way every time.</p>}
            {method.failed ? null : (
              <div className="mt-1 flex flex-wrap gap-x-5">
                <Link href={edit} className={link}>{steps.length ? 'Change the steps' : '+ Add steps'}</Link>
                <button type="button" onClick={() => input.current?.click()} disabled={Boolean(busy)} className={link}>{busy === 'saving' ? 'Saving the photo…' : method.photo ? 'Change the photo' : '+ Add a photo'}</button>
                {method.photo ? <button type="button" onClick={() => keepPhoto(null, 'removing')} disabled={Boolean(busy)} className={link}>{busy === 'removing' ? 'Removing…' : 'Remove the photo'}</button> : null}
                <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Photo of the recipe" onChange={(event) => { const [file] = event.target.files; event.target.value = ''; if (file) keepPhoto(file, 'saving'); }} />
              </div>
            )}
            {error ? <p role="alert" className="mt-1 text-sm font-semibold text-red-600">{error}</p> : null}
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
        <Field className="w-40" label="Amounts for" suffix={yieldText(amount ?? 2, main.unitName, main.unitLabel).replace(/^\S+ /, '')} value={makes} onChange={setMakes} error={numberError(makes, RULE)} />
        <PrintButton
          title={`${dish.name}: kitchen sheet`} disabled={!amount || method === null || !dish.cost.lines.length}
          build={() => kitchenSheetHtml({ dish, makes: amount, yields: yieldText(amount, main.unitName, main.unitLabel), steps, photo: method?.photo })}
          event={(name) => track('kitchen_sheet_printed', { method: name === 'tool_pdf_saved' ? 'pdf' : 'print', step_count: steps.length, has_photo: Boolean(method?.photo), scaled: amount !== Number(main.quantity) })}
        >
          Print kitchen sheet
        </PrintButton>
        <p className="w-full text-xs text-text-secondary">Amounts, steps, photo and packing. No costs and no prices.</p>
      </div>
    </section>
  );
}
