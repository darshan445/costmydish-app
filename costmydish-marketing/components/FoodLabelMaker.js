'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { addButton, CheckField, Field, primaryButton, PrintButton, RemoveButton, SelectField, TextArea, ToolShell, nextId, useToolTracking } from '@/components/ToolKit';
import {
  ALLERGENS, containsLine, getSheet, HOME_KITCHEN_EXAMPLE, ingredientList, labelDate, labelFontSize, labelSheetHtml, LABEL_SHEETS, netWeightText, panelFits, panelHtml, sortByWeight, suggestAllergens,
} from '@/lib/food-label';
import { labelRowFromLine } from '@/lib/dish-rows';
import { NUTRITION_CSS } from '@/lib/nutrition-label';
import { MAX_PASTE_CHARS, MAX_PASTE_LINES, readRecipe } from '@/lib/recipe-paste';
import { numberError, readNumber } from '@/lib/tool-number';

const WEIGHT_UNITS = [['g', 'g'], ['kg', 'kg'], ['oz', 'oz'], ['lb', 'lb']];
const DATE_LABELS = [['Best by', 'Best by'], ['Use by', 'Use by'], ['Expires', 'Expires'], ['Made on', 'Made on']];
const EXAMPLE_ROWS = [
  { id: 'label-1', name: 'All-purpose flour', weight: '240', unit: 'g', sub: 'wheat flour, malted barley flour' },
  { id: 'label-2', name: 'Butter', weight: '226', unit: 'g', sub: 'cream, salt' },
  { id: 'label-3', name: 'Brown sugar', weight: '200', unit: 'g', sub: '' },
  { id: 'label-4', name: 'Eggs', weight: '100', unit: 'g', sub: '' },
  { id: 'label-5', name: 'Baking soda', weight: '5', unit: 'g', sub: '' },
];

/** Under a dish's ingredient: the amount in the recipe, and where the weight comes from. */
function usedNote({ used, weight, unit, estimated }) {
  if (!weight.trim()) return `In the recipe: ${used}. Weigh that amount and type it here.`;
  if (estimated) return `In the recipe: ${used}. This weight comes from our conversion chart.`;
  return used === `${weight} ${unit}` ? '' : `In the recipe: ${used}.`;
}

