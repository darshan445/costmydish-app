'use client';

// Building blocks of the nutrition calculator, shared by the public pages and a saved dish: food lookup, the ingredient list
// with its correction panel, and the result table.

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Field, inputClass, labelClass, primaryButton, quietButton } from '@/components/ToolKit';
import { nameKey } from '@/lib/library-match';
import { amountWords, isIncomplete, NUTRIENTS, packetPer100, recipeTotals, saltFromSodium, WEIGHT_NOTES } from '@/lib/nutrition';
import { countedLines, openLines, resolveLines } from '@/lib/nutrition-recipe';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';
import { useUsUnits } from '@/lib/use-us-units';

async function askFoods(body) {
  const response = await fetch('/api/foods', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? 'failed');
  return data;
}

/** Foods and name matches known so far. start: { foods, matches } worked out on the server for the example. */
function useFoods(start = { foods: {}, matches: {} }) {
  const [known, setKnown] = useState(start);
  const [failed, setFailed] = useState(false);
  const asked = useRef(new Set());

  /** Looks up what isn't known yet. names: ingredient names · ids: USDA ids of saved choices. */
  const lookUp = useCallback(async (names, ids = []) => {
    const newNames = [...new Set(names.map(nameKey))].filter((name) => name && !asked.current.has(name)).slice(0, 120);
    const newIds = [...new Set(ids)].filter((id) => Number.isSafeInteger(id) && !asked.current.has(id)).slice(0, 120);
    if (!newNames.length && !newIds.length) return;
    [...newNames, ...newIds].forEach((item) => asked.current.add(item));
    try {
      const { matches, foods } = await askFoods({ names: newNames, ids: newIds });
      setFailed(false);
      setKnown((before) => ({
        foods: {
          ...before.foods,
          // An id the list no longer has: known, but without a food
          ...Object.fromEntries(newIds.map((id) => [id, foods.find((food) => food.id === id) ?? null])),
          ...Object.fromEntries(matches.filter(Boolean).map(({ food }) => [food.id, food])),
        },
        matches: { ...before.matches, ...Object.fromEntries(newNames.map((name, index) => [name, matches[index] && { id: matches[index].food.id, sure: matches[index].sure, one: matches[index].one }])) },
      }));
    } catch {
      [...newNames, ...newIds].forEach((item) => asked.current.delete(item));
      setFailed(true);
    }
  }, []);

  const remember = useCallback((food) => setKnown((before) => ({ ...before, foods: { ...before.foods, [food.id]: food } })), []);
  return { ...known, failed, lookUp, remember };
}

/** Lines with their food, weight and state, plus the totals. Looks up what isn't known yet, after a pause in typing. */
export function useNutrition(lines, choices, knownFoods) {
  const { foods, matches, failed, lookUp, remember } = useFoods(knownFoods);
  const names = [...new Set(lines.map((line) => nameKey(line.name)))].filter((name) => name && !(name in matches)).join('\n');
  const ids = [...new Set(Object.values(choices).map((choice) => choice?.food))].filter((id) => id && !(id in foods)).join(',');
  const find = useCallback(() => {
    if (names || ids) lookUp(names.split('\n').filter(Boolean), ids.split(',').filter(Boolean).map(Number));
  }, [names, ids, lookUp]);
  useEffect(() => {
    const timer = setTimeout(find, 400);
    return () => clearTimeout(timer);
  }, [find]);
  const resolved = resolveLines(lines, { choices, foods, matches });
  const counted = countedLines(resolved);
  return { lines: resolved, counted, open: openLines(resolved), off: resolved.filter((line) => line.state === 'off' && !line.isPackaging), totals: recipeTotals(counted), failed, find, remember };
}

function LookupFailed({ onRetry }) {
  return (
    <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
      Couldn’t reach the food list. <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center font-semibold underline">Try again</button>
    </p>
  );
}

// ---- One ingredient ----

const PACKET_FIELDS = ['calories', 'fat', 'saturated', 'trans', 'cholesterol', 'sodium', 'carbs', 'fiber', 'sugars', 'addedSugars', 'protein', 'vitaminD', 'calcium', 'iron', 'potassium'];
const plain = (value) => (value == null ? '' : String(Number(Number(value).toPrecision(5))));

