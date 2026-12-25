'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CopyButton, Field, PrintButton } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { batchAmounts, batchHtml, batchText } from '@/lib/batch-plan';
import { lightDish } from '@/lib/light-recipe';
import { loadLightRecipe } from '@/lib/light-store';
import { numberError, readNumber } from '@/lib/tool-number';
import { ErrorState, ListSkeleton, PageBody } from '../../ui';

const RULE = { allowZero: false, max: 1000 };
const MULTIPLES = [['0.5', '½×'], ['1', '1×'], ['2', '2×'], ['3', '3×']];

/** The amounts of a recipe without prices, made bigger or smaller. No costs and no packs to buy: those need prices. */
export function RecipeBatchClient() {
  const id = useSearchParams().get('id');
  const [recipe, setRecipe] = useState(null);
  const [error, setError] = useState('');
  const [times, setTimes] = useState('1');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const loaded = id ? await loadLightRecipe(id) : null;
      if (!loaded) setError('not_found');
      else setRecipe(loaded);
    } catch {
      setError('failed');
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the page is open
    refresh();
  }, [refresh]);

  const factor = readNumber(times, RULE);
  const lines = recipe && factor ? batchAmounts(lightDish(recipe), factor).lines : [];
  const servings = Number(recipe?.nutrition?.record?.servings) || null;
  const yields = servings && factor ? `${Number((servings * factor).toFixed(2))} servings` : `${factor}× the recipe`;
  const output = () => ({ symbol: '', items: [], have: new Set(), sections: [{ title: recipe.name, yields, lines }] });
  const event = (name) => track(name === 'tool_printed' ? 'batch_printed' : 'batch_copied', { dish_count: 1, item_count: 0, unpriced: true });
  return (
    <PageBody>
      <div className="mx-auto max-w-2xl">
        <Link href="/dashboard/batch" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back to recipes</Link>
        <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">Scale & shopping list</h1>
        <div className="mt-6">
          {error === 'not_found' ? <ErrorState message="This recipe doesn’t exist or was deleted." />
            : error ? <ErrorState message="Couldn’t load this recipe." onRetry={refresh} />
              : !recipe ? <ListSkeleton rows={3} /> : (
                <section className="rounded-2xl border border-border bg-surface" data-testid="batch-dish">
                  <div className="p-4">
                    <h2 className="font-bold text-text [overflow-wrap:anywhere]">{recipe.name}</h2>
                    <div className="mt-3 flex flex-wrap items-end gap-2">
                      <Field className="w-32" label="Times the recipe" value={times} onChange={setTimes} />
                      {MULTIPLES.map(([value, label]) => <button key={value} type="button" aria-pressed={times === value} onClick={() => setTimes(value)} className={`min-h-11 min-w-14 rounded-full border px-4 text-sm font-bold transition ${times === value ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}>{label}</button>)}
                    </div>
                    {numberError(times, RULE) ? <p className="mt-1 text-xs font-semibold text-red-600">{numberError(times, RULE)}</p> : null}
                    {servings && factor ? <p className="mt-2 text-sm text-text">Makes {yields}.</p> : null}
                  </div>
                  {lines.length ? (
                    <>
                      <ul className="border-t border-border text-sm" aria-label="Amounts for this batch">
                        {lines.map((line) => (
                          <li key={line.id} className="flex justify-between gap-4 border-b border-border/70 px-4 py-2.5">
                            <span className="min-w-0 font-medium text-text [overflow-wrap:anywhere]">{line.name}{line.note ? <span className="mt-0.5 block text-xs font-normal text-text-secondary">{line.note}</span> : null}</span>
                            <span className="shrink-0 font-bold text-text">{line.batch}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="p-4">
                        <p className="text-sm text-text-secondary">This recipe has no prices, so there is no cost or list of packs to buy. <Link href={`/dashboard/labels/edit?id=${recipe.id}`} className="font-semibold text-primary underline">Open the recipe to add prices</Link></p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <PrintButton build={() => batchHtml(output())} title="Batch amounts" event={event}>Print amounts</PrintButton>
                          <CopyButton text={() => batchText(output())} event={event}>Copy</CopyButton>
                        </div>
                      </div>
                    </>
                  ) : null}
                </section>
              )}
        </div>
      </div>
    </PageBody>
  );
}
