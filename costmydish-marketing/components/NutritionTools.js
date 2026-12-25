'use client';

// The two public nutrition tools: the recipe nutrition calculator and the nutrition label maker.

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { NutritionLabelForm } from '@/components/NutritionLabelForm';
import { CalculatorLayout, finishedGrams, IngredientCheck, NutritionResult, PortionFields, useNutrition } from '@/components/NutritionParts';
import { WriteRecipeButton } from '@/components/WriteRecipeButton';
import { addButton, Choice, Field, nextId, primaryButton, quietButton, RemoveButton, SelectField, ToolShell, useToolTracking } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { saveDishDraft } from '@/lib/dish-draft';
import { dishRow, usedQuantity } from '@/lib/dish-rows';
import { UNIT_OPTIONS } from '@/lib/food-cost';
import { nameKey } from '@/lib/library-match';
import { portions } from '@/lib/nutrition';
import { LABEL_START } from '@/lib/nutrition-form';
import { linesFromRows, readAmount } from '@/lib/nutrition-recipe';
import { dropWork, keepWork, LABEL_KEY, readWork, SAVE_KEY } from '@/lib/pending-nutrition';
import { takeRecipe } from '@/lib/recipe-handoff';
import { readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

/** A typed recipe with everything worked out from it. start: { name, rows, servings } · foods: known foods and matches for the start rows. */
function useRecipe(start, knownFoods) {
  const [work, setWork] = useState({ finished: '', finishedUnit: 'g', choices: {}, ...start });
  const [example] = useState(() => new Set(start.rows.map((row) => row.id)));
  const { lines, waiting } = useMemo(() => linesFromRows(work.rows), [work.rows]);
  const nutrition = useNutrition(lines, work.choices, knownFoods);
  const finished = finishedGrams(work.finished, work.finishedUnit);
  const parts = portions(nutrition.totals, { servings: readNumber(work.servings, { allowZero: false, max: 100000 }), finished });
  const set = (patch) => setWork((before) => ({ ...before, ...patch }));
  const setChoice = (key, choice) => setWork((before) => ({ ...before, choices: { ...before.choices, [key]: choice } }));
  return { work, set, setChoice, example, ...nutrition, waiting, parts, finished };
}

const MAX_ROWS = 100;
const emptyRow = (unit = 'g') => ({ id: nextId('food'), name: '', amount: '', unit });

/**
 * Name, ingredients, amounts and units, typed or read from her own text. No prices.
 * state: { work: { name, rows, servings }, set(patch), unit (new rows start in it), example (ids of rows that make room for a recipe of hers) }.
 */
export function RecipeInput({ state }) {
  const { work, set, unit = 'g', example } = state;
  const { rows } = work;
  function addWritten(recipe) {
    const kept = rows.filter((row) => (row.name.trim() || row.amount.trim()) && !example?.has(row.id));
    const added = recipe.lines.map((line) => ({ id: nextId('food'), name: line.name, amount: line.reason ? '' : usedQuantity(line.quantity, line.unit), unit: line.reason ? unit : line.unit }));
    const fresh = kept.length === 0;
    set({
      rows: [...kept, ...added].slice(0, MAX_ROWS),
      ...(recipe.name && (fresh || !work.name.trim()) ? { name: recipe.name.slice(0, 80) } : fresh ? { name: '' } : {}),
      ...('servings' in work && (recipe.yieldQty || fresh) ? { servings: recipe.yieldQty } : {}),
    });
  }
  const update = (id, patch) => set({ rows: rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) });
  return (
    <div className="space-y-4">
      <Field label="Recipe name" type="text" value={work.name} onChange={(name) => set({ name })} maxLength={80} />
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-text">Ingredients</legend>
        <WriteRecipeButton onRecipe={addWritten} className="mb-3" />
        <ul className="space-y-3">
          {rows.map((row, index) => {
            const name = row.name.trim() || `ingredient ${index + 1}`;
            const wrong = row.amount.trim() ? !readAmount(row.amount) : false;
            return (
              <li key={row.id} className="rounded-xl border border-border bg-surface p-3" data-testid="recipe-row">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
                  <Field className="col-span-3" label="Ingredient" type="text" value={row.name} onChange={(value) => update(row.id, { name: value })} placeholder="e.g. Butter" maxLength={120} />
                  <Field label="Amount used" type="text" value={row.amount} onChange={(amount) => update(row.id, { amount })} placeholder="e.g. 200" maxLength={20} />
                  <SelectField label="Unit" value={row.unit} onChange={(unit) => update(row.id, { unit })} options={UNIT_OPTIONS} />
                  <RemoveButton label={`Remove ${name}`} onClick={() => set({ rows: rows.length > 1 ? rows.filter((item) => item.id !== row.id) : [emptyRow(unit)] })} />
                </div>
                {wrong ? <p className="mt-1 text-xs font-semibold text-red-600">Type a number, like 200, 1.5 or 1/2.</p>
                  : row.name.trim() && !row.amount.trim() ? <p className="mt-1 text-xs font-semibold text-amber-800">Add how much you use, so it counts.</p> : null}
              </li>
            );
          })}
        </ul>
        {rows.length < MAX_ROWS ? <button type="button" className={`mt-3 ${addButton}`} onClick={() => set({ rows: [...rows, emptyRow(unit)] })}>+ Add ingredient</button> : null}
      </fieldset>
    </div>
  );
}

