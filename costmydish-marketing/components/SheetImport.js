'use client';

import { useState } from 'react';
import { PublicSaveDish } from '@/components/PublicSaveDish';
import { Row, SelectField } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { getCurrency } from '@/lib/currency';
import { rowCost, usedText } from '@/lib/dish-rows';
import { formatMoney, sellingUnitWord } from '@/lib/food-cost';
import { useCurrencyCode } from '@/lib/use-currency';

const ERRORS = {
  too_big: 'That file is larger than 2 MB. Save only the recipe sheets in a new file and try again.',
  protected: 'That file has a password. Remove the password in Excel, save it and try again.',
  not_a_sheet: 'We couldn’t open that file. Choose an .xlsx or .csv file. In Google Sheets, use File, Download, Microsoft Excel.',
  empty: 'No recipe found. The sheet needs a header row with “Ingredient” and “Amount used”, as in our template, and at least one ingredient below it.',
};

/** Reads a filled-in costing sheet in the browser and hands one recipe at a time to the normal "save this dish" step. */
export function SheetImport() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const [recipes, setRecipes] = useState([]);
  const [picked, setPicked] = useState(0);
  const [fileName, setFileName] = useState('');
  const [state, setState] = useState('');

  async function read(file) {
    if (!file) return;
    setRecipes([]);
    setFileName(file.name);
    setState('reading');
    try {
      const [{ MAX_SHEET_FILE_BYTES, readSheetFile }, { recipesFromSheets }] = await Promise.all([import('@/lib/xlsx-read'), import('@/lib/sheet-import')]);
      if (file.size > MAX_SHEET_FILE_BYTES) throw Object.assign(new Error('too_big'), { code: 'too_big' });
      const found = recipesFromSheets(await readSheetFile(new Uint8Array(await file.arrayBuffer()), file.name), { unitSystem: code === 'USD' ? 'imperial' : 'metric' });
      // The template's own example comes last, so people see their recipe first
      const sorted = [...found.filter((recipe) => !/^example\b/i.test(recipe.sheet)), ...found.filter((recipe) => /^example\b/i.test(recipe.sheet))];
      setRecipes(sorted);
      setPicked(0);
      setState(sorted.length ? '' : 'empty');
      track('sheet_imported', { recipe_count: sorted.length, unread_count: sorted.reduce((sum, recipe) => sum + recipe.unread.length, 0) });
    } catch (error) {
      const reason = ERRORS[error.code] ? error.code : 'not_a_sheet';
      setState(reason);
      track('sheet_import_failed', { reason });
    }
  }

  const recipe = recipes[picked];
  const costs = recipe?.rows.map((row) => rowCost(row).cost) ?? [];
  const total = costs.reduce((sum, cost) => sum + (cost ?? 0), 0);
  const missing = costs.filter((cost) => cost == null).length;
  const makes = Number(recipe?.yieldQty) > 0 ? Number(recipe.yieldQty) : null;
  const unit = recipe?.yieldUnit ?? 'piece';

  return (
    <section id="import" className="@container/calc mt-4 scroll-mt-20 rounded-2xl border border-border bg-surface p-5" data-testid="sheet-import">
      <h2 className="text-base font-bold text-text">Already filled in a sheet? Bring it online</h2>
      <p className="mt-1 text-sm leading-relaxed text-text-secondary">Choose your file and we read the recipes in it, right here in your browser. The file is not uploaded.</p>
      <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-bold text-text transition focus-within:ring-2 focus-within:ring-primary/40 hover:border-primary/40">
        {fileName ? 'Choose another file' : 'Choose your sheet (.xlsx or .csv)'}
        <input type="file" accept=".xlsx,.csv,.tsv" className="sr-only" onChange={(event) => { read(event.target.files[0]); event.target.value = ''; }} />
      </label>
      {fileName ? <p className="mt-2 text-xs text-text-secondary [overflow-wrap:anywhere]">{fileName}</p> : null}
      <div aria-live="polite">
        {state === 'reading' ? <p className="mt-3 text-sm text-text-secondary">Reading your sheet…</p> : null}
        {ERRORS[state] ? <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{ERRORS[state]}</p> : null}
        {recipe ? (
          <div className="mt-4 grid gap-5 @2xl/calc:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0">
              {recipes.length > 1 ? (
                <SelectField label={`${recipes.length} recipes found. Bring them in one at a time`} value={String(picked)} onChange={(value) => setPicked(Number(value))} options={recipes.map((item, index) => [String(index), item.name || item.sheet])} className="mb-3" />
              ) : null}
              <p className="font-bold text-text">{recipe.name || recipe.sheet}</p>
              <ul className="mt-2 divide-y divide-border text-sm">
                {recipe.rows.map((row, index) => (
                  <li key={index} className="flex justify-between gap-3 py-1.5">
                    <span className="min-w-0 text-text [overflow-wrap:anywhere]">{row.name}<span className="text-text-secondary"> · {usedText(row.useQty, row.useUnit)}</span></span>
                    <span className={costs[index] == null ? 'shrink-0 font-semibold text-amber-800' : 'shrink-0 text-text-secondary'}>{costs[index] == null ? 'Needs a price' : formatMoney(costs[index], symbol)}</span>
                  </li>
                ))}
              </ul>
              {recipe.unread.length ? (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="sheet-unread">
                  <p className="font-bold">{recipe.unread.length === 1 ? 'We couldn’t read 1 row' : `We couldn’t read ${recipe.unread.length} rows`}</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                    {recipe.unread.map((line, index) => <li key={index} className="[overflow-wrap:anywhere]"><strong>{line.text}</strong>: {line.why}</li>)}
                  </ul>
                  <p className="mt-2 text-xs">Fix them in your sheet and choose it again, or add them after you save.</p>
                </div>
              ) : null}
              {recipe.tooLong ? <p className="mt-2 text-xs text-amber-800">Only the first {recipe.rows.length} ingredients are used.</p> : null}
            </div>
            {recipe.rows.length ? (
              <div>
                <Row label="Batch cost" value={formatMoney(total, symbol)} strong />
                {makes ? <Row label={`Cost per ${sellingUnitWord(unit)} (makes ${recipe.yieldQty})`} value={formatMoney(total / makes, symbol)} /> : null}
                {missing ? <p className="mt-1 text-xs text-amber-800">{missing === 1 ? '1 ingredient is' : `${missing} ingredients are`} not in the cost yet.</p> : null}
                <PublicSaveDish
                  key={picked}
                  canSave={missing === 0 && makes != null && Boolean(recipe.name.trim())}
                  currencyCode={code}
                  dish={{ name: recipe.name, yieldQty: recipe.yieldQty, yieldUnit: unit, targetPercent: recipe.targetPercent, sellingPrice: recipe.sellingPrice, ingredients: recipe.rows }}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