/** Nutrition in American words: "Calories", not "kcal", and no salt line, which is how labels in the UK and EU count sodium. */
export function useUsNutrition() {
  return useUsUnits(useCurrencyCode());
}
/** "Fat (g)", and in the US "Calories" without a unit. */
export const nutrientLabel = (key, us) => (key === 'calories' && us ? NUTRIENTS[key].label : `${NUTRIENTS[key].label} (${NUTRIENTS[key].unit})`);

function PacketForm({ line, onSave, onCancel }) {
  const saved = line.choice.packet;
  const us = useUsNutrition();
  const [grams, setGrams] = useState(saved ? plain(saved.grams) : '');
  const [values, setValues] = useState(() => Object.fromEntries(PACKET_FIELDS.map((key) => [key, saved?.per100?.[key] == null ? '' : plain((saved.per100[key] * saved.grams) / 100)])));
  const rule = { optional: true, max: 100000 };
  const weight = readNumber(grams, { allowZero: false, max: 10000 });
  const bad = PACKET_FIELDS.some((key) => numberError(values[key], rule));
  const enough = ['calories', 'fat', 'carbs', 'protein'].every((key) => readNumber(values[key], rule) != null);
  return (
    <div>
      <p className="text-sm font-bold text-text">Numbers on the package label</p>
      <Field className="mt-2 max-w-60" label="These numbers are for" suffix="g" value={grams} onChange={setGrams} error={grams ? numberError(grams, { allowZero: false, max: 10000 }) : null} hint="The serving weight, or 100" />
      <div className="mt-3 grid grid-cols-2 items-end gap-2 @md/calc:grid-cols-3">
        {PACKET_FIELDS.map((key) => (
          <Field key={key} label={nutrientLabel(key, us)} value={values[key]} onChange={(value) => setValues({ ...values, [key]: value })} error={numberError(values[key], rule)} />
        ))}
      </div>
      <p className="mt-2 text-xs text-text-secondary">Calories, fat, carbohydrate and protein are needed. Leave the rest blank when the package doesn’t show it: a blank is never counted as 0.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!weight || bad || !enough} className={primaryButton} onClick={() => onSave({ per100: packetPer100(Object.fromEntries(PACKET_FIELDS.map((key) => [key, readNumber(values[key], rule)])), weight), grams: weight })}>Use these numbers</button>
        <button type="button" className={quietButton} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

const WEIGHT_QUESTION = { cup: 'One cup weighs', each: 'One weighs', loaf: 'One loaf weighs' };

function FoodSearch({ line, onPick }) {
  const us = useUsNutrition();
  const [text, setText] = useState(line.name);
  const [found, setFound] = useState(null);
  const [failed, setFailed] = useState(false);
  const id = useId();
  useEffect(() => {
    const words = text.trim();
    let current = true;
    const timer = setTimeout(async () => {
      if (words.length < 2) { if (current) setFound(null); return; }
      try {
        const { foods } = await askFoods({ search: words });
        if (current) { setFound(foods); setFailed(false); }
      } catch {
        if (current) setFailed(true);
      }
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [text]);
  return (
    <div>
      <label htmlFor={id} className={labelClass}>Search the food list</label>
      <input id={id} type="search" className={inputClass} value={text} maxLength={120} onChange={(event) => setText(event.target.value)} />
      {failed ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Search didn’t work. Change a letter to try again.</p> : null}
      {found?.length === 0 ? <p role="status" className="mt-2 text-xs text-text-secondary">Nothing found. Try a plainer word, or enter the numbers from the package.</p> : null}
      {found?.length ? (
        <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-surface" aria-label="Foods found">
          {found.map((food) => (
            <li key={food.id}>
              <button type="button" onClick={() => onPick(food)} className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-primary/5 ${food.id === line.food?.id ? 'font-bold text-primary' : 'text-text'}`}>
                <span className="[overflow-wrap:anywhere]">{food.name}</span>
                <span className="shrink-0 text-xs font-normal text-text-secondary">{Math.round(food.per100.calories)} {us ? 'calories in' : 'kcal /'} 100 g</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const gramsText = (grams) => `${Number(grams.toFixed(grams < 10 ? 1 : 0)).toLocaleString('en-US')} g`;

function WeightField({ line, onChange }) {
  const saved = line.choice.typed?.[line.base];
  const [text, setText] = useState(saved ? String(saved) : '');
  const rule = { optional: true, allowZero: false, max: 100000 };
  return (
    <Field
      className="max-w-60"
      label={WEIGHT_QUESTION[line.base]}
      suffix="g"
      value={text}
      error={numberError(text, rule)}
      hint={line.weightSource && line.weightSource !== 'typed' ? `Leave empty to use ours (${WEIGHT_NOTES[line.weightSource]}).` : undefined}
      onChange={(value) => { setText(value); if (!numberError(value, rule)) onChange(readNumber(value, rule)); }}
    />
  );
}

/** onChoice(key, choice) replaces the choice of an ingredient · onFood(food) keeps a food picked from the search. */
function IngredientRow({ line, onChoice, onFood }) {
  const us = useUsNutrition();
  const [open, setOpen] = useState(false);
  const [packet, setPacket] = useState(false);
  const { choice, state, food } = line;
  const set = (patch) => onChoice(line.key, { ...choice, ...patch });
  const setTyped = (value) => {
    const typed = { ...choice.typed, [line.base]: value };
    if (!value) delete typed[line.base];
    set({ typed });
  };
  const close = () => { setOpen(false); setPacket(false); };
  const pick = (next) => { onFood(next); set({ food: next.id, packet: undefined, off: false }); close(); };
  const needs = ['check', 'none', 'weight'].includes(state);
  const link = 'inline-flex min-h-11 items-center text-xs font-semibold text-primary underline';
  return (
    <li className={`rounded-xl border bg-surface px-3 py-2 ${needs ? 'border-amber-300' : 'border-border'}`} data-testid="nutrition-row" data-state={state}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 py-1">
          <p className={`text-sm font-bold [overflow-wrap:anywhere] ${state === 'off' ? 'text-text-secondary line-through' : 'text-text'}`}>{line.name} <span className="font-normal text-text-secondary">{line.amount}</span></p>
          {state === 'ok' ? (
            <>
              <p className="text-xs text-text [overflow-wrap:anywhere]"><span className="text-text-secondary">Matched with </span>{food.name}</p>
              <p className="text-xs text-text-secondary">{gramsText(line.grams)}{WEIGHT_NOTES[line.weightSource] ? ` (${WEIGHT_NOTES[line.weightSource]})` : ''}{Number.isFinite(food.per100?.calories) ? ` · ${Math.round((food.per100.calories * line.grams) / 100).toLocaleString('en-US')} ${us ? 'calories' : 'kcal'}` : ''}</p>
            </>
          ) : null}
          {state === 'loading' ? <p className="text-xs text-text-secondary">Looking it up…</p> : null}
          {state === 'off' ? <p className="text-xs text-text-secondary">{line.isPackaging ? 'Looks like packaging, so it isn’t counted.' : 'Left out. Not counted.'}</p> : null}
          {state === 'none' ? <p className="text-xs font-semibold text-amber-800">No food found, so it isn’t counted yet.</p> : null}
          {state === 'weight' ? <p className="text-xs font-semibold text-amber-800 [overflow-wrap:anywhere]">{food.name}. We don’t know its weight, so it isn’t counted yet.</p> : null}
          {state === 'check' ? <p className="text-xs font-semibold text-amber-800 [overflow-wrap:anywhere]">Check this one: is it “{food.name}”? Not counted yet.</p> : null}
        </div>
        {state === 'off'
          ? <button type="button" className={`${link} shrink-0`} onClick={() => set({ off: false })}>Count it</button>
          : state === 'loading' ? null : <button type="button" className={`${link} shrink-0`} aria-expanded={open} aria-label={`${open ? 'Close' : 'Change'} ${line.name}`} onClick={() => (open ? close() : setOpen(true))}>{open ? 'Close' : 'Change'}</button>}
      </div>
      {!open && state === 'check' ? (
        <div className="flex flex-wrap items-center gap-x-4 pb-1">
          <button type="button" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-xs font-bold text-white hover:bg-primary-dark" onClick={() => pick(food)}>Yes, use it</button>
          <button type="button" className={link} onClick={() => setOpen(true)}>Find another</button>
        </div>
      ) : null}
      {!open && state === 'none' ? (
        <div className="flex flex-wrap items-center gap-x-4">
          <button type="button" className={link} onClick={() => setOpen(true)}>Find the food</button>
          <button type="button" className={link} onClick={() => { setOpen(true); setPacket(true); }}>Enter package numbers</button>
          <button type="button" className={link} onClick={() => set({ off: true })}>Leave it out</button>
        </div>
      ) : null}
      {!open && state === 'weight' ? <div className="pb-2"><WeightField line={line} onChange={setTyped} /></div> : null}
      {open ? (
        <div className="space-y-3 border-t border-border pb-2 pt-3">
          {packet ? <PacketForm line={line} onSave={(next) => { set({ packet: next, food: undefined, off: false }); close(); }} onCancel={() => setPacket(false)} /> : (
            <>
              <FoodSearch line={line} onPick={pick} />
              {line.base ? <WeightField line={line} onChange={setTyped} /> : null}
              <div className="flex flex-wrap items-center gap-x-4">
                <button type="button" className={link} onClick={() => setPacket(true)}>{choice.packet ? 'Change the packet numbers' : 'Type packet numbers'}</button>
                <button type="button" className={link} onClick={() => { set({ off: true }); close(); }}>Leave it out</button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </li>
  );
}

/** The ingredient list with its heading. state: from useNutrition. */
export function IngredientCheck({ state, onChoice, children }) {
  const { lines, open, failed, find, remember } = state;
  const need = open.filter((line) => line.state !== 'loading').length;
  return (
    <div>
      <h3 className="text-sm font-bold text-text">Check the foods</h3>
      <p className="mb-2 mt-1 text-xs text-text-secondary">{need ? <strong className="text-amber-800">{need === 1 ? 'One ingredient needs you, marked in yellow. ' : `${need} ingredients need you, marked in yellow. `}</strong> : null}Tap Change to pick another food, set a weight or enter the package numbers.{children}</p>
      {failed ? <LookupFailed onRetry={find} /> : null}
      {lines.length ? <NutritionIngredients lines={lines} onChoice={onChoice} onFood={remember} /> : <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-text-secondary">Your ingredients show here.</p>}
    </div>
  );
}

function NutritionIngredients({ lines, onChoice, onFood }) {
  return (
    <ul className="space-y-2" aria-label="Ingredients and matched foods">
      {lines.map((line) => <IngredientRow key={line.id} line={line} onChoice={onChoice} onFood={onFood} />)}
    </ul>
  );
}

// ---- Result ----

const RESULT_ROWS = [['calories'], ['fat'], ['saturated', true], ['carbs'], ['fiber', true], ['sugars', true], ['protein'], ['sodium']];
const names = (items) => { const unique = [...new Set(items)]; return unique.length > 6 ? `${unique.slice(0, 6).join(', ')} and ${unique.length - 6} more` : unique.join(', '); };

/**
 * parts: portions() · open: lines that aren't counted yet · waiting: rows without an amount or a name · off: food left out by the person.
 */
export function NutritionResult({ parts, open, waiting = [], off = [], finished, counted }) {
  const us = useUsNutrition();
  const { perServing, per100, perBatch } = parts;
  const uncounted = [...open.map((line) => line.name), ...waiting];
  const columns = [perServing && ['Serving', perServing], per100 && ['100 g', per100], ['Batch', perBatch]].filter(Boolean);
  const partial = RESULT_ROWS.map(([key]) => key).filter((key) => isIncomplete(perBatch[key], NUTRIENTS[key].unit));
  if (!counted) return <p className="text-sm text-text-secondary">{open.some((line) => line.state === 'loading') ? 'Working out the numbers…' : 'The numbers show here as soon as one ingredient has a food and a weight.'}</p>;
  const cell = 'py-2 pl-1.5 text-right tabular-nums whitespace-nowrap';
  const value = (values, key) => `${isIncomplete(values[key], NUTRIENTS[key].unit) ? '≥ ' : ''}${key === 'calories' ? Math.round(values[key].value).toLocaleString('en-US') : amountWords(values[key].value, NUTRIENTS[key].unit)}`;
  return (
    <div data-testid="nutrition-result">
      {perServing ? (
        <>
          <p className="text-sm font-semibold text-text-secondary">Calories per serving</p>
          <p className="text-4xl font-extrabold text-text" data-testid="calories">{Math.round(perServing.calories.value).toLocaleString('en-US')}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']].map(([key, label]) => (
              <div key={key} className="rounded-xl bg-primary/5 px-1 py-2">
                <dt className="text-xs text-text-secondary">{label}</dt>
                <dd className="text-sm font-extrabold text-text">{value(perServing, key)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p className="text-sm font-semibold text-amber-800">Type how many servings it makes to see one serving.</p>}
      {uncounted.length ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 [overflow-wrap:anywhere]" data-testid="incomplete">Not complete. Not counted yet: {names(uncounted)}.</p> : null}
      {off.length ? <p className="mt-2 text-xs text-text-secondary [overflow-wrap:anywhere]">Left out by you: {names(off.map((line) => line.name))}.</p> : null}
      <table className="mt-4 w-full text-xs min-[420px]:text-sm">
        <caption className="sr-only">Nutrition per serving, per 100 g and for the whole batch</caption>
        <thead>
          <tr className="border-b border-border text-xs text-text-secondary">
            <th scope="col" className="py-2 text-left font-semibold">Nutrient</th>
            {columns.map(([label]) => <th key={label} scope="col" className={`${cell} font-semibold`}>{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {RESULT_ROWS.map(([key, inset]) => (
            <tr key={key} className="border-b border-border/60">
              <th scope="row" className={`py-2 text-left font-medium text-text ${inset ? 'pl-3 text-text-secondary' : ''}`}>{key === 'carbs' ? 'Carbs' : key === 'fiber' ? 'Fiber' : key === 'sugars' ? 'Sugars' : key === 'saturated' ? 'Saturated' : key === 'fat' ? 'Fat' : NUTRIENTS[key].label}</th>
              {columns.map(([label, values]) => <td key={label} className={cell}>{value(values, key)}</td>)}
            </tr>
          ))}
          {us ? null : <tr>
            <th scope="row" className="py-2 pl-3 text-left font-medium text-text-secondary">as salt</th>
            {columns.map(([label, values]) => <td key={label} className={cell}>{amountWords(saltFromSodium(values.sodium.value), 'g')}</td>)}
          </tr>}
        </tbody>
      </table>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        {parts.servingGrams ? `One serving weighs about ${gramsText(parts.servingGrams)}${finished ? '' : ' before cooking'}. ` : ''}{finished ? '' : '100 g means 100 g of the raw mix. Add the finished weight to see 100 g of the cooked food. '}
        {partial.length ? `≥ means at least: USDA has no figure for ${partial.map((key) => `${NUTRIENTS[key].label.toLowerCase()} in ${names(perBatch[key].missing)}`).join('; ')}.` : ''}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">These are estimates from a food database, not a lab test.</p>
    </div>
  );
}

/** Servings and the optional weight after baking. */
export function PortionFields({ servings, onServings, servingsLabel = 'Servings it makes', servingsHint, finished, onFinished, unit, onUnit }) {
  return (
    <div className="grid gap-3 @md/calc:grid-cols-2">
      <Field label={servingsLabel} value={servings} onChange={onServings} error={servings ? numberError(servings, { allowZero: false, max: 100000 }) : null} hint={servingsHint} />
      <div>
        <div className="grid grid-cols-[minmax(0,1fr)_4.75rem] gap-2">
          <Field label="Finished weight (optional)" value={finished} onChange={onFinished} error={numberError(finished, { optional: true, allowZero: false, max: 1000000 })} />
          <label>
            <span className={labelClass}>Unit</span>
            <select className={inputClass} value={unit} onChange={(event) => onUnit(event.target.value)}><option value="g">g</option><option value="kg">kg</option><option value="oz">oz</option><option value="lb">lb</option></select>
          </label>
        </div>
        <p className="mt-1 text-xs text-text-secondary">Weigh the whole batch after baking. Water that cooks off changes the weight, not the calories.</p>
      </div>
    </div>
  );
}

const TO_GRAMS = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 };
/** Input, result and food list: side by side on a wide screen; on a phone the result comes before the long list. */
export function CalculatorLayout({ input, result, check }) {
  return (
    <div className="grid gap-x-6 gap-y-5 @3xl/calc:grid-cols-[minmax(0,1fr)_minmax(0,360px)] @3xl/calc:grid-rows-[auto_1fr]">
      <div className="min-w-0 space-y-5">{input}</div>
      <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5 @3xl/calc:sticky @3xl/calc:top-20 @3xl/calc:row-span-2" aria-live="polite">{result}</div>
      <div className="min-w-0">{check}</div>
    </div>
  );
}

export function finishedGrams(text, unit) {
  const value = readNumber(text, { allowZero: false, max: 1000000 });
  return value == null ? null : value * (TO_GRAMS[unit] ?? 1);
}