/** Takes the recipe into an account as a new dish: prices are added there. The food choices follow to the dish's nutrition page. */
function SaveRecipe({ state, label }) {
  const pathname = usePathname();
  const currencyCode = useCurrencyCode();
  const signedIn = useSignedIn();
  const { work, lines } = state;
  if (!lines.length) return null;
  const next = '/dashboard/calculate';
  function keep(via) {
    const dish = { name: work.name.trim() || 'My recipe', yieldQty: work.servings, yieldUnit: 'serving', targetPercent: '', sellingPrice: '', ingredients: lines.map(dishRow) };
    saveDishDraft(dish, currencyCode, pathname);
    keepWork(SAVE_KEY, { ...work, rows: [], names: [...new Set(lines.map((line) => nameKey(line.name)))], label });
    track('save_dish_cta_clicked', { page: pathname, ingredient_count: lines.length, costed_count: 0, via });
  }
  return (
    <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4" data-cta-location="nutrition-save">
      <p className="text-sm font-bold text-primary-dark">Keep this recipe</p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        Save it to your account and your food choices are kept too. Add what you pay for each ingredient and you also see what a serving costs.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href={signedIn ? next : `/signup?next=${encodeURIComponent(next)}&from=calculator`} onClick={() => keep(signedIn ? 'account' : 'signup')} className={`inline-flex items-center ${primaryButton}`}>{signedIn ? 'Save this recipe' : 'Save this free'}</Link>
        {signedIn ? null : <Link href={`/login?next=${encodeURIComponent(next)}`} onClick={() => keep('login')} className="inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline hover:text-primary">I have an account</Link>}
      </div>
    </div>
  );
}

