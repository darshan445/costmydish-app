'use client';

// The two public nutrition tools: the recipe nutrition calculator and the nutrition label maker.

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AUTH_CHANGE_EVENT, hasSavedSession } from '@/components/HeaderAccountLink';
import { NutritionLabelForm } from '@/components/NutritionLabelForm';
import { CalculatorLayout, finishedGrams, IngredientCheck, NutritionResult, PortionFields, useNutrition } from '@/components/NutritionParts';
import { Choice, Field, primaryButton, quietButton, TextArea, ToolShell, useToolTracking } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { saveDishDraft } from '@/lib/dish-draft';
import { rowFromLine } from '@/lib/dish-rows';
import { nameKey } from '@/lib/library-match';
import { portions } from '@/lib/nutrition';
import { LABEL_START } from '@/lib/nutrition-form';
import { linesFromText } from '@/lib/nutrition-recipe';
import { dropWork, keepWork, LABEL_KEY, readWork, SAVE_KEY } from '@/lib/pending-nutrition';
import { UNREAD_REASONS } from '@/lib/recipe-paste';
import { readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

/** A pasted recipe with everything worked out from it. start: { name, text, servings } · foods: known foods and matches for the start text. */
function usePastedRecipe(start, knownFoods) {
  const [work, setWork] = useState({ finished: '', finishedUnit: 'g', choices: {}, ...start });
  const recipe = useMemo(() => linesFromText(work.text), [work.text]);
  // "Serves 4" in the text counts until the person types a number
  const servings = work.servings || recipe.servings;
  const nutrition = useNutrition(recipe.lines, work.choices, knownFoods);
  const finished = finishedGrams(work.finished, work.finishedUnit);
  const parts = portions(nutrition.totals, { servings: readNumber(servings, { allowZero: false, max: 100000 }), finished });
  const set = (patch) => setWork((before) => ({ ...before, ...patch }));
  const setChoice = (key, choice) => setWork((before) => ({ ...before, choices: { ...before.choices, [key]: choice } }));
  return { work: { ...work, name: work.name || recipe.name, servings }, set, setChoice, ...nutrition, recipe, parts, finished };
}

function RecipeInput({ state, rows = 9 }) {
  const { work, set, recipe } = state;
  return (
    <div className="space-y-3">
      <Field label="Recipe name" type="text" value={work.name} onChange={(name) => set({ name })} maxLength={80} />
      <TextArea label="Ingredients, one per line" rows={rows} maxLength={20000} value={work.text} onChange={(text) => set({ text })} hint="Paste them as they are: cups, spoons, grams, ounces or “2 eggs”." />
      {recipe.unread.length ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900" role="status" data-testid="unread-lines">
          <p className="font-bold">Not counted: {recipe.unread.length === 1 ? 'one line' : `${recipe.unread.length} lines`} we couldn’t read</p>
          <ul className="mt-1 list-disc pl-4">{recipe.unread.map((line, index) => <li key={index} className="[overflow-wrap:anywhere]"><strong>{line.text}</strong>: {UNREAD_REASONS[line.reason]?.replace(/ or skip it\.$| or skip it$/, ' or remove the line.') ?? 'Check this line.'}</li>)}</ul>
        </div>
      ) : null}
      {recipe.tooLong ? <p className="text-xs font-semibold text-red-600">Only the first 100 ingredients are counted.</p> : null}
    </div>
  );
}

function subscribeAuth(onChange) {
  window.addEventListener('storage', onChange);
  window.addEventListener(AUTH_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(AUTH_CHANGE_EVENT, onChange);
  };
}

/** Takes the recipe into an account as a new dish: prices are added there. The food choices follow to the dish's nutrition page. */
function SaveRecipe({ state, label }) {
  const pathname = usePathname();
  const currencyCode = useCurrencyCode();
  const signedIn = useSyncExternalStore(subscribeAuth, hasSavedSession, () => false);
  const { work, recipe, lines } = state;
  if (!recipe.lines.length) return null;
  const next = '/dashboard/calculate';
  function keep(via) {
    const dish = { name: work.name.trim() || 'My recipe', yieldQty: work.servings, yieldUnit: recipe.recipe.yieldUnit ?? 'serving', targetPercent: '', sellingPrice: '', ingredients: recipe.recipe.lines.map((line) => rowFromLine(line)) };
    saveDishDraft(dish, currencyCode, pathname);
    keepWork(SAVE_KEY, { ...work, text: '', names: [...new Set(lines.map((line) => nameKey(line.name)))], label });
    track('save_dish_cta_clicked', { page: pathname, ingredient_count: recipe.lines.length, costed_count: 0, via });
  }
  return (
    <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4" data-cta-location="nutrition-save">
      <p className="text-sm font-bold text-primary-dark">Keep this recipe</p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        Save it as a dish and your food choices are kept too. Add what you pay for each ingredient and you also see what a serving costs.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href={signedIn ? next : `/signup?next=${encodeURIComponent(next)}&from=calculator`} onClick={() => keep(signedIn ? 'account' : 'signup')} className={`inline-flex items-center ${primaryButton}`}>{signedIn ? 'Save as a dish' : 'Save this free'}</Link>
        {signedIn ? null : <Link href={`/login?next=${encodeURIComponent(next)}`} onClick={() => keep('login')} className="inline-flex min-h-11 items-center text-xs font-semibold text-text-secondary underline hover:text-primary">I have an account</Link>}
      </div>
    </div>
  );
}

export function RecipeNutritionCalculator({ start, foods }) {
  const { markUsed, event } = useToolTracking('recipe-nutrition-calculator', 'Recipe nutrition calculator');
  const router = useRouter();
  const state = usePastedRecipe(start, foods);
  const { work, set, recipe, counted, open, off, parts, finished } = state;
  return (
    <ToolShell title="Work out your recipe" onUse={markUsed}>
      <CalculatorLayout
        input={<>
          <RecipeInput state={state} />
          <PortionFields servings={work.servings} onServings={(servings) => set({ servings })} finished={work.finished} onFinished={(value) => set({ finished: value })} unit={work.finishedUnit} onUnit={(finishedUnit) => set({ finishedUnit })} />
        </>}
        check={<IngredientCheck state={state} onChoice={state.setChoice} />}
        result={<>
          <NutritionResult parts={parts} open={open} unread={recipe.unread} off={off} finished={finished} counted={counted.length} />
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
  const state = usePastedRecipe(start, foods);
  const { work, set, recipe, open, off, totals, parts, finished } = state;

  useEffect(() => {
    // The recipe from the nutrition calculator, handed over in this tab
    const handed = readWork(LABEL_KEY);
    if (!handed?.text) return;
    dropWork(LABEL_KEY);
    set({ name: handed.name, text: handed.text, servings: handed.servings, finished: handed.finished, finishedUnit: handed.finishedUnit, choices: handed.choices });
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
              <RecipeInput state={{ ...state, set: changeRecipe }} rows={9} />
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
              open={[...open.map((line) => line.name), ...recipe.unread.map((line) => line.text)]}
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
