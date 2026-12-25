'use client';

import { useState } from 'react';
import { useUsNutrition } from '@/components/NutritionParts';
import { Field, quietButton } from '@/components/ToolKit';
import { amountWords, NUTRIENTS, portions } from '@/lib/nutrition';
import { numberError, readNumber } from '@/lib/tool-number';
import { amountRule, changedAmounts, triedTotals } from '@/lib/try-amounts';

const SHOWN = [['calories', 'Calories'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']];
const targetRule = { optional: true, max: 100000 };

/** One goal, and whether the numbers meet it. null when nothing is typed. */
function Goal({ met, children }) {
  return <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${met ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`} data-testid={met ? 'goal-met' : 'goal-missed'}>{met ? '✓ ' : ''}{children}</p>;
}

/**
 * Other amounts beside live calories and protein, with a goal. Nothing in the recipe changes until onUse(changes).
 * nutrition: from useNutrition · complete: is every ingredient counted? · useText: what the button says. Without onUse it is only for trying.
 */
export function TryAmounts({ nutrition, servings, complete, onUse, useText, useHint }) {
  const us = useUsNutrition();
  const { lines, counted } = nutrition;
  const [typed, setTyped] = useState({});
  const [protein, setProtein] = useState('');
  const [calories, setCalories] = useState('');
  const [state, setState] = useState('');
  const shown = lines.filter((line) => line.state !== 'off');
  // One serving of the raw amounts: a finished weight would belong to the old recipe
  const now = portions(triedTotals(counted, {}), { servings, finished: null }).perServing;
  const next = portions(triedTotals(counted, typed), { servings, finished: null }).perServing;
  const changes = changedAmounts(shown, typed);
  const wrong = shown.some((line) => typed[line.id] != null && numberError(typed[line.id], amountRule));
  const least = readNumber(protein, targetRule);
  const most = readNumber(calories, targetRule);
  const amount = (values, key) => (key === 'calories' ? `${Math.round(values[key].value).toLocaleString('en-US')}${us ? '' : ' kcal'}` : amountWords(values[key].value, NUTRIENTS[key].unit));

  async function use() {
    setState('busy');
    try {
      await onUse(changes);
    } catch {
      setState('failed');
    }
  }

  if (!next) return <p className="pb-4 text-sm text-text-secondary">Type how many servings the recipe makes first.</p>;
  return (
    <div className="grid gap-5 pb-4 @2xl/calc:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <ul className="min-w-0 space-y-2">
        {shown.map((line) => (
          <li key={line.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2">
            <span className="min-w-0 text-sm font-semibold text-text [overflow-wrap:anywhere]">{line.name}<span className="block text-xs font-normal text-text-secondary">In the recipe: {line.amount}{line.state === 'ok' ? '' : ' · not counted yet'}</span></span>
            <Field label={line.unit === 'each' || line.unit === 'piece' ? 'Pieces' : `In ${line.unit.replace('_', ' ')}`} value={typed[line.id] ?? String(Number(line.qty.toFixed(3)))} onChange={(value) => { setTyped({ ...typed, [line.id]: value }); setState(''); }} error={typed[line.id] == null ? null : numberError(typed[line.id], amountRule)} />
          </li>
        ))}
      </ul>
      <div className="min-w-0 space-y-3 self-start rounded-2xl border border-border bg-surface p-4 @2xl/calc:sticky @2xl/calc:top-20">
        <p className="text-sm font-bold text-text">Your goal for one serving</p>
        <div className="grid grid-cols-2 items-end gap-3">
          <Field label="Protein, at least" suffix="g" value={protein} onChange={setProtein} error={numberError(protein, targetRule)} placeholder="40" />
          <Field label="Calories, at most" suffix={us ? undefined : 'kcal'} value={calories} onChange={setCalories} error={numberError(calories, targetRule)} placeholder="550" />
        </div>
        <table className="w-full text-sm" data-testid="tried">
          <thead><tr className="border-b border-border text-xs text-text-secondary"><th scope="col" className="py-1.5 text-left font-semibold">One serving</th><th scope="col" className="py-1.5 text-right font-semibold">Recipe</th><th scope="col" className="py-1.5 text-right font-semibold">Now</th></tr></thead>
          <tbody aria-live="polite">
            {SHOWN.map(([key, label]) => (
              <tr key={key} className="border-b border-border/60"><th scope="row" className="py-1.5 text-left font-medium text-text">{label}</th><td className="py-1.5 text-right tabular-nums text-text-secondary">{amount(now, key)}</td><td className="py-1.5 text-right font-extrabold tabular-nums text-text">{amount(next, key)}</td></tr>
            ))}
          </tbody>
        </table>
        {least > 0 ? <Goal met={complete && next.protein.value >= least}>{next.protein.value >= least ? `Protein is ${amountWords(next.protein.value, 'g')}` : `${amountWords(least - next.protein.value, 'g')} protein short`}</Goal> : null}
        {most > 0 ? <Goal met={complete && next.calories.value <= most}>{next.calories.value <= most ? `${Math.round(next.calories.value)} ${us ? 'calories' : 'kcal'}, under your ${Math.round(most)}` : `${Math.ceil(next.calories.value - most)} ${us ? 'calories' : 'kcal'} too many`}</Goal> : null}
        {complete ? null : <p className="text-xs font-semibold text-amber-800">Some ingredients aren’t counted yet, so the real numbers are higher.</p>}
        {changes.length ? (
          <div>
            <div className="flex flex-wrap gap-2">
              {onUse ? <button type="button" className={quietButton} disabled={wrong || state === 'busy' || changes.length === shown.length && changes.every(({ to }) => !to)} onClick={use}>{state === 'busy' ? 'One moment…' : useText}</button> : null}
              <button type="button" className="min-h-11 px-2 text-sm font-semibold text-text-secondary underline" onClick={() => setTyped({})}>Back to the recipe</button>
            </div>
            <p className="mt-1 text-xs text-text-secondary">{useHint}</p>
            {state === 'failed' ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">That didn’t work. Please try again.</p> : null}
          </div>
        ) : <p className="text-xs text-text-secondary">Change an amount to see what it does. Your recipe stays as it is.</p>}
      </div>
    </div>
  );
}