export function RecipeNutritionCalculator({ start, foods }) {
  const { markUsed, event } = useToolTracking('recipe-nutrition-calculator', 'Recipe nutrition calculator');
  const router = useRouter();
  const state = useRecipe(start, foods);
  const { work, set, waiting, counted, open, off, parts, finished } = state;

  useEffect(() => {
    // The scaled recipe from the recipe converter, handed over in this tab
    const handed = takeRecipe();
    if (handed) set({ ...handed, finished: '', choices: {} });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return (
    <ToolShell title="Work out your recipe" onUse={markUsed}>
      <CalculatorLayout
        input={<>
          <RecipeInput state={state} />
          <PortionFields servings={work.servings} onServings={(servings) => set({ servings })} finished={work.finished} onFinished={(value) => set({ finished: value })} unit={work.finishedUnit} onUnit={(finishedUnit) => set({ finishedUnit })} />
        </>}
        check={<IngredientCheck state={state} onChoice={state.setChoice} />}
        result={<>
          <NutritionResult parts={parts} open={open} waiting={waiting} off={off} finished={finished} counted={counted.length} />
          {counted.length ? (
            <button type="button" className={`mt-4 w-full ${quietButton}`} onClick={() => { keepWork(LABEL_KEY, work); event('nutrition_label_opened'); router.push('/nutrition-label-maker'); }}>Make a Nutrition Facts label</button>
          ) : null}
          <SaveRecipe state={state} label={{}} />
        </>}
      />
    </ToolShell>
  );
}

export function NutritionLabelMaker({ start, foods }) {
  const { markUsed, event } = useToolTracking('nutrition-label-maker', 'Nutrition label maker');
  const [mode, setMode] = useState('recipe');
  const [brought, setBrought] = useState(false);
  const [label, setLabel] = useState({ ...LABEL_START, ...start.label });
  const [typed, setTyped] = useState(LABEL_START);
  const [typedName, setTypedName] = useState('');
  const state = useRecipe(start, foods);
  const { work, set, waiting, open, off, totals, parts, finished } = state;

  useEffect(() => {
    // The recipe from the nutrition calculator, handed over in this tab
    const handed = readWork(LABEL_KEY);
    if (!handed?.rows.length) return;
    dropWork(LABEL_KEY);
    set({ name: handed.name, rows: handed.rows, servings: handed.servings, finished: handed.finished, finishedUnit: handed.finishedUnit, choices: handed.choices });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage can only be read after the first render
    setLabel(LABEL_START);
    setBrought(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  // A changed recipe needs a new look at the label
  const unchecked = (before) => ({ ...before, confirmed: false, addedConfirmed: false });
  const changeRecipe = (patch) => { set(patch); setLabel(unchecked); };
  const manual = mode === 'manual';
  return (
    <ToolShell title="Make your nutrition label" onUse={markUsed}>
      <div className="mb-5"><Choice legend="Start from" name="nutrition-start" value={mode} onChange={setMode} options={[['recipe', 'A recipe'], ['manual', 'Numbers I have']]} /></div>
      {manual ? (
        <div className="space-y-5">
          <Field className="max-w-md" label="Product name (not printed)" type="text" value={typedName} onChange={setTypedName} maxLength={80} />
          <NutritionLabelForm manual values={typed} onChange={setTyped} name={typedName.trim()} event={event} blank />
        </div>
      ) : (
        <div className="space-y-6">
          {brought ? <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-sm text-primary-dark">We brought over your recipe from the calculator.</p> : null}
          <div className="grid gap-6 @3xl/calc:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <RecipeInput state={{ ...state, set: changeRecipe }} />
              <PortionFields servings={work.servings} onServings={(servings) => changeRecipe({ servings })} servingsHint="One serving is the serving on the label." finished={work.finished} onFinished={(finished) => changeRecipe({ finished })} unit={work.finishedUnit} onUnit={(finishedUnit) => changeRecipe({ finishedUnit })} />
            </div>
            <div className="min-w-0"><IngredientCheck state={state} onChoice={(key, choice) => { state.setChoice(key, choice); setLabel(unchecked); }} /></div>
          </div>
          <div className="border-t border-border pt-6">
            <NutritionLabelForm
              values={label}
              onChange={setLabel}
              totals={totals}
              parts={parts}
              finished={finished}
              open={[...open.map((line) => line.name), ...waiting]}
              off={off.map((line) => line.name)}
              name={work.name.trim()}
              event={event}
              blank
            />
            <SaveRecipe state={state} label={label} />
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-text-secondary">Ingredient names are looked up on our server and not stored. Everything else stays in your browser.</p>
    </ToolShell>
  );
}