/** The label at its real proportions: text size follows the width, so what fits here fits on paper. */
function LabelPreview({ label, sheet, size, panel, onOverflow }) {
  const watch = useCallback((box) => {
    if (!box) return undefined;
    const observer = new ResizeObserver(() => onOverflow(box.firstElementChild.scrollHeight > box.clientHeight + 1));
    observer.observe(box);
    observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, [onOverflow]);
  const unit = (inches) => `${(inches / sheet.width) * 100}cqw`;
  return (
    <div className="mx-auto w-full [container-type:inline-size]" style={{ maxWidth: `${sheet.width}in` }}>
      <div className="overflow-hidden rounded border border-dashed border-text-secondary/50 bg-white text-black" style={{ aspectRatio: `${sheet.width} / ${sheet.height}`, padding: `${unit(0.08)} ${unit(0.1)}` }}>
        <div ref={watch} className="h-full overflow-hidden" style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: unit(size / 72), lineHeight: 1.2, '--pt': unit(1 / 72) }}>
          <div className="flow-root">
            {label.name ? <p style={{ fontWeight: 700, fontSize: '1.35em', marginBottom: '.2em' }}>{label.name}</p> : null}
            {panel ? <><style>{NUTRITION_CSS}</style><div className="contents" dangerouslySetInnerHTML={{ __html: panelHtml(panel) }} /></> : null}
            {label.ingredients ? <p style={{ marginBottom: '.25em' }}><b>Ingredients:</b> {label.ingredients}</p> : null}
            {label.contains ? <p style={{ fontWeight: 700, marginBottom: '.25em' }}>{label.contains}</p> : null}
            {label.statement ? <p style={{ whiteSpace: 'pre-line', marginBottom: '.25em' }}>{label.statement}</p> : null}
            <p style={{ display: 'flex', flexWrap: 'wrap', columnGap: '1em' }}><b>{label.netWeight}</b><span>{label.bestBy}</span><span>{label.price}</span></p>
            {label.business ? <p style={{ whiteSpace: 'pre-line' }}>{label.business}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

const EXAMPLE = {
  name: 'Brown sugar cookies', rows: EXAMPLE_ROWS, off: [], overrides: {}, details: {}, confirmed: false, weight: '12', weightUnit: 'oz',
  business: '', dateLabel: 'Best by', price: '', homeKitchen: false, statement: HOME_KITCHEN_EXAMPLE, sheetId: '4x3.33',
};
const sheetCount = (id) => String(getSheet(id).cols * getSheet(id).rows);

/** Fills the label's ingredients from a pasted recipe. What we can't weigh keeps the recipe's words beside an empty weight. */
function PasteForLabel({ onRead }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  function read() {
    const recipe = readRecipe(text);
    const rows = recipe.lines.slice(0, MAX_PASTE_LINES).map(labelRowFromLine).map((row) => ({ ...row, id: nextId('label') }));
    setResult({ added: rows.length, unread: recipe.unread });
    if (rows.length === 0) return;
    setText('');
    onRead({ name: recipe.name, rows });
  }
  return (
    <div className="mb-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <TextArea label="Fill the label from a recipe (optional)" rows={3} value={text} maxLength={MAX_PASTE_CHARS} onChange={(value) => { setText(value); setResult(null); }} placeholder={'2 cups flour\n1 cup butter\n2 eggs'} hint="One ingredient per line. We turn cups and spoons into grams and replace the example below." />
      <button type="button" className={`mt-3 ${primaryButton}`} disabled={!text.trim()} onClick={read}>Fill in the ingredients</button>
      {result ? (
        <div role="status" className="mt-3 text-sm" data-testid="label-paste-result">
          <p className="font-bold text-text">{result.added ? `${result.added} ${result.added === 1 ? 'ingredient' : 'ingredients'} added. Now add what each one is made of, and the net weight.` : 'We found no ingredients with an amount. Try one per line, like “2 cups flour”.'}</p>
          {result.unread.length ? <p className="mt-1 text-xs text-amber-900 [overflow-wrap:anywhere]">Not added, so type {result.unread.length === 1 ? 'it' : 'them'} in if {result.unread.length === 1 ? 'it goes' : 'they go'} in the food: {result.unread.map((line) => line.text).join('; ')}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The public tool: starts with an example and keeps everything in the browser. */
export function FoodLabelMaker() {
  const { markUsed, event } = useToolTracking('food-label-maker', 'Food label maker');
  const [start, setStart] = useState(EXAMPLE);
  const [round, setRound] = useState(0);
  return (
    <>
      <PasteForLabel onRead={(recipe) => { setStart({ ...EXAMPLE, name: recipe.name, rows: recipe.rows, weight: '' }); setRound(round + 1); markUsed(); }} />
      <LabelForm key={round} start={start} markUsed={markUsed} event={event} />
    </>
  );
}

/**
 * start: the form's values (see EXAMPLE).
 * dish: only for a saved dish, { onChange(values), onPrint(values), status, nutrition: { label, href, text } }. Its rows carry `ingredientId`, `used` (the amount in
 * the recipe) and `estimated`; removing one moves it to `off`, so nothing of the recipe disappears without a trace.
 */
export function LabelForm({ start, markUsed, event, dish }) {
  const [values, setValues] = useState(start);
  const [date, setDate] = useState('');
  const [copies, setCopies] = useState(() => sheetCount(start.sheetId));
  const [overflow, setOverflow] = useState(false);
  const { name, rows, off, overrides, details, confirmed, weight, weightUnit, business, dateLabel, price, homeKitchen, statement, sheetId } = values;

  const change = (patch) => {
    const next = { ...values, ...patch };
    setValues(next);
    dish?.onChange(next);
  };
  const set = (field) => (value) => change({ [field]: value });
  const weightRule = { optional: true, allowZero: false };
  // Changing an ingredient means the allergens need checking again
  const changeRows = (next, patch) => change({ rows: next, confirmed: false, ...patch });
  const removeRow = (row) => changeRows(rows.filter((item) => item.id !== row.id), row.ingredientId ? { off: [...off, row] } : undefined);
  const sorted = sortByWeight(rows.map((row) => ({ ...row, weight: readNumber(row.weight, weightRule) })));
  const unweighed = sorted.filter((row) => row.grams == null).length;
  const suggested = suggestAllergens(rows);
  const selected = ALLERGENS.map((item) => item.id).filter((id) => overrides[id] ?? suggested.includes(id));
  const needsDetail = ALLERGENS.filter((item) => item.specific && selected.includes(item.id));

  const label = {
    name: name.trim(),
    ingredients: ingredientList(sorted),
    contains: containsLine(selected, details),
    netWeight: netWeightText(readNumber(weight, weightRule), weightUnit),
    business: business.trim(),
    bestBy: labelDate(date) ? `${dateLabel} ${labelDate(date)}` : '',
    price: price.trim(),
    statement: homeKitchen ? statement.trim() : '',
  };
  const sheet = getSheet(sheetId);
  // The nutrition panel of the dish, when it is wanted, up to date and the sheet has room for it
  const panel = values.nutrition && panelFits(dish?.nutrition?.label, sheet) ? dish.nutrition.label : null;
  const { size } = labelFontSize(label, sheet, panel);
  const missing = [
    !label.name && 'product name',
    !label.ingredients && 'ingredients',
    !label.netWeight && 'net weight',
    !label.business && 'business name and address',
    ...needsDetail.filter((item) => !String(details[item.id] ?? '').trim()).map((item) => `which ${item.label.toLowerCase()}`),
  ].filter(Boolean);
  const copyRule = { allowZero: false, max: 300 };
  const count = readNumber(copies, copyRule);

  return (
    <ToolShell title={dish ? 'Your label' : 'Make your label'} onUse={markUsed}>
      <div className="grid gap-6 @3xl/calc:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <div className="min-w-0 space-y-5">
          <Field label="Product name" type="text" value={name} onChange={set('name')} maxLength={80} />
          <fieldset className="space-y-3">
            <legend className="mb-1 text-sm font-bold text-text">Ingredients and weights in the recipe</legend>
            <p className="text-xs text-text-secondary">Type them in any order. The label lists the heaviest first.</p>
            {rows.map((row, index) => {
              const update = (field) => (value) => changeRows(rows.map((item) => (item.id === row.id ? { ...item, [field]: value } : item)));
              return (
                <div key={row.id} className="rounded-xl border border-border bg-surface p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 @md/calc:grid-cols-[minmax(0,1fr)_5rem_4.75rem_auto]">
                    <Field className="col-span-3 @md/calc:col-span-1" label="Ingredient" type="text" value={row.name} onChange={update('name')} maxLength={dish ? 120 : undefined} />
                    <Field label="Weight" value={row.weight} onChange={update('weight')} />
                    <SelectField label="Unit" value={row.unit} onChange={update('unit')} options={WEIGHT_UNITS} />
                    <RemoveButton label={`Remove ${row.name || `ingredient ${index + 1}`}`} onClick={() => removeRow(row)} />
                  </div>
                  {numberError(row.weight, weightRule) ? <p className="mt-1 text-xs font-semibold text-red-600">{numberError(row.weight, weightRule)}</p> : null}
                  {row.used && usedNote(row) ? <p className={`mt-1 text-xs ${row.weight.trim() ? 'text-text-secondary' : 'font-semibold text-amber-700'}`}>{usedNote(row)}</p> : null}
                  <Field className="mt-2" label="Made of (copy the sub-ingredients from the packet)" type="text" value={row.sub} onChange={update('sub')} maxLength={dish ? 2000 : undefined} hint={row.ingredientId && index === 0 ? 'Saved with the ingredient and used on every label.' : undefined} />
                </div>
              );
            })}
            <button type="button" className={addButton} onClick={() => changeRows([...rows, { id: nextId('label'), name: '', weight: '', unit: 'g', sub: '' }])}>+ Add ingredient</button>
            {off.length ? (
              <ul className="space-y-1 rounded-lg bg-surface px-3 py-1 text-xs text-text-secondary">
                {off.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3">
                    <span className="[overflow-wrap:anywhere]">Not on the label: <strong className="text-text">{row.name}</strong></span>
                    <button type="button" className="min-h-11 shrink-0 font-semibold text-primary underline" onClick={() => changeRows([...rows, row], { off: off.filter((item) => item.id !== row.id) })}>Put back</button>
                  </li>
                ))}
              </ul>
            ) : null}
            {unweighed && dish ? <p className="text-xs font-semibold text-amber-700">Add the weight of {sorted.filter((row) => row.grams == null).map((row) => row.name.trim()).join(', ')} before you print. The list has to go from heaviest to lightest.</p> : null}
            {unweighed && !dish ? <p className="text-xs font-semibold text-amber-700">{unweighed} {unweighed === 1 ? 'ingredient has' : 'ingredients have'} no weight, so we put {unweighed === 1 ? 'it' : 'them'} last. Add the weight to get the order right.</p> : null}
          </fieldset>

          <fieldset>
            <legend className="text-sm font-bold text-text">Allergens</legend>
            <p className="mt-1 text-xs text-text-secondary">We tick what your ingredient names suggest. We can miss some, so check every packet.</p>
            <div className="mt-1 grid grid-cols-2 gap-x-3 @xl/calc:grid-cols-3">
              {ALLERGENS.map((item) => (
                <CheckField key={item.id} label={item.label} checked={selected.includes(item.id)} onChange={(checked) => change({ overrides: { ...overrides, [item.id]: checked }, confirmed: false })} hint={suggested.includes(item.id) ? 'suggested' : undefined} />
              ))}
            </div>
            {needsDetail.map((item) => (
              <Field key={item.id} className="mt-2" label={`Which ${item.label.toLowerCase()}? Name the type`} type="text" value={details[item.id] ?? ''} onChange={(value) => change({ details: { ...details, [item.id]: value } })} placeholder={item.id === 'tree-nuts' ? 'almonds, pecans' : item.id === 'fish' ? 'cod' : 'shrimp'} />
            ))}
            <CheckField label="I checked the allergens against every ingredient’s packaging" checked={confirmed} onChange={set('confirmed')} />
          </fieldset>

          <div className="grid grid-cols-2 items-end gap-3">
            <Field label="Net weight (food only)" value={weight} onChange={set('weight')} error={numberError(weight, weightRule)} />
            <SelectField label="Unit" value={weightUnit} onChange={set('weightUnit')} options={WEIGHT_UNITS} />
            <SelectField label="Date wording" value={dateLabel} onChange={set('dateLabel')} options={DATE_LABELS} />
            <Field label="Date (optional)" type="date" value={date} onChange={setDate} />
          </div>
          <TextArea label="Business name and address" rows={3} maxLength={dish ? 500 : undefined} value={business} onChange={set('business')} placeholder={'Business name\nStreet, city, state, ZIP'} />
          <Field label="Price (optional)" type="text" value={price} onChange={set('price')} placeholder="$6.00" maxLength={20} />
          <div>
            <CheckField label="Add a home-kitchen (cottage food) statement" checked={homeKitchen} onChange={set('homeKitchen')} />
            {homeKitchen ? <TextArea label="Statement: replace this example with your state’s exact words" rows={3} maxLength={dish ? 1000 : undefined} value={statement} onChange={set('statement')} /> : null}
          </div>
        </div>

        <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-4 shadow-sm @3xl/calc:sticky @3xl/calc:top-20">
          <h3 className="mb-3 text-lg font-bold text-text">Label preview</h3>
          <LabelPreview label={label} sheet={sheet} size={size} panel={panel} onOverflow={setOverflow} />
          <div className="mt-3 space-y-2 text-xs" aria-live="polite">
            {overflow ? <p className="rounded-lg bg-red-50 px-3 py-2 font-semibold text-red-700">This text doesn’t fit, so part of the label would be cut off. Pick a bigger label or shorten the text.</p> : null}
            {missing.length ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Still missing: {missing.join(', ')}.</p> : null}
          </div>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
            <SelectField label="Label sheet" value={sheetId} onChange={(id) => { change({ sheetId: id }); setCopies(sheetCount(id)); }} options={LABEL_SHEETS.map((item) => [item.id, item.label])} />
            <Field label="Labels" type="numeric" value={copies} onChange={setCopies} error={numberError(copies, copyRule)} />
          </div>
          {dish ? (
            <div className="mt-3 rounded-xl border border-border px-3 py-2 text-xs text-text-secondary" data-testid="label-nutrition">
              {dish.nutrition?.label ? (
                <>
                  <CheckField label="Add the Nutrition Facts panel" checked={Boolean(values.nutrition)} onChange={set('nutrition')} />
                  {values.nutrition && !panel ? (
                    <p className="pb-1 font-semibold text-amber-800" role="status">
                      {dish.nutrition.label.layout === 'tabular' ? 'The side-by-side layout is too wide for these sheets. Choose another layout on the nutrition page, or print the panel on its own there.' : 'The panel may not be made smaller, so it only fits on the 4 × 6 in label. Choose that sheet, or print the panel on its own from the nutrition page.'}
                    </p>
                  ) : null}
                  {values.nutrition && panel && overflow ? <p className="pb-1 font-semibold text-amber-800">With the panel there is less room for text.</p> : null}
                </>
              ) : <p className="py-1">{dish.nutrition?.text ?? 'This label has no Nutrition Facts panel.'}</p>}
              {dish.nutrition ? <Link href={dish.nutrition.href} className="inline-flex min-h-11 items-center font-semibold text-primary underline">{dish.nutrition.label ? 'Open the nutrition label' : dish.nutrition.action}</Link> : null}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <PrintButton build={() => labelSheetHtml(label, sheetId, count, panel)} title={`${label.name || 'Food'} label`} event={event} onPrint={dish ? () => dish.onPrint(values) : undefined} disabled={!confirmed || overflow || !count || !label.name || !label.ingredients || Boolean(dish && unweighed)} />
            {dish ? null : <PrintButton quiet build={() => labelSheetHtml(null, sheetId)} title="Blank food labels" event={event}>Print blank labels</PrintButton>}
          </div>
          {dish?.status}
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            {confirmed ? 'In the print window set scale to 100% and margins to none. Try plain paper first and hold it against your label sheet.' : 'Tick “I checked the allergens” to print.'} {dish ? 'Rules differ by state, so check yours before you sell.' : 'Everything you type stays in your browser.'}
          </p>
        </div>
      </div>
    </ToolShell>
  );
}
