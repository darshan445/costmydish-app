'use client';

import { useState } from 'react';
import { primaryButton, TextArea } from '@/components/ToolKit';
import { rowFromLine } from '@/lib/dish-rows';
import { MAX_PASTE_CHARS, MAX_PASTE_LINES, readRecipe, UNREAD_REASONS } from '@/lib/recipe-paste';

/** Paste box above the recipe cost calculator. onAdd({ name, yieldQty, yieldUnit, rows }) replaces the example. */
export function PasteIntoCalculator({ onAdd, imperial }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);

  function read() {
    const recipe = readRecipe(text);
    const lines = recipe.lines.slice(0, MAX_PASTE_LINES);
    setResult({ added: lines.length, unread: recipe.unread, tooLong: recipe.tooLong });
    if (lines.length === 0) return;
    // `said` is only used by the dashboard editor
    onAdd({ name: recipe.name, yieldQty: recipe.yieldQty, yieldUnit: recipe.yieldUnit, rows: lines.map((line) => ({ ...rowFromLine(line, { unitSystem: imperial ? 'imperial' : 'metric' }), said: undefined })) });
    setText('');
  }

  return (
    <div className="mb-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <TextArea label="Paste a recipe" rows={3} value={text} maxLength={MAX_PASTE_CHARS} onChange={(value) => { setText(value); setResult(null); }} placeholder={'Serves 12\n2 cups flour\n1 cup butter\n3 eggs'} hint="One ingredient per line, or rows copied from Excel or Google Sheets. It replaces the example below." />
      <button type="button" className={`mt-3 ${primaryButton}`} disabled={!text.trim()} onClick={read}>Fill in the ingredients</button>
      {result ? (
        <div role="status" className="mt-3 text-sm" data-testid="paste-result">
          <p className="font-bold text-text">{result.added ? `${result.added} ${result.added === 1 ? 'ingredient' : 'ingredients'} added. Now type what you paid for each pack.` : 'We found no ingredients with an amount. Try one per line, like “2 cups flour”.'}</p>
          {result.tooLong ? <p className="mt-1 text-xs text-amber-800">Only the first {MAX_PASTE_LINES} ingredients were added.</p> : null}
          {result.unread.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-900" data-testid="paste-unread">
              {result.unread.map((line, index) => <li key={index} className="[overflow-wrap:anywhere]"><strong>{line.text}</strong>: {line.reason === 'yield' ? 'type how many it makes in “Yield”.' : line.reason === 'name' ? 'not added. If it is the dish name, type it below.' : UNREAD_REASONS[line.reason]?.replace(/,? or skip it\.$/, ', or leave it out.') ?? 'Check this line.'}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
